"""
╔══════════════════════════════════════════════════════════╗
║         AI RESUME ANALYZER v3.0 — GROQ EDITION          ║
║  - Groq API (replaces Ollama — works for all users)      ║
║  - MiniLM sentence embeddings via ONNX (fastembed)       ║
║  - Expanded Skill DB (100+ skills, categorized)          ║
║  - Dynamic Skill Extraction from JD                      ║
║  - Robust Name Extraction with fallback regex            ║
║  - Skill Gap Analysis                                     ║
║  - Section-wise Resume Parsing                           ║
║  - Structured, modular code with logging                 ║
╚══════════════════════════════════════════════════════════╝

The text parsing (skills, sections, name, contact details) lives in text_parsing.py,
which loads no models and has its own tests (tests/test_text_parsing.py). This file
loads the models and runs the full analysis.

Requirements:
    pip install -r requirements.txt

    python -m spacy download en_core_web_sm

Setup:
    1. Create a .env file in the same folder as this file
    2. Add this line inside .env:
       GROQ_API_KEY=your_groq_api_key_here
    3. Get your free API key from: https://console.groq.com
"""

import os
import logging
import spacy
from groq import Groq
from dotenv import load_dotenv
from pdfminer.high_level import extract_text
import numpy as np
from fastembed import TextEmbedding

import text_parsing
from text_parsing import (  # re-exported: main.py reads SKILL_DB from here
    SKILL_DB,
    extract_email,
    extract_phone,
    extract_linkedin,
    parse_sections,
    extract_skills,
    flatten_skills,
    skill_gap_analysis,
)

# ─────────────────────────────────────────────
#  Load environment variables from .env file
# ─────────────────────────────────────────────
load_dotenv()

# ─────────────────────────────────────────────
#  Logging Setup
# ─────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────
#  Groq Client Setup
# ─────────────────────────────────────────────
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
# Groq retires models over time. Override in .env (GROQ_MODEL=...) without editing code.
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

# The key is optional: without it the analysis still runs and interview questions fall
# back to generic ones. (A second, unconditional Groq(...) call used to sit here and made
# the whole service crash on start when the key was missing.)
if not GROQ_API_KEY:
    logger.warning("⚠️ GROQ_API_KEY missing — interview questions will use generic fallbacks")
    client = None
else:
    client = Groq(api_key=GROQ_API_KEY)
    logger.info("✅ Groq client initialized successfully.")


# ─────────────────────────────────────────────
#  Models (loaded once, reused)
# ─────────────────────────────────────────────
logger.info("Loading spaCy model...")
try:
    nlp = spacy.load("en_core_web_sm")
except OSError as exc:
    raise RuntimeError(
        "spaCy model 'en_core_web_sm' is not installed. Run: python -m spacy download en_core_web_sm"
    ) from exc

# all-MiniLM-L6-v2 run through ONNX Runtime (fastembed) instead of PyTorch: same model and
# scores, a fraction of the memory, so the API fits on small hosts. The model files are
# cached in FASTEMBED_CACHE_PATH (default: the system temp folder).
logger.info("Loading embedding model (all-MiniLM-L6-v2, ONNX)...")
embedder = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2")


def _embed(texts: list) -> np.ndarray:
    """Unit-length embeddings, one row per text."""
    vectors = np.array(list(embedder.embed(texts)), dtype=np.float32)
    return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-12)


# ══════════════════════════════════════════════
#  1. PDF TEXT EXTRACTION
# ══════════════════════════════════════════════
def extract_pdf_text(path: str) -> str:
    """Extract raw text from a PDF resume."""
    try:
        text = extract_text(path)
        logger.info(f"✅ Extracted {len(text)} characters from PDF.")
        return text
    except Exception as e:
        logger.error(f"❌ PDF extraction failed: {e}")
        return ""


# ══════════════════════════════════════════════
#  2. CANDIDATE NAME (text_parsing, helped by spaCy)
# ══════════════════════════════════════════════
def extract_name(text: str) -> str:
    """Candidate name: first lines of the resume, then spaCy, then a regex fallback."""
    return text_parsing.extract_name(text, nlp)


# ══════════════════════════════════════════════
#  3. ATS SCORE — SENTENCE EMBEDDINGS
# ══════════════════════════════════════════════
def _chunks(text: str, size: int = 150) -> list:
    """Split text into ~size-word pieces. MiniLM only reads about 256 tokens at a time,
    so a whole resume must be embedded in pieces or most of it is silently ignored."""
    words = text.split()
    return [" ".join(words[i:i + size]) for i in range(0, len(words), size)] or [""]


def calculate_ats_score(resume_text: str, jd_text: str) -> float:
    """
    Semantic ATS score using all-MiniLM-L6-v2 sentence embeddings.

    Both texts are embedded in chunks. Each chunk of the job description is matched to
    its most similar resume chunk, and the score is the average of those best matches.
    The result is clamped to 0-100 (raw cosine similarity can be negative).
    """
    if not resume_text or not jd_text:
        return 0.0

    resume_emb = _embed(_chunks(resume_text))
    jd_emb     = _embed(_chunks(jd_text))

    sims  = jd_emb @ resume_emb.T                     # cosine: [jd_chunks x resume_chunks]
    best  = sims.max(axis=1)                          # best resume match per JD chunk
    score = round(max(0.0, min(1.0, float(best.mean()))) * 100, 2)

    logger.info(f"✅ ATS Score (MiniLM embeddings, chunked): {score}%")
    return score


# ══════════════════════════════════════════════
#  4. INTERVIEW QUESTION GENERATION — GROQ API
#     (Replaces Ollama — works for all users,
#      no local setup needed)
# ══════════════════════════════════════════════
def generate_interview_questions(
    skills: list,
    job_title: str = "Software Engineer"
) -> list:
    """
    Generate targeted interview questions using Groq API (LLaMA 3).

    ✅ Works for everyone — no Ollama installation needed
    ✅ Runs on Groq's servers — free & fast
    ✅ Same LLaMA model you were using locally
    """
    if not skills:
        return ["No skills found to generate questions."]

    fallback = [
        f"Describe a challenging real-world problem you solved using {s}."
        for s in skills
    ]
    if client is None:  # no GROQ_API_KEY configured
        return fallback

    skills_str = ", ".join(skills[:10])  # Cap to avoid prompt overflow

    prompt = f"""
You are a senior technical interviewer hiring for a {job_title} role.
The candidate's skills are: {skills_str}.

Your task:
- For each skill, generate ONE challenging, practical interview question.
- Focus on HOW and WHY — avoid simple definitions.
- Ask about real-world usage, trade-offs, debugging, or architecture decisions.
- Use "Q1.", "Q2." format for numbering.
- Return ONLY the questions, one per line, nothing else.
"""

    try:
        response = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {"role": "user", "content": prompt}
            ],
            max_tokens=2500,   # reasoning models spend part of this budget thinking
            temperature=0.7
        )

        raw = response.choices[0].message.content
        questions = [q.strip() for q in raw.split('\n') if q.strip()]
        logger.info(f"✅ Generated {len(questions)} interview questions via Groq.")
        return questions

    except Exception as e:
        logger.error(f"❌ Groq API error: {e}")
        # Graceful fallback
        return fallback


# ══════════════════════════════════════════════
#  5. MAIN ORCHESTRATOR
# ══════════════════════════════════════════════
def analyze_resume(
    pdf_path: str,
    job_description: str,
    job_title: str = "Software Engineer"
) -> dict:
    """
    Full resume analysis pipeline.

    Args:
        pdf_path        : Path to the resume PDF
        job_description : Full job description text (entered by user on website)
        job_title       : Role title (entered by user on website)

    Returns:
        Structured dict with all analysis results
    """
    logger.info("=" * 55)
    logger.info("Starting Resume Analysis...")
    logger.info("=" * 55)

    # --- Extract text ---
    text = extract_pdf_text(pdf_path)
    if not text.strip():
        return {"error": "PDF is empty or could not be read."}

    # --- Parse sections ---
    sections = parse_sections(text)

    # --- Candidate info ---
    name     = extract_name(text)
    email    = extract_email(text)
    phone    = extract_phone(text)
    linkedin = extract_linkedin(text)

    # --- Skills from resume & JD ---
    resume_skills_cat = extract_skills(text)
    jd_skills_cat     = extract_skills(job_description)

    resume_skills_flat = flatten_skills(resume_skills_cat)
    jd_skills_flat     = flatten_skills(jd_skills_cat)

    # --- Skill gap ---
    gap = skill_gap_analysis(resume_skills_flat, jd_skills_flat)

    # --- ATS Score ---
    ats_score = calculate_ats_score(text, job_description)

    # --- ATS Label ---
    if ats_score >= 75:
        ats_label = "Excellent Match 🟢"
    elif ats_score >= 50:
        ats_label = "Good Match 🟡"
    elif ats_score >= 30:
        ats_label = "Partial Match 🟠"
    else:
        ats_label = "Poor Match 🔴"

    # --- Interview questions ---
    questions_for = gap["Matched Skills"] or resume_skills_flat[:6]
    questions = generate_interview_questions(questions_for, job_title)

    # --- Final result ---
    result = {
        "Candidate": {
            "Name":     name,
            "Email":    email,
            "Phone":    phone,
            "LinkedIn": linkedin
        },
        # "header" is just the text above the first heading, not a section the user wrote.
        "Resume Sections Detected": [s for s in sections if s != "header"],
        "Skills Found in Resume":   resume_skills_cat,
        "Skills Required in JD":    jd_skills_cat,
        "Skill Gap Analysis":       gap,
        "ATS Score": {
            "Score":  f"{ats_score}%",
            "Method": "MiniLM sentence embeddings (all-MiniLM-L6-v2, chunked)",
            "Result": ats_label
        },
        "Interview Questions": questions
    }

    logger.info("✅ Analysis complete.")
    return result
