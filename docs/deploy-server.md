# Run the platform on a new server, from scratch

This takes you from an empty Ubuntu server to the site running on your domain with HTTPS. Everything runs in Docker: Postgres, Django (gunicorn), the React app and nginx. Caddy on the host adds HTTPS.

## 0. What you need

- An **Ubuntu 22.04 or 24.04** server with at least **2 vCPU, 4 GB RAM and 25 GB disk**. The React build needs about 2 GB of RAM; on a 2 GB server, add swap (step 1).
- A **domain**, for example `reno.example.com`, with an **A record** pointing to the server's IP.
- SSH access, and read access to the GitLab repository (`git@gitlab.com:mmahdiirandoost/moqarnas.git`).
- Optional: an Anthropic API key for the AI features, and Stripe keys for payments.

## 1. Prepare the server (once)

```bash
ssh root@YOUR_SERVER_IP
apt update && apt upgrade -y
apt install -y git curl ufw

# Docker Engine + compose plugin
curl -fsSL https://get.docker.com | sh

# firewall: SSH, HTTP, HTTPS only (Postgres and the app ports stay private)
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

# only if the server has 2 GB RAM or less
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 2. Get the code

The repository is private, so give the server a deploy key:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
```

Add the printed key in GitLab under **Settings → Repository → Deploy keys** (read-only is enough). Then:

```bash
git clone git@gitlab.com:mmahdiirandoost/moqarnas.git /opt/renovation
cd /opt/renovation
git checkout main
```

## 3. Settings (`.env`)

```bash
cp .env.example .env
python3 -c "import secrets; print(secrets.token_urlsafe(50))"   # use as SECRET_KEY
python3 -c "import secrets; print(secrets.token_urlsafe(24))"   # use as DB_PASSWORD
nano .env
```

Set at least these values, replacing the domain with yours:

```ini
DEBUG=False
SECRET_KEY=<the long random value>
ALLOWED_HOSTS=reno.example.com,www.reno.example.com,localhost
CORS_ALLOWED_ORIGINS=https://reno.example.com,https://www.reno.example.com
DB_PASSWORD=<the random password>
HTTP_PORT=127.0.0.1:8080          # Caddy (step 5) serves 80/443 and forwards here
ANTHROPIC_API_KEY=sk-ant-...      # optional; without it the AI buttons explain they are not set up
STRIPE_SECRET_KEY=... / STRIPE_PUBLISHABLE_KEY=... / STRIPE_WEBHOOK_SECRET=...   # optional
```

Leave `REACT_APP_API_URL` unset: the app calls `/api` on its own address. Set `DB_PASSWORD` **before** the first start, because Postgres stores it the first time it creates the database.

## 4. Start

```bash
docker compose up -d --build        # first build takes 5–10 minutes
docker compose ps                   # all four services should be "running" / "healthy"
docker compose logs -f backend      # wait for "Listening at: http://0.0.0.0:8000", then Ctrl+C
```

The backend applies all database migrations and loads the furniture catalogue by itself on every start.

Create your admin account:

```bash
docker compose exec backend python manage.py createsuperuser
```

> `bash scripts/start.sh` does the build and start too, but it creates an `admin@renovate.com` / `admin123` account. If you use it, change that password straight away with `docker compose exec backend python manage.py changepassword admin`.

## 5. HTTPS with Caddy (automatic certificates)

```bash
apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt update && apt install -y caddy

cat > /etc/caddy/Caddyfile <<'EOF'
reno.example.com, www.reno.example.com {
    encode gzip
    reverse_proxy 127.0.0.1:8080
}
EOF
systemctl reload caddy
```

Caddy gets and renews the Let's Encrypt certificate itself. Check the site:

```bash
curl -I https://reno.example.com/healthz     # HTTP/2 200
```

Then open `https://reno.example.com`; the Django admin is at `/admin`.

**No domain yet?** Set `HTTP_PORT=80` and add the server IP to `ALLOWED_HOSTS` and `http://YOUR_IP` to `CORS_ALLOWED_ORIGINS`. Run `docker compose up -d`, skip Caddy and open `http://YOUR_IP`. This is HTTP only, so use it just for testing.

## 6. Update to a new version

```bash
cd /opt/renovation
git pull
docker compose up -d --build        # migrations run automatically
docker image prune -f               # optional: remove old images
```

## 7. Backups

```bash
mkdir -p /opt/backups
# database
docker compose exec -T db_service pg_dump -U postgres renovation_db | gzip > /opt/backups/db-$(date +%F).sql.gz
# uploaded files (floor plans, project photos)
docker run --rm -v renovation_media_files:/media -v /opt/backups:/b alpine tar czf /b/media-$(date +%F).tgz -C /media .
```

The volume name is `<folder>_media_files`; run `docker volume ls` to check it. To back up every night at 03:00, run `crontab -e` and add:

```
0 3 * * * cd /opt/renovation && docker compose exec -T db_service pg_dump -U postgres renovation_db | gzip > /opt/backups/db-$(date +\%F).sql.gz
```

Restore a database backup:

```bash
gunzip -c /opt/backups/db-2026-11-25.sql.gz | docker compose exec -T db_service psql -U postgres renovation_db
```

Copy backups off the server, for example with `rsync` or to object storage.

## 8. Troubleshooting

| You see | Fix |
|---|---|
| **Bad Request (400)** | The domain is missing from `ALLOWED_HOSTS` in `.env`. After editing, run `docker compose up -d`. |
| **CSRF verification failed** in `/admin` | Add `https://your-domain` to `CORS_ALLOWED_ORIGINS`. |
| **502 Bad Gateway** | The backend is still starting or has crashed. Check `docker compose logs backend`. |
| Build stops with `Killed` | Not enough memory. Add swap (step 1). |
| `port is already allocated` | Something else uses that port. Change `HTTP_PORT` or `DB_PUBLISH_PORT` in `.env`. |
| AI buttons say "not set up" | Add `ANTHROPIC_API_KEY` to `.env`, then run `docker compose up -d`. |
| Changed `DB_PASSWORD` after the first start and the backend can't log in | Postgres kept the old password. Put the old one back, or reset it inside the DB container. |

Logs: `docker compose logs -f backend`, `docker compose logs -f front`, `docker compose logs -f nginx`.

## Security checklist

- `DEBUG=False`, a unique `SECRET_KEY`, and a strong `DB_PASSWORD`.
- Never commit `.env`; it is git-ignored.
- Postgres (5432), Django (8000) and React (3000) only listen on `127.0.0.1`, so only nginx (through Caddy) is public.
- Remove or change the default `admin123` account if you used `scripts/start.sh`.
- For Stripe, point the webhook to `https://your-domain/api/payments/webhook/`.
