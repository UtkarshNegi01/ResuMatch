# ResuMatch – AI Resume Analyzer

ResuMatch checks a resume against a job description the way an applicant tracking system (ATS) would. You upload a PDF resume and paste the job description. You get an ATS match score, the skills you already show, the skills you are missing, and interview questions to practise.

---

## What it does

- **ATS score** – a semantic match between your resume and the job description (Sentence Transformers).
- **Skill gap** – matched, missing and bonus skills, plus a skill-match percentage.
- **Detected profile** – name, email, phone, LinkedIn and the resume sections the scanner found.
- **Interview questions** – generated from the skills on your resume (Groq API). Without a Groq key you get generic questions instead.
- **History** – every scan and every saved resume, per user.
- **Resume templates** – three ATS-friendly templates (Classic, Modern, Student), each pre-filled from your Account details and your uploaded resume (PDF or DOCX). Anything that could not be found is marked "Needs to be filled" in red, and saving or exporting is blocked until it is filled in or its section is deleted.
- **Resume editor** – edit the chosen template on the page, save it, export it as a text PDF.
- **Accounts** – register and log in. The session is an httpOnly cookie.

Only **PDF** resumes can be scanned (5 MB limit).

---

## Tech stack

| Part | Stack |
|---|---|
| `client/` | React 19, Vite, Tailwind CSS 4, React Router, Redux Toolkit, Axios, react-hot-toast, html2canvas + jsPDF |
| `server/` | Node.js, Express 5, MongoDB (Mongoose), JWT in an httpOnly cookie, Multer, express-rate-limit |
| `python-api/` | FastAPI, spaCy, Sentence Transformers (`all-MiniLM-L6-v2`), pdfminer.six, Groq |

```
client/        React app (pages, components, Redux store)
server/        Express API: auth, profile, resumes, analysis history, file uploads
python-api/    FastAPI service that does the actual resume analysis
```

How a scan flows:

1. The browser sends the PDF and job description to the Node server (`POST /api/process/analyze`).
2. The Node server forwards them to the Python API (`POST /analyze`).
3. The Python API extracts text, finds skills, scores the match and writes interview questions.
4. The Node server saves the result in MongoDB and returns its id; the browser opens the report.

---

## Requirements

- Node.js 20.19 or newer (22 recommended; the client uses Vite 8)
- Python 3.10 – 3.13
- A MongoDB database (a free MongoDB Atlas cluster works)
- Optional: a free [Groq API key](https://console.groq.com) for interview questions

---

## Setup

### 1. Python API

```bash
cd python-api
pip install -r requirements.txt
python -m spacy download en_core_web_sm
cp .env.example .env        # then add your GROQ_API_KEY (optional)
python -m uvicorn main:app --reload --port 8000
```

Check it at http://localhost:8000 (health) and http://localhost:8000/docs (API docs). The first start downloads the Sentence Transformers model, so it takes a moment.

The resume parsing (skills, sections, name, contact details) is in `text_parsing.py` and has tests that load no models. Run them from `python-api/`:

```bash
python -m unittest discover tests -v
```

To teach the scanner a new skill or spelling, edit `SKILL_DB`, `SKILL_ALIASES` or `EXACT_CASE` in `text_parsing.py` and add a test case.

### 2. Node server

```bash
cd server
npm install
cp .env.example .env        # then fill in MONGO_URL and JWT_SECRET
npm run dev
```

The server refuses to start without `JWT_SECRET`. It runs on http://localhost:5000.

### 3. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173.

> Keep the hostnames consistent. The page (`localhost:5173`) and the API (`VITE_API_URL=http://localhost:5000`) must both use `localhost`, or both use `127.0.0.1`. Mixing them stops the login cookie from being sent.

---

## Environment variables

**`server/.env`**

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | yes | Port for the Node server (5000) |
| `JWT_SECRET` | yes | Secret used to sign login tokens |
| `MONGO_URL` | yes | MongoDB connection string |
| `CLIENT_BASE_URL` | yes | Exact origin of the front end (CORS), e.g. `http://localhost:5173` |
| `PYTHON_API_URL` | no | Where the Python API runs. Default `http://localhost:8000` |
| `INTERNAL_API_KEY` | no | Shared secret sent to the Python API. Same value in `python-api/.env` |
| `MONGO_DB_NAME` | no | Database name. Default `Analyser` |
| `TRUST_PROXY` | no | Set to `1` behind a hosting proxy |
| `COOKIE_SAMESITE` | no | `lax` (default) or `none` when front end and API are on different sites (needs HTTPS) |

**`python-api/.env`**

| Variable | Required | Purpose |
|---|---|---|
| `GROQ_API_KEY` | no | Enables generated interview questions |
| `GROQ_MODEL` | no | Groq model name. Default `openai/gpt-oss-120b` |
| `INTERNAL_API_KEY` | no | If set, only requests carrying it are accepted |
| `CORS_ORIGINS` | no | Comma-separated browser origins, if a browser ever calls this API directly |

**`client/.env`**

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | URL of the Node server, no trailing slash |
| `VITE_CONTACT_EMAIL` | Optional. Feedback address shown on the landing page; hidden when empty |

---

## Security notes

- The login token is an httpOnly, SameSite cookie. JavaScript on the page cannot read it.
- Requests that change data must send `X-Requested-With: XMLHttpRequest` (the client does this automatically). This blocks cross-site request forgery.
- Reports and saved resumes are private to their owner. Another user gets a 404.
- Uploaded resume files are not served publicly. The owner fetches theirs through `GET /api/user/resume`.
- Login and sign-up are rate limited. Passwords must be 8 to 72 characters.
- Never commit `.env` files. Rotate `JWT_SECRET` and your database password if they were ever shared.

---

## Deploying

- Run the three parts as three services: Python API, Node server, static client build (`npm run build` in `client/`).
- Start commands: `python -m uvicorn main:app --host 0.0.0.0 --port 8000` and `npm start` (in `server/`).
- Set `CLIENT_BASE_URL` to the deployed front-end origin and `VITE_API_URL` to the deployed API URL at build time.
- Set `TRUST_PROXY=1`. If the front end and API are on different sites, also set `COOKIE_SAMESITE=none` and use HTTPS for both.
- Set the same `INTERNAL_API_KEY` on the Node server and the Python API so the Python service is not open to the internet.
- Uploaded profile resumes are stored in `server/uploads/`. On hosts with a temporary disk these files disappear on redeploy.

---

## Known limits

- The skill list is a built-in database of about 100 skills, so unusual skills are not detected.
- Only the first scan after the Python API starts is slow, while models load.
- The ATS score measures semantic similarity. It is a guide, not what any particular employer's ATS will produce.
- Pre-filling reads text from your resume file. Scanned (image-only) PDFs have no text to read, and an unusual layout can put a line in the wrong section, so check the filled-in template before saving.
- Automated tests cover the Python parsing code only (`python -m unittest discover tests` in `python-api`).

---

## Developers

- Utkarsh Negi
- Rahul Kumar
- Tanishk Goswami
- Tanishk Negi

---

## License

ResuMatch is released under the [MIT License](LICENSE).
