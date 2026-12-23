#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -e .env ]; then
  umask 077
  db=$(openssl rand -hex 24)
  storage=$(openssl rand -hex 24)
  printf 'DB_PASSWORD=%s\nSTORAGE_PASSWORD=%s\n' "$db" "$storage" > .env
fi
docker compose up -d --build
for i in $(seq 1 90); do
  if curl -fsS http://127.0.0.1:8080/session >/dev/null 2>&1; then
    echo "Open http://127.0.0.1:8080"
    exit 0
  fi
  sleep 2
done
echo "Startup timed out. Check docker compose logs app" >&2
exit 1
