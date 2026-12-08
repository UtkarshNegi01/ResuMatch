# ResuMatch – AI Resume Analyzer

ResuMatch checks a resume against a job description the way an applicant tracking system (ATS) would. You upload a PDF resume and paste the job description. You get an ATS match score, the skills you already show, the skills you are missing, and interview questions to practise.

---

## What it does

- **ATS score** – a semantic match between your resume and the job description (MiniLM sentence embeddings).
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
| `python-api/` | FastAPI, spaCy, fastembed (`all-MiniLM-L6-v2` on ONNX Runtime), pdfminer.six, Groq |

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

Check it at http://localhost:8000 (health) and http://localhost:8000/docs (API docs). The first start downloads the embedding model (about 90 MB), so it takes a moment.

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

The repo is set up for free hosting: MongoDB Atlas for the database, Render for the Node server and the Python API, and Vercel for the front end.

1. **MongoDB Atlas:** create a free cluster and a database user, allow access from `0.0.0.0/0`, and copy the connection string.
2. **Render** (`render.yaml`): New → Blueprint → pick this repo. It creates `resumatch-api` (Docker, from `python-api/Dockerfile`) and `resumatch-server` (Node), generates `JWT_SECRET` and a shared `INTERNAL_API_KEY`, and asks for:
   - `MONGO_URL`: the Atlas connection string.
   - `CLIENT_BASE_URL`: the Vercel site URL (fill in after step 3 if you don't know it yet).
   - `PYTHON_API_URL`: the `resumatch-api` URL shown in the Render dashboard.
   - `GROQ_API_KEY` (optional).
3. **Vercel:** import the repo with Root Directory `client`. `client/.env.production` makes the build call `/api/...` on the same site, and `client/vercel.json` forwards those calls to the Render server. If Render gave the server a URL other than `https://resumatch-server.onrender.com`, change it in `client/vercel.json`.

Notes:
- Sending `/api` through Vercel keeps the login cookie first-party, so browsers that block third-party cookies still log in. If you call the API on another site directly instead, set `COOKIE_SAMESITE=none` and use HTTPS.
- `TRUST_PROXY=2` is for Vercel → Render (two proxies). Use `1` if the server sits behind one proxy only.
- Free Render services sleep after about 15 minutes idle, so the first request after that takes up to a minute.
- Uploaded profile resumes are stored in `server/uploads/`. Render's free disk is temporary, so these files disappear on every redeploy or restart.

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
