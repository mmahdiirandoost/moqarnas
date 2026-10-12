#!/bin/bash
# ─────────────────────────────────────────────────────────────────────
# reset.sh — Wipe all data and restart fresh (dev only)
# ─────────────────────────────────────────────────────────────────────
set -e

echo "⚠  This will DELETE all database data and restart fresh."
read -p "Are you sure? (y/N) " confirm
if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
  echo "Aborted."
  exit 0
fi

echo "Stopping and removing volumes..."
docker compose down -v --remove-orphans

echo "Rebuilding and restarting..."
bash scripts/start.sh
