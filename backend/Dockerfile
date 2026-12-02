# ── Stage 1: build deps ───────────────────────────────
FROM python:3.13-slim-bookworm AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev libjpeg-dev zlib1g-dev && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --upgrade pip && pip install --prefix=/install --no-cache-dir -r requirements.txt

# ── Stage 2: runtime ──────────────────────────────────
FROM python:3.13-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_SETTINGS_MODULE=renovation_platform.settings \
    DB_HOST=localhost DB_NAME=dummy DB_USER=dummy DB_PASSWORD=dummy \
    SECRET_KEY=build-time-key-not-used-in-production

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 libjpeg62-turbo zlib1g && rm -rf /var/lib/apt/lists/*
COPY --from=builder /install /usr/local
COPY . .
RUN useradd -m -u 1000 django && \
    mkdir -p /app/staticfiles /app/media && \
    chown -R django:django /app
USER django
RUN python manage.py collectstatic --noinput 2>/dev/null || true

EXPOSE 8000
CMD ["sh","-c","\
  python manage.py migrate --noinput && \
  (python manage.py seed_furniture || true) && \
  python manage.py collectstatic --noinput && \
  exec gunicorn renovation_platform.wsgi:application \
    --bind 0.0.0.0:8000 --workers 3 --threads 2 \
    --timeout 180 --access-logfile - --error-logfile -"]
