#!/usr/bin/env bash
# Runs the database setup and security checks against a throwaway local Postgres.
# Usage: PGHOST=/tmp PGPORT=5432 PGUSER=postgres scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=handed_local_test_$$
psql -q -c "create database $DB"
trap 'psql -q -c "drop database if exists $DB"' EXIT
psql -q -d "$DB" -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_stub.sql
psql -q -d "$DB" -v ON_ERROR_STOP=1 -f supabase/setup.sql
psql -q -d "$DB" -v ON_ERROR_STOP=1 -f supabase/seed.sql   # seed must be safe to re-run
psql -d "$DB" -f supabase/tests/10_security_rules.sql
psql -d "$DB" -f supabase/tests/20_payment_rules.sql
psql -d "$DB" -f supabase/tests/30_photo_rules.sql
psql -d "$DB" -f supabase/tests/40_handoff_rules.sql
psql -d "$DB" -f supabase/tests/50_security_limits.sql
psql -d "$DB" -f supabase/tests/60_remove_shop.sql
