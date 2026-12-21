#!/usr/bin/env bash
# בדיקות מסד למיגרציה 138 (חיזוק דף המעקב האישי): Postgres 16 מקומי וזמני, הסכמה מהמיגרציות האמיתיות 001 עד 008, 031 ו-040 (הרחבת ה-CHECK של leads.source),
# ועוד 102, 115, 116 ו-137 האמיתיות, עם תחליפים מינימליים לדברים של Supabase. מריץ את 138 פעמיים, בדיקות התנהגות וביטול.
# לא מתחבר לשום מסד חי. מוחק את הכול בסוף. אם Postgres 16 חסר: מדלג. ב-CI: sudo bash scripts/test-db-lead-tracker.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
REPO="$ROOT"
TESTS="$ROOT/supabase/tests/sql"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PORT="${PG_TEST_PORT:-54331}"
if [ ! -d "$REPO/supabase/migrations" ] || [ ! -x "$PG_BIN/initdb" ]; then echo "SKIP lead-intake DB test: Postgres 16 not found"; exit 0; fi
MIG="$REPO/supabase/migrations"
WORK="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$WORK"; RUN_AS=(runuser -u postgres --); fi
# כשרצים כ-root (CI) הריפו יכול להיות בתיקייה ש-postgres לא יכול לעבור בה (למשל /home/runner): עובדים על עותק קריא בתיקיית העבודה
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$WORK/repo"; cp -r "$ROOT/supabase" "$WORK/repo/supabase"; chmod -R a+rX "$WORK/repo"
  ROOT="$WORK/repo"; REPO="$ROOT"; TESTS="$ROOT/supabase/tests/sql"; MIG="$REPO/supabase/migrations"; cd "$ROOT"
fi
cleanup() { "${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

"${RUN_AS[@]}" "$PG_BIN/initdb" -D "$WORK/data" -A trust -U postgres -E UTF8 --locale=C.UTF-8 >/dev/null
"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
export PGHOST="$WORK" PGPORT="$PORT" PGUSER=postgres PGDATABASE=postgres PGCLIENTENCODING=UTF8
PSQL=("${RUN_AS[@]}" env PGHOST="$PGHOST" PGPORT="$PGPORT" PGUSER=postgres PGDATABASE=postgres PGCLIENTENCODING=UTF8 psql -X -q -v ON_ERROR_STOP=1)

"${PSQL[@]}" <<'SQL'
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
SQL
# המיגרציות האמיתיות של הטבלאות שהקליטה נוגעת בהן
for f in 001_tenants 002_agent_users 003_pipeline_stages 004_leads 005_properties 006_tasks 007_showings 008_activities 031_add_phone2_to_leads 040_shared_leads; do
  if [ "$f" = "040_shared_leads" ]; then
    # רק הרחבת ה-CHECK של leads.source (שאר המיגרציה לא רלוונטית)
    python3 - "$MIG/$f.sql" <<'PY' | "${PSQL[@]}"
import re,sys
s=open(sys.argv[1],encoding='utf-8').read()
m=re.search(r"ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_source_check;.*?\)\);",s,re.S)
print(m.group(0))
PY
  elif [ "$f" = "006_tasks" ]; then
    # מיגרציה 006 מגדירה אינדקס עם now() בתנאי, ש-Postgres 16 דוחה על מסד נקי (ממצא: ר' מסמך התכנון). מדלגים רק עליו.
    python3 - "$MIG/$f.sql" <<'PY' | "${PSQL[@]}"
import re,sys
s=open(sys.argv[1],encoding='utf-8').read()
print(re.sub(r"CREATE INDEX idx_tasks_overdue.*?now\(\);","",s,flags=re.S))
PY
  else
    "${PSQL[@]}" -f "$MIG/$f.sql"
  fi
done
"${PSQL[@]}" <<'SQL'
-- תחליפים: המייל לבעל הפלטפורמה (137 קוראת ל-_notify_owner_email)
CREATE TABLE public.notify_log (id bigserial PRIMARY KEY, subject text, body text);
CREATE FUNCTION public._notify_owner_email(p_subject text, p_html text) RETURNS void LANGUAGE sql AS $$ INSERT INTO public.notify_log (subject, body) VALUES (p_subject, p_html) $$;
CREATE FUNCTION public._html_escape(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT replace(replace(replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;') $$;
SQL
# 102 (client_pages ו-public_page_tenant_active), 115 ו-116 (דף המעקב) האמיתיות. lead_referrals הוא תחליף מינימלי (טבלה שדף המעקב לא משתמש בה)
"${PSQL[@]}" <<'SQL'
CREATE TABLE public.lead_referrals (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
-- עמודות שנוספו למיגרציות מאוחרות יותר (ניסיון, תחום, צ'ק ליסט) ושהדף קורא
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz, ADD COLUMN IF NOT EXISTS industry text;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS checklist jsonb;
SQL
python3 - "$MIG/020_restore_saas_schema.sql" <<'PY' | "${PSQL[@]}"
import re,sys
s=open(sys.argv[1],encoding='utf-8').read()
m=re.search(r"CREATE OR REPLACE FUNCTION get_my_tenant_id\(\).*?LANGUAGE sql STABLE SECURITY DEFINER;",s,re.S)
print(m.group(0))
PY
"${PSQL[@]}" -c "CREATE EXTENSION IF NOT EXISTS pgcrypto" >/dev/null
for f in 102_client_pages 115_lead_tracker 116_lead_tracker_messaging; do "${PSQL[@]}" -f "$MIG/$f.sql" >/dev/null; done
# תמונת מצב של עסק הדוגמה והרשאות לפני 138
"${PSQL[@]}" -f "$MIG/137_lead_intake.sql" >/dev/null
"${PSQL[@]}" -f "$MIG/138_tracker_hardening.sql"
"${PSQL[@]}" -f "$MIG/138_tracker_hardening.sql"   # בטוחה להרצה חוזרת
OUT="$("${PSQL[@]}" -f "$TESTS/138_tracker_hardening.test.sql" 2>&1)" || { echo "$OUT"; echo "✗ בדיקות המסד נכשלו"; exit 1; }
echo "$OUT" | grep -E "ok:|FAIL" | sed 's/^.*NOTICE:  //'
echo "$OUT" | grep -q "ALL_TRACKER_TESTS_PASSED" || { echo "$OUT"; exit 1; }
# מקביליות: 12 ניחושים שגויים בו זמנית על אותו דף נספרים בדיוק עד הנעילה (5), ולא עוקפים אותה
SLUG=$("${PSQL[@]}" -At -c "SELECT v FROM _t WHERE name='slug'")
"${PSQL[@]}" -q -c "DELETE FROM lead_tracker_pin_attempts; UPDATE client_pages SET write_pin='482913' WHERE slug='$SLUG'"
pids=()
for i in $(seq 1 12); do ( "${PSQL[@]}" -At -c "SELECT add_lead_tracker_client_message('$SLUG', 'x', '1111$((i % 10))1')" >/dev/null ) & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
RACE="$("${PSQL[@]}" -At -c "SELECT fails || ':' || (locked_until > now())::text FROM lead_tracker_pin_attempts")"
[ "$RACE" = "5:true" ] || { echo "FAIL: parallel guesses gave $RACE (expected 5:true)"; exit 1; }
[ "$("${PSQL[@]}" -At -c "SELECT (add_lead_tracker_client_message('$SLUG', 'x', '482913'))::text")" = '{"ok": false}' ] || { echo "FAIL: right code accepted during the lock"; exit 1; }
echo "ok: 12 parallel wrong guesses: counted up to the lock (5), and the right code is refused while locked"
# ביטול: חוזר לגרסאות של 116 והטבלה נעלמת
"${PSQL[@]}" -q -f "$ROOT/supabase/rollbacks/138_tracker_hardening.rollback.sql" >/dev/null
[ "$("${PSQL[@]}" -At -c "SELECT to_regclass('public.lead_tracker_pin_attempts') IS NULL AND pg_get_functiondef('public.set_lead_tracker_write_pin(uuid)'::regprocedure) LIKE '%random()%' AND pg_get_functiondef('public.get_public_lead_tracker(text)'::regprocedure) NOT LIKE '%progress_state%'")" = "t" ] || { echo "FAIL: rollback did not restore the 116 versions"; exit 1; }
echo "ok: rollback restores the 116 versions and drops the attempts table"
echo "lead-tracker (138): ALL PASSED"
