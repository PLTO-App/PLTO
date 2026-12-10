#!/usr/bin/env bash
# בדיקות מסד למיגרציה 136 (הגנת Lifetime בהארכת ניסיון) ולהענקת Lifetime בלי תגמול הפניה.
# מקים Postgres מקומי זמני, טוען סכמה מינימלית ואת הפונקציות האמיתיות מקובצי המיגרציה בריפו,
# מריץ את supabase/tests/sql/136_admin_lifetime_guards.test.sql, ומוחק את הכול בסוף.
# לא מתחבר לשום מסד חי. דורש Postgres 16 מקומי (PG_BIN) ומשתמש מערכת postgres כשרצים כ-root.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PORT="${PG_TEST_PORT:-54329}"
WORK="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$WORK"; RUN_AS=(runuser -u postgres --); fi
cleanup() { "${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

"${RUN_AS[@]}" "$PG_BIN/initdb" -D "$WORK/data" -A trust -U postgres >/dev/null
"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
PSQL=("${RUN_AS[@]}" psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d postgres)

# סכמה מינימלית: רק העמודות שהפונקציות הנבדקות נוגעות בהן
"${PSQL[@]}" <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'admin@test.local' $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT '00000000-0000-0000-0000-0000000000ff'::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated;
-- תחליף לבדיקת המנהל האמיתית (130): נשלט בבדיקה דרך test.is_admin
CREATE FUNCTION public._is_plto_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(current_setting('test.is_admin', true), '') = 'true' $$;
CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  plan text NOT NULL DEFAULT 'trial' CHECK (plan IN ('trial','basic','pro','premium','cancelled','lifetime')),
  trial_ends_at timestamptz,
  plan_expires_at timestamptz,
  billing_period text
);
CREATE TABLE public.lead_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_tenant_id uuid REFERENCES public.tenants(id),
  accepted_by_tenant_id uuid REFERENCES public.tenants(id),
  status text,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE public.audit_log (
  id bigserial PRIMARY KEY, tenant_id uuid, action text, entity_type text, entity_id uuid, new_value jsonb
);
GRANT SELECT ON public.tenants TO authenticated;
SQL

# טבלת התגמולים מ-101, והפונקציות האמיתיות מהריפו
python3 - "$ROOT" > "$WORK/functions.sql" <<'PY'
import re, sys, pathlib
mig = pathlib.Path(sys.argv[1]) / 'supabase' / 'migrations'
def block(file, pattern):
    s = (mig / file).read_text(encoding='utf-8')
    m = re.search(pattern, s, re.S)
    if not m: sys.exit(f'not found in {file}: {pattern[:60]}')
    return m.group(0)
def func(file, name):
    return block(file, r'CREATE OR REPLACE FUNCTION public\.' + re.escape(name) + r'\(.*?AS (\$\w*\$).*?\1;')
out = []
out.append(block('101_referral_conversion_reward.sql', r'CREATE TABLE IF NOT EXISTS referral_conversion_rewards \(.*?\n\);'))
out.append(block('107_cap_reward_to_lower_plan_value.sql', r'ALTER TABLE referral_conversion_rewards\s+ADD COLUMN IF NOT EXISTS converted_monthly_value_at_conversion.*?;'))
out.append(func('103_lock_down_referral_reward_internals.sql', '_plan_price_config'))
out.append(func('107_cap_reward_to_lower_plan_value.sql', '_process_referral_conversion_reward'))
out.append(func('107_cap_reward_to_lower_plan_value.sql', '_referral_conversion_trigger'))
out.append(block('101_referral_conversion_reward.sql', r'CREATE TRIGGER referral_conversion_reward_trg.*?;'))
# admin_set_plan מ-100, עם בדיקת המנהל של 130 (_is_plto_admin במקום רשימת המיילים), כמו הגרסה החיה
sp = func('100_retroactive_admin_set_plan.sql', 'admin_set_plan')
sp, n = re.subn(r"IF v_caller NOT IN \([^)]*\) THEN", "IF NOT public._is_plto_admin() THEN", sp)
if n != 1: sys.exit('admin_set_plan guard not replaced')
out.append(sp)
out.append('REVOKE EXECUTE ON FUNCTION public.admin_set_plan(uuid, text, timestamptz) FROM PUBLIC, anon;')
out.append('GRANT EXECUTE ON FUNCTION public.admin_set_plan(uuid, text, timestamptz) TO authenticated;')
print('\n\n'.join(out))
PY
"${PSQL[@]}" -f - < "$WORK/functions.sql"

# הגרסה הקודמת של admin_extend_trial (044 עם בדיקת 130), כדי שהמיגרציה תרוץ כ-CREATE OR REPLACE כמו בחי
python3 - "$ROOT" > "$WORK/prev.sql" <<'PY'
import re, sys, pathlib
s = (pathlib.Path(sys.argv[1]) / 'supabase/migrations/044_fix_admin_rpc_missing_auth_guard.sql').read_text(encoding='utf-8')
f = re.search(r'CREATE OR REPLACE FUNCTION public\.admin_extend_trial\(.*?AS (\$\w*\$).*?\1;', s, re.S).group(0)
f, n = re.subn(r"IF v_caller NOT IN \([^)]*\) THEN", "IF NOT public._is_plto_admin() THEN", f)
if n != 1: sys.exit('admin_extend_trial guard not replaced')
print(f)
print('REVOKE EXECUTE ON FUNCTION public.admin_extend_trial(uuid, integer) FROM PUBLIC, anon;')
print('GRANT EXECUTE ON FUNCTION public.admin_extend_trial(uuid, integer) TO authenticated;')
PY
"${PSQL[@]}" -f - < "$WORK/prev.sql"

# המיגרציה עצמה, פעמיים (חייבת להיות בטוחה להרצה חוזרת)
"${PSQL[@]}" -f - < "$ROOT/supabase/migrations/136_admin_lifetime_guards.sql"
"${PSQL[@]}" -f - < "$ROOT/supabase/migrations/136_admin_lifetime_guards.sql"

# הבדיקות
OUT="$("${PSQL[@]}" -f - < "$ROOT/supabase/tests/sql/136_admin_lifetime_guards.test.sql" 2>&1)" || { echo "$OUT"; echo "✗ בדיקות המסד נכשלו"; exit 1; }
echo "$OUT" | grep -E "PASS|FAIL" | sed 's/^.*NOTICE:  //'
echo "$OUT" | grep -q ALL_DB_TESTS_PASSED && echo "כל בדיקות המסד עברו" || { echo "$OUT"; exit 1; }
