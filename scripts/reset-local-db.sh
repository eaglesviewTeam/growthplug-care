#!/usr/bin/env bash
# Drops and recreates the LOCAL development database, then migrates and seeds it.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env; set +a
case "$DATABASE_URL" in *@localhost*|*@127.0.0.1*) ;; *) echo "Refusing: DATABASE_URL is not local." >&2; exit 1;; esac
DB_NAME=$(echo "$DATABASE_URL" | sed -E 's#.*/([^/?]+)(\?.*)?$#\1#')
ADMIN_URL=$(echo "$DATABASE_URL" | sed -E 's#(.*/)[^/?]+(\?.*)?$#\1postgres#; s#\?schema=public##')
psql "$ADMIN_URL" -c "DROP DATABASE IF EXISTS \"$DB_NAME\" WITH (FORCE)" -c "CREATE DATABASE \"$DB_NAME\""
npm run migration:run
npm run db:seed
