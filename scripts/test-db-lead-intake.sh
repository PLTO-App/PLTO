#!/usr/bin/env bash
# בדיקות מסד למיגרציה 137 (קליטת לידים): Postgres 16 מקומי וזמני, הסכמה מהמיגרציות האמיתיות 001 עד 008, 031 ו-040 (הרחבת ה-CHECK של leads.source),
# עם תחליפים מינימליים לדברים של Supabase. מריץ את המיגרציה, בדיקות התנהגות, בדיקת עסק PLTO עם ששת השלבים, בדיקות מקביליות וביטול.
# לא מתחבר לשום מסד חי. מוחק את הכול בסוף. אם Postgres 16 חסר: מדלג. ב-CI: sudo bash scripts/test-db-lead-intake.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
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
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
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
-- תחליפים: טבלת הודעות הלקוח בדף המעקב (מיגרציות 115 ו-116, רק העמודות שרלוונטיות), והמייל לבעל הפלטפורמה
CREATE TABLE public.lead_tracker_updates (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  title text NOT NULL, sender text NOT NULL DEFAULT 'professional' CHECK (sender IN ('professional','client')), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.notify_log (id bigserial PRIMARY KEY, subject text, body text);
CREATE FUNCTION public._notify_owner_email(p_subject text, p_html text) RETURNS void LANGUAGE sql AS $$ INSERT INTO public.notify_log (subject, body) VALUES (p_subject, p_html) $$;
CREATE FUNCTION public._html_escape(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT replace(replace(replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;') $$;
-- תמונת מצב של הטבלאות הקיימות לפני הטיוטה (הבדיקה מוודאת שהטיוטה לא שינתה אותן)
CREATE TABLE public._before_cols AS SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('leads','activities','tasks','pipeline_stages','tenants','agent_users');
CREATE TABLE public._before_checks AS SELECT conrelid::regclass::text AS tbl, conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid IN ('public.leads'::regclass,'public.activities'::regclass,'public.tasks'::regclass,'public.pipeline_stages'::regclass);
SQL

"${PSQL[@]}" -f "$MIG/137_lead_intake.sql"
# המיגרציה חייבת להיות בטוחה להרצה חוזרת
"${PSQL[@]}" -f "$MIG/137_lead_intake.sql"
"${PSQL[@]}" -f "$TESTS/137_lead_intake.test.sql"
(cd "$ROOT" && "${PSQL[@]}" -f "supabase/tests/sql/137_lead_intake.plto-tenant.test.sql")

# מקביליות: עשר קריאות בו זמנית עם אותו טלפון ועם אותה בקשה
KEY=$("${PSQL[@]}" -At -c "SELECT key FROM _fixture WHERE name='s1b'")
mk() { echo "{\"schema\":\"plto.lead.v1\",\"external_ref\":\"$1\",\"contact\":{\"name\":\"מקביל\",\"phone\":\"0541112222\"},\"origin\":{\"kind\":\"website\"},\"consent\":{\"whatsapp\":false},\"brief\":{\"text\":\"x $1\"}}"; }
pids=()
for i in 1 2 3 4 5 6 7 8; do ( "${PSQL[@]}" -At -c "SELECT intake_lead('$KEY', '$(mk "race_ref_$i")'::jsonb)" >/dev/null ) & pids+=($!); done
for i in 1 2; do ( "${PSQL[@]}" -At -c "SELECT intake_lead('$KEY', '$(mk "race_same_ref")'::jsonb)" >/dev/null ) & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
"${PSQL[@]}" -At <<'SQL' | tee "$WORK/race.out"
SELECT 'race leads=' || count(*) FROM leads WHERE phone = '0541112222';
SELECT 'race created=' || count(*) FILTER (WHERE outcome='created') || ' merged=' || count(*) FILTER (WHERE outcome='merged') || ' duplicate=' || count(*) FILTER (WHERE outcome='duplicate')
  FROM lead_intake_events WHERE external_ref LIKE 'race_%';
SQL
grep -q "race leads=1$" "$WORK/race.out" || { echo "FAIL: race produced more than one lead"; exit 1; }
grep -q "race created=1 merged=8 duplicate=1" "$WORK/race.out" || { echo "FAIL: race outcomes unexpected"; exit 1; }
echo "ok: concurrent intake (10 parallel calls): one lead, one created, 8 merged, 1 duplicate"

# אותו תוכן בדיוק במזהים שונים במקביל (שליחה חוזרת אחרי כשל רשת): ליד אחד ובלי פעילויות מיותרות
mk2() { echo "{\"schema\":\"plto.lead.v1\",\"external_ref\":\"$1\",\"contact\":{\"name\":\"חוזר\",\"phone\":\"0541113333\"},\"origin\":{\"kind\":\"website\"},\"consent\":{\"whatsapp\":false},\"brief\":{\"text\":\"same body\"}}"; }
pids=()
for i in 1 2 3 4 5 6 7 8 9 10; do ( "${PSQL[@]}" -At -c "SELECT intake_lead('$KEY', '$(mk2 "retry_ref_$i")'::jsonb)" >/dev/null ) & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
"${PSQL[@]}" -At <<'SQL' | tee "$WORK/race2.out"
SELECT 'retry leads=' || count(*) FROM leads WHERE phone = '0541113333';
SELECT 'retry created=' || count(*) FILTER (WHERE outcome='created') || ' merged=' || count(*) FILTER (WHERE outcome='merged') || ' duplicate=' || count(*) FILTER (WHERE outcome='duplicate')
  FROM lead_intake_events WHERE external_ref LIKE 'retry_ref_%';
SELECT 'retry activities=' || count(*) FROM activities WHERE lead_id = (SELECT id FROM leads WHERE phone = '0541113333') AND type IN ('lead_created','note');
SQL
grep -q "retry leads=1$" "$WORK/race2.out" && grep -q "retry created=1 merged=0 duplicate=9" "$WORK/race2.out" && grep -q "retry activities=1$" "$WORK/race2.out" || { echo "FAIL: retry flood not collapsed"; exit 1; }
echo "ok: 10 parallel retries with the same content and different ids: one lead, one activity, nine duplicates"

# ביטול 137: כל האובייקטים שלה נעלמים, והטבלאות הקיימות נשארות עם אותן עמודות ואילוצים ועם הלידים שנוצרו
"${PSQL[@]}" -q -f "$ROOT/supabase/rollbacks/137_lead_intake.rollback.sql" >/dev/null
LEFT=$("${PSQL[@]}" -At -c "SELECT (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN ('lead_sources','lead_source_keys','lead_intake_events','intake_stage_roles','lead_automation_state','lead_automation_settings')) + (SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname LIKE '\_intake\_%' OR proname IN ('intake_lead','create_lead_source','rotate_lead_source_key','revoke_lead_source_key','lead_followup_snapshot','get_followup_settings','list_followup_candidates','apply_followup_decision')))")
[ "$LEFT" = "0" ] || { echo "FAIL: rollback left $LEFT objects"; exit 1; }
SAME=$("${PSQL[@]}" -At -c "SELECT count(*) FROM (SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('leads','activities','tasks','pipeline_stages','tenants','agent_users') EXCEPT SELECT * FROM public._before_cols) x")
[ "$SAME" = "0" ] || { echo "FAIL: rollback left an existing table changed"; exit 1; }
[ "$("${PSQL[@]}" -At -c "SELECT count(*) > 0 FROM leads")" = "t" ] || { echo "FAIL: rollback removed leads"; exit 1; }
echo "ok: rollback removes every object of 137, leaves existing tables and the leads that were created"
echo "lead-intake (137): ALL PASSED"
