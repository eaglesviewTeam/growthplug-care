#!/usr/bin/env bash
# Wipes the database in .env (DATABASE_URL), re-applies every migration and seeds the demo organisation.
#
#   npm run db:reset            # asks you to type the host first unless it is localhost
#   npm run db:reset -- --yes   # no prompt (scripts, CI)
#
# Prisma drops and recreates the schema in DATABASE_URL (public), so this works on local Postgres and on
# Supabase alike; Supabase's own schemas (auth, storage) are left alone. It uses DIRECT_URL when set, since
# schema changes cannot go through the pgbouncer pooler.
set -euo pipefail
cd "$(dirname "$0")/.."
# Only DATABASE_URL is read here; Prisma and the seed load the rest of .env themselves.
DATABASE_URL="${DATABASE_URL:-$(grep -E '^DATABASE_URL=' .env | tail -1 | cut -d= -f2- | sed -E 's/^["'"'"']|["'"'"']$//g')}"
: "${DATABASE_URL:?DATABASE_URL is not set in .env}"
HOST=$(echo "$DATABASE_URL" | sed -E 's#^[a-z]+://([^@]*@)?([^:/?]+).*#\2#')
DB_NAME=$(echo "$DATABASE_URL" | sed -E 's#.*/([^/?]+)(\?.*)?$#\1#')

if [[ "${1:-}" != "--yes" ]]; then
  case "$HOST" in
    localhost|127.0.0.1) ;;
    *)
      echo "This will DELETE ALL DATA in database \"$DB_NAME\" on $HOST and re-seed it with demo data."
      read -r -p "Type the host ($HOST) to continue: " ANSWER
      [[ "$ANSWER" == "$HOST" ]] || { echo "Cancelled." >&2; exit 1; }
      ;;
  esac
fi

echo "→ Dropping and re-migrating $DB_NAME on $HOST"
npx prisma migrate reset --force --skip-seed
echo "→ Seeding demo data"
# The seed refuses non-local databases on its own; the confirmation above is what allows it here.
ALLOW_REMOTE_DEMO_SEED=true npm run db:seed
