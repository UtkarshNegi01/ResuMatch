# ResuMatch API

The Python service behind ResuMatch. It reads resumes (PDF/DOCX), scores them against a job description and structures them for the template editor. Only the ResuMatch Node server is meant to call it: set `INTERNAL_API_KEY` to the same value in both services so other callers are refused.

Local setup is in the main [README](../README.md). The `Dockerfile` here is what Render builds (see `render.yaml` at the repo root).
