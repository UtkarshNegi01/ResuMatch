"""
╔══════════════════════════════════════════════════════════╗
║         FASTAPI BACKEND — RESUME ANALYZER v3.0           ║
║  - Connects your Python logic to React Frontend          ║
║  - Accepts PDF upload + Job Description from website     ║
║  - Returns full analysis as JSON                         ║
║  - CORS enabled for React (MERN) frontend                ║
╚══════════════════════════════════════════════════════════╝

How to run:
    uvicorn main:app --reload

Then open:
    http://localhost:8000         → API is running
    http://localhost:8000/docs    → Auto-generated API documentation
"""

import io
import os
import uuid
import hmac
import logging
from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Header, Depends
from fastapi.middleware.cors import CORSMiddleware

from pdfminer.high_level import extract_text

# Import your existing resume analyzer
from m17 import analyze_resume, extract_name
from resume_structure import extract_docx_text, file_kind, structure_resume

logger = logging.getLogger(__name__)
MAX_PDF_BYTES = 5 * 1024 * 1024

# ─────────────────────────────────────────────
#  App Setup
# ─────────────────────────────────────────────
app = FastAPI(
    title="AI Resume Analyzer API",
    description="Analyzes resumes against job descriptions using Sentence Transformers + Groq AI",
    version="3.0.0"
)

# ─────────────────────────────────────────────
#  CORS — Allows React frontend to talk to this backend
#  Without this, your React app will get blocked
# ─────────────────────────────────────────────
# Browsers are not meant to call this service (the Node server does), so keep CORS tight.
# Set CORS_ORIGINS in .env (comma separated) if a browser ever needs direct access.
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"]
)


def require_api_key(x_api_key: str = Header(default="")):
    """If INTERNAL_API_KEY is set, only callers that send it (the Node server) get in."""
    expected = os.getenv("INTERNAL_API_KEY")
    # Compare bytes: compare_digest raises on non-ASCII str, which would turn a bad key into a 500.
    if expected and not hmac.compare_digest(x_api_key.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")


# ─────────────────────────────────────────────
#  Temp folder for uploaded PDFs
# ─────────────────────────────────────────────
TEMP_DIR = "temp_uploads"
os.makedirs(TEMP_DIR, exist_ok=True)


# ══════════════════════════════════════════════
#  ROUTES
# ══════════════════════════════════════════════

# ── Route 1: Health Check ─────────────────────
@app.get("/")
def root():
    """
    Health check — tells you the API is running.
    Visit http://localhost:8000 to confirm.
    """
    return {
        "status": "running",
        "message": "AI Resume Analyzer API is live!",
        "version": "3.0.0",
        "docs": "Visit /docs for full API documentation"
    }


# ── Route 2: Main Analysis Endpoint ───────────
@app.post("/analyze", dependencies=[Depends(require_api_key)])
# A plain `def`, not `async def`: the analysis is slow, blocking work (PDF parsing, the
# embedding model, the Groq call). FastAPI runs a plain def in a worker thread, so one
# scan no longer freezes the whole service for everyone else.
def analyze(
    resume: UploadFile = File(...),
    job_description: str = Form(...),
    job_title: str = Form("Software Engineer")
):
    file_path = None  # defined up front so the cleanup below can never hit a NameError
    try:
        # Validate input. These HTTPExceptions are re-raised untouched below.
        if not (resume.filename or "").lower().endswith(".pdf"):
            raise HTTPException(status_code=400, detail="Only PDF files are allowed")

        # Read one byte past the limit: enough to tell "too large" without loading a huge file.
        content = resume.file.read(MAX_PDF_BYTES + 1)

        if len(content) > MAX_PDF_BYTES:
            raise HTTPException(status_code=400, detail="File too large (max 5 MB)")

        if len(job_description.strip()) < 20:
            raise HTTPException(status_code=400, detail="Job description is too short")

        # Save a temp copy. The name is generated here; the client's filename is never
        # used, so it cannot point the file outside TEMP_DIR.
        file_path = os.path.join(TEMP_DIR, f"{uuid.uuid4().hex}.pdf")
        with open(file_path, "wb") as f:
            f.write(content)

        result = analyze_resume(file_path, job_description, job_title)

        if "error" in result:
            raise HTTPException(status_code=422, detail=result["error"])

        return {"success": True, "data": result}

    except HTTPException:
        raise  # keep the real status code (400 / 422), do not turn it into a 500
    except Exception:
        # Full details go to the log only; the caller gets a plain message.
        logger.exception("Resume analysis failed")
        raise HTTPException(status_code=500, detail="Analysis failed")

    finally:
        if file_path and os.path.exists(file_path):
            os.remove(file_path)


# ── Route 2b: Parse a resume for the template editor ──
@app.post("/parse", dependencies=[Depends(require_api_key)])
def parse(resume: UploadFile = File(...)):
    """
    Read a PDF or DOCX resume and return its contact details and sections as structured
    blocks, so the template editor can start from the user's own content. No job
    description and no AI call: this only reads the file.
    """
    content = resume.file.read(MAX_PDF_BYTES + 1)
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(status_code=400, detail="File too large (max 5 MB)")

    kind = file_kind(content)
    if kind is None:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files can be read")

    try:
        if kind == "pdf":
            text = extract_text(io.BytesIO(content))
        else:
            text = extract_docx_text(content)
    except Exception:
        logger.exception("Could not read the resume file")
        raise HTTPException(status_code=422, detail="Could not read text from this file")

    if len(text.strip()) < 30:
        # A scanned (image-only) PDF has no text layer to read.
        raise HTTPException(status_code=422, detail="This file has no readable text. It may be a scanned image.")

    try:
        data = structure_resume(text, extract_name(text))
    except Exception:
        logger.exception("Resume parsing failed")
        raise HTTPException(status_code=500, detail="Could not parse the resume")

    return {"success": True, "data": {**data, "fileType": kind}}


# ── Route 3: Skills List ───────────────────────
@app.get("/skills")
def get_skills():
    """
    Returns the full categorized skill database.
    Useful for frontend to show users what skills are tracked.
    """
    from m17 import SKILL_DB
    return {
        "total_skills": sum(len(v) for v in SKILL_DB.values()),
        "categories": SKILL_DB
    }


# ── Route 4: API Info ──────────────────────────
@app.get("/info")
def get_info():
    """
    Returns information about the models being used.
    """
    return {
        "ats_model":       "Sentence Transformers — all-MiniLM-L6-v2",
        "llm_model":       "gpt-oss-120b via Groq API (set GROQ_MODEL to change)",
        "nlp_model":       "spaCy — en_core_web_sm",
        "pdf_extractor":   "pdfminer.six",
        "features": [
            "Semantic ATS Scoring",
            "Skill Gap Analysis",
            "Section-wise Resume Parsing",
            "AI Interview Question Generation",
            "Candidate Info Extraction"
        ]
    }