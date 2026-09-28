"""
Pure text parsing for the resume analyser: skills, sections and contact details.

Nothing in here loads a model, so it imports instantly and the tests can run without
spaCy, Sentence Transformers or a Groq key. m17.py wires these functions to the models.
"""

import re
import logging

logger = logging.getLogger(__name__)


# ══════════════════════════════════════════════
#  SKILLS
# ══════════════════════════════════════════════
# Each skill lives in exactly one category (a test checks this), so it is never counted twice.
SKILL_DB = {
    "Programming Languages": [
        "python", "java", "javascript", "typescript", "c", "c++", "c#",
        "go", "rust", "kotlin", "swift", "ruby", "php", "scala", "r",
        "matlab", "perl", "bash", "shell scripting", "dart"
    ],
    "Web Development": [
        "react", "angular", "vue", "next.js", "node.js", "express",
        "django", "flask", "fastapi", "html", "css", "tailwind",
        "graphql", "rest api", "spring boot", "asp.net"
    ],
    "Data & AI": [
        "machine learning", "deep learning", "nlp", "computer vision",
        "tensorflow", "pytorch", "keras", "scikit-learn", "pandas",
        "numpy", "matplotlib", "seaborn", "huggingface", "langchain",
        "llm", "bert", "gpt", "data analysis", "data science",
        "feature engineering", "model deployment", "mlops"
    ],
    "Databases": [
        "sql", "mysql", "postgresql", "mongodb", "redis", "sqlite",
        "oracle", "cassandra", "elasticsearch", "dynamodb", "firebase"
    ],
    "Cloud & DevOps": [
        "aws", "azure", "google cloud", "docker", "kubernetes",
        "terraform", "ansible", "jenkins", "github actions", "ci/cd",
        "linux", "nginx", "apache", "microservices", "serverless"
    ],
    "Cybersecurity": [
        "cryptography", "network security", "penetration testing",
        "ethical hacking", "siem", "firewalls", "ssl", "tls",
        "vulnerability assessment", "owasp", "ids", "ips",
        "wireshark", "nmap", "metasploit", "soc"
    ],
    "Tools & Practices": [
        "git", "jira", "agile", "scrum", "kanban",
        "unit testing", "test driven development", "system design",
        "object oriented programming", "design patterns", "api design"
    ],
    "Soft Skills": [
        "communication", "leadership", "teamwork", "problem solving",
        "critical thinking", "time management", "project management"
    ]
}

ALL_SKILLS = [skill for skills in SKILL_DB.values() for skill in skills]

# Other spellings people use for the same skill. Matched without regard to case.
# Version numbers ("HTML5", "Python 3.10") and hyphens or line breaks between words
# ("test-driven development") are handled for every skill, so they are not listed here.
SKILL_ALIASES = {
    "javascript": ["ecmascript"],
    "c++": ["cpp"],
    "c#": ["csharp", "c sharp"],
    "go": ["golang"],
    "shell scripting": ["shell script"],
    "react": ["reactjs", "react.js", "react js"],
    "angular": ["angularjs", "angular.js"],
    "vue": ["vuejs", "vue.js"],
    "next.js": ["nextjs", "next js"],
    "node.js": ["nodejs", "node js"],
    "express": ["expressjs", "express.js"],
    "tailwind": ["tailwindcss"],
    "rest api": ["restful api", "restful"],
    "spring boot": ["springboot"],
    "nlp": ["natural language processing"],
    "scikit-learn": ["sklearn", "scikit learn"],
    "huggingface": ["hugging face"],
    "llm": ["llms", "large language model"],
    "gpt": ["chatgpt"],
    "data analysis": ["data analytics"],
    "postgresql": ["postgres"],
    "mongodb": ["mongo db", "mongo"],
    "elasticsearch": ["elastic search"],
    "dynamodb": ["dynamo db"],
    "aws": ["amazon web services"],
    "azure": ["microsoft azure"],
    "google cloud": ["gcp"],
    "kubernetes": ["k8s"],
    "ci/cd": ["ci cd", "cicd", "continuous integration", "continuous delivery", "continuous deployment"],
    "penetration testing": ["pentesting", "pen testing", "pentest"],
    "ids": ["intrusion detection"],
    "ips": ["intrusion prevention"],
    "unit testing": ["unit test"],
    "test driven development": ["tdd"],
    "object oriented programming": ["oop", "oops", "object oriented"],
}

# Spellings that only count with this exact capitalisation.
EXACT_CASE = {
    "react": ["React", "REACT"],
    "express": ["Express", "EXPRESS"],
    "swift": ["Swift", "SWIFT"],
    "rust": ["Rust", "RUST"],
    "dart": ["Dart", "DART"],
    "apache": ["Apache", "APACHE"],
    "oracle": ["Oracle", "ORACLE"],
    "bert": ["BERT"],
    "soc": ["SOC"],
    "ids": ["IDS"],
    "ips": ["IPS"],
    "node.js": ["Node"],
    "rest api": ["REST"],
    "machine learning": ["ML"],
}

# Skills that are also everyday words ("react quickly", "express ideas", "user ids").
# Their lowercase name is not matched; only the EXACT_CASE spellings and aliases count.
EVERYDAY_WORDS = {"react", "express", "swift", "rust", "dart", "apache", "oracle", "bert", "soc", "ids", "ips"}

# One- or two-letter skills that are also plain words or letters ("go to market", a stray
# "C"). They only count as a list item in their usual capitalisation: "Python, Go, SQL".
AMBIGUOUS_SKILLS = {"c": "C", "r": "R", "go": "Go"}

# "Not part of a longer token" guards. \b fails next to "+", "#" and "." (so "c++" and
# "c#" would never match), hence the explicit character classes.
_BEFORE = r"(?<![A-Za-z0-9+#])"
_AFTER = r"(?![A-Za-z0-9+#])"
# An optional version right after the name: HTML5, CSS3, Python 3.10, Vue-3, Angular v14.
_VERSION = r"(?:[ \-]?v?\d+(?:\.\d+)*)?"


def _term_pattern(term: str) -> str:
    """Regex for one spelling of a skill.

    Words may be separated by spaces, hyphens or a line break. Multi-word skills also
    match their plural ("REST APIs", "design patterns"). Single words do not, because
    "reacts" or "expresses" are verbs far more often than skills.
    """
    words = term.split()
    body = r"[\s\-]+".join(re.escape(w) for w in words)
    plural = r"(?:e?s)?" if len(words) > 1 and term[-1].isalpha() else ""
    return _BEFORE + body + plural + _VERSION + _AFTER


def _listed_pattern(label: str) -> str:
    """Regex for an ambiguous skill written as an item of a list (after a comma, colon,
    bullet, slash or at a line start, and before the next separator)."""
    return (
        r"(?:^|[,;/|(\u2022\u00b7:\n])[ \t]*" + re.escape(label)
        + r"[ \t]*(?=$|[,;/|)\u2022\u00b7\n])"
    )


def _build_matchers() -> dict:
    """Compile every spelling of every skill once, at import time."""
    matchers = {}
    for skill in ALL_SKILLS:
        patterns = []
        if skill in AMBIGUOUS_SKILLS:
            patterns.append(re.compile(_listed_pattern(AMBIGUOUS_SKILLS[skill]), re.MULTILINE))
        elif skill not in EVERYDAY_WORDS:
            patterns.append(re.compile(_term_pattern(skill), re.IGNORECASE))
        for alias in SKILL_ALIASES.get(skill, []):
            patterns.append(re.compile(_term_pattern(alias), re.IGNORECASE))
        for form in EXACT_CASE.get(skill, []):
            patterns.append(re.compile(_term_pattern(form)))
        matchers[skill] = patterns
    return matchers


_SKILL_MATCHERS = _build_matchers()


def extract_skills(text: str) -> dict:
    """
    Extract and categorize skills from text.
    Returns: { category: [skill1, skill2, ...] }
    """
    found_by_category = {}
    for category, skills in SKILL_DB.items():
        matched = [s for s in skills if any(p.search(text) for p in _SKILL_MATCHERS[s])]
        if matched:
            found_by_category[category] = matched
    return found_by_category


def flatten_skills(categorized: dict) -> list:
    """Flatten categorized skills into one list, each skill once, in order."""
    return list(dict.fromkeys(s for skills in categorized.values() for s in skills))


def skill_gap_analysis(resume_skills: list, jd_skills: list) -> dict:
    """
    Compare resume skills vs JD skills.
    Returns matched, missing, bonus skills and match percentage.
    """
    resume_set = set(s.lower() for s in resume_skills)
    jd_set     = set(s.lower() for s in jd_skills)

    matched = sorted(resume_set & jd_set)
    missing = sorted(jd_set - resume_set)
    bonus   = sorted(resume_set - jd_set)

    match_pct = round(len(matched) / len(jd_set) * 100, 1) if jd_set else 0.0

    return {
        "Matched Skills":   matched,
        "Missing Skills":   missing,
        "Bonus Skills":     bonus,
        "Skill Match %":    f"{match_pct}%"
    }


# ══════════════════════════════════════════════
#  SECTIONS
# ══════════════════════════════════════════════
# A line is a heading only when the whole line is one of these phrases (ignoring case,
# bullets, numbering and a trailing colon). Matching a word anywhere in the line used to
# turn ordinary lines such as "Built a project in React" into headings.
SECTION_HEADINGS = {
    "summary": [
        "summary", "professional summary", "career summary", "profile", "professional profile",
        "objective", "career objective", "about me",
    ],
    "education": [
        "education", "educational background", "educational qualifications", "academic background",
        "academic qualifications", "academics", "qualifications", "education and training",
    ],
    "experience": [
        "experience", "work experience", "professional experience", "relevant experience",
        "work history", "employment", "employment history", "internship", "internships",
        "internship experience", "internships and experience", "experience and internships",
        "work experience and internships",
    ],
    "skills": [
        "skills", "technical skills", "key skills", "core skills", "skills and tools", "skill set",
        "skillset", "core competencies", "competencies", "technical proficiency", "technologies",
        "tech stack", "tools and technologies",
    ],
    "projects": [
        "projects", "project", "academic projects", "personal projects", "key projects",
        "project work", "portfolio",
    ],
    "certifications": [
        "certifications", "certification", "certificates", "licenses and certifications",
        "courses", "coursework", "relevant coursework", "training", "trainings",
    ],
    "achievements": [
        "achievements", "awards", "honors", "honours", "accomplishments", "awards and achievements",
    ],
}

_HEADING_TO_SECTION = {phrase: section for section, phrases in SECTION_HEADINGS.items() for phrase in phrases}


def _heading_key(line: str) -> str:
    """Normalise a line for heading lookup: 'E D U C A T I O N', '2. Projects:' and
    'Skills & Tools' become 'education', 'projects' and 'skills and tools'."""
    s = line.strip()
    # Letter-spaced headings, as some PDF exports produce. Words are 2+ spaces apart.
    if re.fullmatch(r"[A-Za-z](?: {1,3}[A-Za-z])+", s):
        s = " ".join(w.replace(" ", "") for w in re.split(r" {2,}", s))
    s = re.sub(r"^[\W\d_]+", "", s)               # leading bullets / numbering
    s = re.sub(r"[\s:\-\u2013\u2014|.]+$", "", s)  # trailing colon, dash, dot
    s = s.replace("&", " and ").lower()
    return re.sub(r"\s+", " ", s).strip()


def _match_heading(line: str):
    """Return (section, rest_of_line) if the line is a heading, else (None, "").
    'Skills: Python, Java' is a heading too; 'Python, Java' is kept as its content."""
    stripped = line.strip()
    if not stripped:
        return None, ""
    if len(stripped) <= 80:
        section = _HEADING_TO_SECTION.get(_heading_key(stripped))
        if section:
            return section, ""
    if ":" in stripped:
        head, rest = stripped.split(":", 1)
        # Only the part before the colon has to be short; the content after it can be long.
        section = _HEADING_TO_SECTION.get(_heading_key(head)) if len(head) <= 40 else None
        if section:
            return section, rest.strip()
    return None, ""


def parse_sections(text: str) -> dict:
    """
    Split resume text into logical sections.
    Returns a dict: { section_name: section_text }. Text before the first heading is under
    "header". A section whose heading appears twice gets both parts.
    """
    sections = {}
    current_section = "header"
    buffer = []

    def flush():
        body = "\n".join(buffer).strip()
        if current_section == "header" and not body:
            return  # nothing before the first heading
        sections[current_section] = (sections.get(current_section, "") + "\n" + body).strip()

    for line in text.split("\n"):
        section, rest = _match_heading(line)
        if section:
            flush()
            current_section = section
            buffer = [rest] if rest else []
        else:
            buffer.append(line)

    flush()
    logger.info(f"✅ Sections detected: {list(sections.keys())}")
    return sections


# ══════════════════════════════════════════════
#  CANDIDATE INFO
# ══════════════════════════════════════════════
_NOISE_TOKENS = ["Vill", "S/O", "D/O", "C/O", "W/O", "Near", "P.O", "Dist"]

# Words that never appear in a person's name but do appear near the top of a resume.
_NOT_NAME_WORDS = {
    "resume", "curriculum", "vitae", "cv", "biodata", "bio", "data", "email", "e-mail", "mail",
    "phone", "mobile", "contact", "address", "linkedin", "github", "portfolio", "website",
    "engineer", "engineering", "developer", "development", "intern", "student", "manager",
    "analyst", "designer", "scientist", "consultant", "architect", "specialist", "lead", "senior",
    "junior", "software", "web", "full", "stack", "frontend", "backend", "graduate", "fresher",
    "programmer", "administrator", "technician", "officer", "executive", "associate", "trainee",
    "technology", "technologies", "university", "college", "institute", "school", "india",
    "bachelor", "master", "b.tech", "m.tech", "btech", "mtech", "b.e", "b.sc", "m.sc", "bca", "mca",
    "computer", "science", "information", "electronics", "mechanical", "civil",
} | {w for phrase in _HEADING_TO_SECTION for w in phrase.split()} - {"and"}

_NAME_WORD = re.compile(r"[A-Za-z][A-Za-z.'\-]*")
_SKILL_PHRASES = set(ALL_SKILLS)


def _strip_noise(name: str) -> str:
    for noise in _NOISE_TOKENS:
        if noise in name:
            name = name.split(noise)[0]
    return name.strip(" ,.-|")


def _looks_like_name(candidate: str) -> bool:
    """2 to 5 words of letters, each starting with a capital, none of them a resume word,
    and not a skill ("Machine Learning")."""
    words = candidate.split()
    if not 2 <= len(words) <= 5:
        return False
    if not all(_NAME_WORD.fullmatch(w) and w[0].isupper() for w in words):
        return False
    if {w.lower().strip(".") for w in words} & _NOT_NAME_WORDS:
        return False
    return candidate.lower() not in _SKILL_PHRASES


def _tidy_name(name: str) -> str:
    # "ANANYA RAO" -> "Ananya Rao"; names already in mixed case are left as written.
    return name.title() if name.isupper() else name


def extract_name(text: str, nlp=None) -> str:
    """
    Find the candidate's name.

    1. The first few lines: resumes almost always start with the name, possibly in capitals
       or followed by contact details ("Jane Doe | jane@x.com").
    2. spaCy PERSON entities (when a spaCy pipeline is passed in), checked the same way.
    3. Any name-shaped phrase near the top.
    Otherwise "Candidate".
    """
    lines = [l.strip() for l in text.split("\n") if l.strip()][:8]
    for line in lines:
        for segment in re.split(r"[|\u2022\u00b7,\t]| {2,}", line):
            segment = re.sub(r"^name\s*[:\-]\s*", "", segment.strip(), flags=re.IGNORECASE)
            candidate = _strip_noise(segment)
            if _looks_like_name(candidate):
                logger.info(f"✅ Name found in the first lines: {candidate}")
                return _tidy_name(candidate)

    if nlp is not None:
        for ent in nlp(text[:1500]).ents:
            if ent.label_ == "PERSON":
                candidate = _strip_noise(ent.text.strip())
                if _looks_like_name(candidate):
                    logger.info(f"✅ Name found via spaCy: {candidate}")
                    return _tidy_name(candidate)

    for match in re.findall(r"\b([A-Z][a-z]+(?: [A-Z][a-z]+){1,3})\b", text[:1000]):
        if _looks_like_name(match):
            logger.info(f"✅ Name found via regex fallback: {match}")
            return match

    logger.warning("⚠️ Name not found. Defaulting to 'Candidate'.")
    return "Candidate"


def extract_email(text: str) -> str | None:
    """Extract email address using regex."""
    pattern = r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
    matches = re.findall(pattern, text)
    return matches[0] if matches else None


def extract_phone(text: str) -> str | None:
    """Extract phone number (supports Indian & international formats)."""
    pattern = r"(\+?\d[\d\s\-().]{8,}\d)"
    matches = re.findall(pattern, text)
    for m in matches:
        digits = re.sub(r'\D', '', m)
        if 10 <= len(digits) <= 15:
            return m.strip()
    return None


def extract_linkedin(text: str) -> str | None:
    """Extract LinkedIn profile URL."""
    pattern = r"(linkedin\.com/in/[a-zA-Z0-9\-_%]+)"
    match = re.search(pattern, text, re.IGNORECASE)
    return match.group(0) if match else None
