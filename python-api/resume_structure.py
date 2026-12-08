"""
Turns a resume file into structured data the template editor can pre-fill from.

Pure standard library (no models), so it imports instantly and is easy to test.
main.py's /parse endpoint wires it to the name finder in m17.py.

A section comes back as a list of blocks, in reading order:
    {"kind": "title",  "text": "Software Intern, Acme", "dates": "Jun 2023 - Aug 2023"}
    {"kind": "bullet", "text": "Cut API latency by 40% by adding a Redis cache."}
    {"kind": "text",   "text": "Languages: Python, Java"}
A "title" is a plain line followed by bullets (a job, project or degree line).
"""

import io
import re
import zipfile
import xml.etree.ElementTree as ET

import text_parsing

# Sections the editor knows how to place, in the order they are returned.
SECTIONS = ["summary", "experience", "projects", "education", "skills", "certifications", "achievements"]
# How to read a section that has no bullet characters (see structure_section).
SECTION_LAYOUT = {"experience": "entries", "projects": "entries", "certifications": "items", "achievements": "items"}

# ──────────────────────────────────────────────
#  File text
# ──────────────────────────────────────────────
_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def extract_docx_text(data: bytes) -> str:
    """Text of a .docx file, one paragraph per line. List paragraphs get a "• " prefix so
    the section parser sees them as bullets, just like bullets in a PDF."""
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        xml = z.read("word/document.xml")
    root = ET.fromstring(xml)
    lines = []
    for p in root.iter(f"{_W}p"):
        parts = []
        for node in p.iter():
            if node.tag == f"{_W}t" and node.text:
                parts.append(node.text)
            elif node.tag == f"{_W}tab":
                parts.append("  ")
            elif node.tag in (f"{_W}br", f"{_W}cr"):
                parts.append("\n")
        text = "".join(parts).strip()
        if not text:
            lines.append("")
            continue
        is_list = p.find(f"{_W}pPr/{_W}numPr") is not None
        lines.append(("• " + text) if is_list else text)
    return "\n".join(lines)


def file_kind(data: bytes) -> str | None:
    """'pdf' or 'docx' from the file's first bytes; the file name is never trusted."""
    if data.startswith(b"%PDF"):
        return "pdf"
    if data.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                if "word/document.xml" in z.namelist():
                    return "docx"
        except zipfile.BadZipFile:
            return None
    return None


# ──────────────────────────────────────────────
#  Dates on title lines
# ──────────────────────────────────────────────
_MONTH = (r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?"
          r"|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?")
_YEAR = r"(?:19|20)\d{2}"
_DATE = rf"(?:{_MONTH}\s*,?\s*'?(?:{_YEAR}|\d{{2}})|\d{{1,2}}/{_YEAR}|{_YEAR})"
_END = rf"(?:{_DATE}|present|current|now|ongoing|till date|to date)"
_RANGE = rf"{_DATE}\s*(?:-|–|—|to|until)\s*{_END}"
_SEP = r"[\s,|·•–—\-]*"
_TRAILING_DATES = re.compile(rf"{_SEP}\(?({_RANGE}|{_DATE})\)?\s*$", re.IGNORECASE)
_LEADING_DATES = re.compile(rf"^\(?({_RANGE}|{_DATE})\)?{_SEP}(?=\S)", re.IGNORECASE)


def split_dates(line: str) -> tuple[str, str]:
    """'Intern, Acme   Jun 2023 – Aug 2023' -> ('Intern, Acme', 'Jun 2023 – Aug 2023').
    Dates at the start of the line are moved too. Returns (line, '') when there are none,
    and never leaves the text empty: a line that is only a date stays as it is."""
    for pattern in (_TRAILING_DATES, _LEADING_DATES):
        m = pattern.search(line)
        if m:
            rest = (line[: m.start()] + line[m.end():]).strip(" ,|·•–—-\t")
            if rest:
                return rest, re.sub(r"\s+", " ", m.group(1)).strip()
    return line, ""


# ──────────────────────────────────────────────
#  Section text -> blocks
# ──────────────────────────────────────────────
# Bullet glyphs as PDF and Word exports produce them, plus "1." / "2)" numbering.
# pdfminer writes unknown glyphs as "(cid:123)"; at the start of a line that is a bullet.
# Dashes, stars and numbers need a space after them, so "-based", "3.5 GPA" and
# "2023 Intern" are not mistaken for list items.
_BULLET = re.compile(r"^(?:[•●▪◦‣∙·○■□►▸➢✓✔]\s*|\(cid:\d+\)\s*|[\-–—*]\s+|\d{1,2}[.)]\s+)")
_LONE_BULLET = re.compile(r"^(?:[•●▪◦‣∙·○■□►▸➢✓✔\-–—*]|\(cid:\d+\))$")
_CONTINUES = re.compile(r"^[a-z0-9(&,;:/%+]")  # a wrapped line usually starts like this


def _looks_like_title(block: dict) -> bool:
    """A job / project line in a list with no bullet glyphs: it has dates, or it is a short
    line with no full stop that sits on its own (a blank line after it)."""
    if split_dates(block["text"])[1]:
        return True
    text = block["text"]
    return len(text) <= 80 and not text.endswith((".", ";")) and block["_blank_after"]


def structure_section(text: str, layout: str | None = None) -> list[dict]:
    """Split one section's text into title / bullet / text blocks (see the module doc).

    layout is only used when the section has no bullet glyphs at all, which is what a PDF
    printed by a browser looks like (it draws bullets as shapes, not characters):
      "entries" (experience, projects): title lines and the lines under them as bullets
      "items" (certifications, achievements): every line is a list item
    """
    blocks: list[dict] = []
    pending_bullet = False  # a bullet glyph on its own line: the next line is the item
    previous_blank = False

    for raw in (text or "").replace("\x0c", "\n").split("\n"):
        line = re.sub(r"\s+", " ", raw).strip()
        if not line:
            previous_blank = True
            if blocks:
                blocks[-1]["_blank_after"] = True
            continue
        if _LONE_BULLET.match(line):
            pending_bullet = True
            continue

        bullet = _BULLET.match(line)
        if bullet or pending_bullet:
            content = line[bullet.end():].strip() if bullet else line
            if content:
                blocks.append({"kind": "bullet", "text": content, "_glyph": True, "_blank_after": False})
            pending_bullet = False
        elif blocks and _CONTINUES.match(line) and (not previous_blank or line[0].islower()):
            # A wrapped line belongs to the one above. PDF text sometimes has a blank line
            # inside a wrapped sentence; a line starting in lowercase still continues it.
            blocks[-1]["text"] += " " + line
        else:
            blocks.append({"kind": "text", "text": line, "_blank_after": False})
        previous_blank = False

    if blocks:
        blocks[-1]["_blank_after"] = True  # the section ends here
    has_glyphs = any(b.get("_glyph") for b in blocks)

    if not has_glyphs and layout == "items":
        for block in blocks:
            block["kind"] = "bullet"
    elif not has_glyphs and layout == "entries":
        seen_title = False
        for block in blocks:
            if _looks_like_title(block):
                block["kind"], seen_title = "title", True
            elif seen_title:
                block["kind"] = "bullet"

    # A plain line followed by bullets is a title (job, project or degree).
    for i, block in enumerate(blocks):
        next_is_bullet = i + 1 < len(blocks) and blocks[i + 1]["kind"] == "bullet"
        if block["kind"] == "text" and next_is_bullet:
            block["kind"] = "title"

    # Pull dates out to the right-hand side. Not from ordinary bullets ("Led the migration
    # in 2023" keeps its year), only from titles, short lines and certificate-style items.
    for block in blocks:
        if block["kind"] == "bullet" and layout != "items":
            continue
        rest, dates = split_dates(block["text"])
        if dates and (block["kind"] == "title" or len(rest) <= 90):
            block["text"], block["dates"] = rest, dates

    for block in blocks:
        block.pop("_glyph", None)
        block.pop("_blank_after", None)
    return blocks


# How a skill is written on a resume. The skill finder works in lowercase; anything not
# listed here is title-cased ("spring boot" -> "Spring Boot").
SKILL_DISPLAY = {
    "javascript": "JavaScript", "typescript": "TypeScript", "c++": "C++", "c#": "C#", "php": "PHP",
    "matlab": "MATLAB", "next.js": "Next.js", "node.js": "Node.js", "fastapi": "FastAPI", "html": "HTML",
    "css": "CSS", "graphql": "GraphQL", "rest api": "REST APIs", "asp.net": "ASP.NET", "nlp": "NLP",
    "tensorflow": "TensorFlow", "pytorch": "PyTorch", "scikit-learn": "scikit-learn", "numpy": "NumPy",
    "huggingface": "Hugging Face", "langchain": "LangChain", "llm": "LLMs", "bert": "BERT", "gpt": "GPT",
    "mlops": "MLOps", "sql": "SQL", "mysql": "MySQL", "postgresql": "PostgreSQL", "mongodb": "MongoDB",
    "sqlite": "SQLite", "dynamodb": "DynamoDB", "aws": "AWS", "github actions": "GitHub Actions",
    "ci/cd": "CI/CD", "siem": "SIEM", "ssl": "SSL", "tls": "TLS", "owasp": "OWASP", "ids": "IDS",
    "ips": "IPS", "soc": "SOC", "nmap": "Nmap", "test driven development": "Test-Driven Development",
    "object oriented programming": "Object-Oriented Programming", "api design": "API Design",
}


def display_skill(skill: str) -> str:
    return SKILL_DISPLAY.get(skill) or " ".join(w[:1].upper() + w[1:] for w in skill.split(" "))


def structure_resume(text: str, name: str | None = None) -> dict:
    """Everything the editor pre-fills from, built from the resume's plain text."""
    sections = text_parsing.parse_sections(text)
    structured = {}
    for key in SECTIONS:
        blocks = structure_section(sections.get(key, ""), SECTION_LAYOUT.get(key))
        if blocks:
            structured[key] = blocks

    linkedin = text_parsing.extract_linkedin(text)
    return {
        "name": name if name and name != "Candidate" else None,
        "email": text_parsing.extract_email(text),
        "phone": text_parsing.extract_phone(text),
        "linkedin": f"https://www.{linkedin}" if linkedin else None,
        "sections": structured,
        "skills": [display_skill(s) for s in text_parsing.flatten_skills(text_parsing.extract_skills(text))],
    }
