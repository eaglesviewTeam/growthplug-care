#!/usr/bin/env bash
# Runs the end-to-end suite against a scratch LOCAL database (growthplug_care_e2e). It is dropped and rebuilt
# on every run: migrations are applied and the demo organisation is seeded. It never reads .env, so the
# real DATABASE_URL (Supabase, Render, Cloud Run) cannot be reached.
set -euo pipefail
cd "$(dirname "$0")/.."
LOCAL_SERVER="${E2E_DATABASE_SERVER:-postgresql://growthplug_care:growthplug_care@localhost:5432}"
case "$LOCAL_SERVER" in *@localhost*|*@127.0.0.1*) ;; *) echo "Refusing: the e2e database server must be local." >&2; exit 1;; esac
export E2E_DATABASE_URL="$LOCAL_SERVER/growthplug_care_e2e?schema=public"
export DATABASE_URL="$E2E_DATABASE_URL"
export DIRECT_URL="$E2E_DATABASE_URL"
export SEED_ADMIN_EMAIL="" SEED_ADMIN_PASSWORD=""

psql "$LOCAL_SERVER/postgres" -v ON_ERROR_STOP=1 -c 'DROP DATABASE IF EXISTS growthplug_care_e2e WITH (FORCE)' -c 'CREATE DATABASE growthplug_care_e2e' >/dev/null
npx prisma migrate deploy >/dev/null
npx ts-node --transpile-only -P tsconfig.seed.json libs/db/src/seed.ts >/dev/null
exec npx jest -c apps/api/jest.e2e.config.ts --runInBand "$@"
