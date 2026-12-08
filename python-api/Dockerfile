# ResuMatch Python API.
# Runs on Render (see render.yaml at the repo root) or any Docker host.
# No PyTorch: embeddings run on ONNX Runtime (fastembed), so it fits in about 350 MB of RAM.
FROM python:3.12-slim

RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    FASTEMBED_CACHE_PATH=/home/user/fastembed_cache
WORKDIR /home/user/app

COPY --chown=user requirements.txt .
RUN pip install --upgrade pip \
 && pip install -r requirements.txt \
 && python -m spacy download en_core_web_sm

# Download the embedding model at build time so the first scan after a deploy doesn't wait for it.
RUN python -c "from fastembed import TextEmbedding; TextEmbedding('sentence-transformers/all-MiniLM-L6-v2')"

COPY --chown=user . .

# Render sets PORT; 8000 matches local development.
ENV PORT=8000
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT}"]
