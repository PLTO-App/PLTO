-- בדיקות למיגרציה 136 ולהענקת Lifetime (החלטת דוד, 10.12.2026).
-- רץ על Postgres מקומי זמני דרך scripts/test-db-admin-lifetime.sh, אחרי סכמה מינימלית
-- והפונקציות האמיתיות מהריפו (admin_set_plan, _plan_price_config, טריגר תגמול ההפניה, 136).
-- כל כשל זורק שגיאה, וה-runner נכשל (ON_ERROR_STOP).

\set ON_ERROR_STOP on

-- נתוני בדיקה
INSERT INTO tenants (id, name, plan, trial_ends_at) VALUES
  ('00000000-0000-0000-0000-000000000001', 'lifetime-a', 'lifetime', NULL),
  ('00000000-0000-0000-0000-000000000002', 'trial-a',    'trial',    now() + interval '5 days'),
  ('00000000-0000-0000-0000-000000000003', 'cancel-a',   'cancelled', now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000004', 'pro-a',      'pro',      NULL),
  ('00000000-0000-0000-0000-000000000005', 'premium-a',  'premium',  NULL),
  ('00000000-0000-0000-0000-000000000006', 'basic-a',    'basic',    NULL),
  -- מפנה בתוכנית בתשלום, ושני עסקים שהגיעו דרכו בהפניה
  ('00000000-0000-0000-0000-000000000010', 'referrer',   'pro',      NULL),
  ('00000000-0000-0000-0000-000000000011', 'referred-free', 'trial', now() + interval '10 days'),
  ('00000000-0000-0000-0000-000000000012', 'referred-paid', 'trial', now() + interval '10 days');
UPDATE tenants SET plan_expires_at = now() + interval '30 days' WHERE id = '00000000-0000-0000-0000-000000000010';
INSERT INTO lead_referrals (id, from_tenant_id, accepted_by_tenant_id, status, created_at) VALUES
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000011', 'accepted', now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000012', 'accepted', now() - interval '1 day');

CREATE TEMP TABLE before_rows AS SELECT * FROM tenants;
GRANT SELECT ON before_rows TO authenticated;

-- מנהל מחובר
SET test.is_admin = 'true';
SET ROLE authenticated;

-- 1. הארכה לחשבון lifetime נחסמת והשורה לא משתנה
DO $t$
BEGIN
  BEGIN
    PERFORM admin_extend_trial('00000000-0000-0000-0000-000000000001', 7);
    RAISE EXCEPTION 'FAIL 1: extension of lifetime was allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'trial_extension_not_allowed' THEN RAISE; END IF;
  END;
  IF EXISTS (SELECT 1 FROM tenants t JOIN before_rows b USING (id)
             WHERE t.id = '00000000-0000-0000-0000-000000000001'
               AND (t.plan, t.trial_ends_at) IS DISTINCT FROM (b.plan, b.trial_ends_at)) THEN
    RAISE EXCEPTION 'FAIL 1: lifetime row changed';
  END IF;
  RAISE NOTICE 'PASS 1: lifetime cannot be extended, row unchanged';
END $t$;

-- 2. הארכה לתוכניות בתשלום נחסמת
DO $t$
DECLARE v_id uuid;
BEGIN
  FOREACH v_id IN ARRAY ARRAY['00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000006']::uuid[] LOOP
    BEGIN
      PERFORM admin_extend_trial(v_id, 7);
      RAISE EXCEPTION 'FAIL 2: extension of paid plan % was allowed', v_id;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'trial_extension_not_allowed' THEN RAISE; END IF;
    END;
  END LOOP;
  IF EXISTS (SELECT 1 FROM tenants t JOIN before_rows b USING (id)
             WHERE t.plan IN ('pro','premium','basic') AND t.id <> '00000000-0000-0000-0000-000000000010'
               AND (t.plan, t.trial_ends_at) IS DISTINCT FROM (b.plan, b.trial_ends_at)) THEN
    RAISE EXCEPTION 'FAIL 2: paid row changed';
  END IF;
  RAISE NOTICE 'PASS 2: basic/pro/premium cannot be extended, rows unchanged';
END $t$;

-- 3. הארכה לחשבון בניסיון עובדת (7 ימים מעל התאריך הקיים)
DO $t$
DECLARE v_before timestamptz; v_after timestamptz; v_plan text;
BEGIN
  SELECT trial_ends_at INTO v_before FROM before_rows WHERE id = '00000000-0000-0000-0000-000000000002';
  PERFORM admin_extend_trial('00000000-0000-0000-0000-000000000002', 7);
  SELECT trial_ends_at, plan INTO v_after, v_plan FROM tenants WHERE id = '00000000-0000-0000-0000-000000000002';
  IF v_plan <> 'trial' OR v_after <> v_before + interval '7 days' THEN
    RAISE EXCEPTION 'FAIL 3: trial extension wrong (% -> %, plan %)', v_before, v_after, v_plan;
  END IF;
  RAISE NOTICE 'PASS 3: trial extended by 7 days';
END $t$;

-- 4. הארכה לחשבון שבוטל פותחת ניסיון מהיום
DO $t$
DECLARE v_after timestamptz; v_plan text;
BEGIN
  PERFORM admin_extend_trial('00000000-0000-0000-0000-000000000003', 14);
  SELECT trial_ends_at, plan INTO v_after, v_plan FROM tenants WHERE id = '00000000-0000-0000-0000-000000000003';
  IF v_plan <> 'trial' OR v_after < now() + interval '14 days' - interval '1 minute' OR v_after > now() + interval '14 days' + interval '1 minute' THEN
    RAISE EXCEPTION 'FAIL 4: cancelled extension wrong (%, plan %)', v_after, v_plan;
  END IF;
  RAISE NOTICE 'PASS 4: cancelled reopened as trial for 14 days from now';
END $t$;

-- 5. מספר ימים לא חיובי ועסק שלא קיים נכשלים
DO $t$
BEGIN
  BEGIN PERFORM admin_extend_trial('00000000-0000-0000-0000-000000000002', -5); RAISE EXCEPTION 'FAIL 5a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid days' THEN RAISE; END IF; END;
  BEGIN PERFORM admin_extend_trial('00000000-0000-0000-0000-000000000002', 0); RAISE EXCEPTION 'FAIL 5b';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid days' THEN RAISE; END IF; END;
  BEGIN PERFORM admin_extend_trial('00000000-0000-0000-0000-000000000099', 7); RAISE EXCEPTION 'FAIL 5c';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'tenant not found' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 5: negative/zero days and unknown tenant rejected';
END $t$;

-- 6. משתמש שאינו מנהל נחסם
SET test.is_admin = 'false';
DO $t$
BEGIN
  BEGIN PERFORM admin_extend_trial('00000000-0000-0000-0000-000000000002', 7); RAISE EXCEPTION 'FAIL 6';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'admin access required' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 6: non-admin blocked';
END $t$;
SET test.is_admin = 'true';
RESET ROLE;

-- 7. הרשאות: anon לא יכול להריץ, authenticated יכול, ויש פונקציה אחת בשם הזה
DO $t$
BEGIN
  IF has_function_privilege('anon', 'public.admin_extend_trial(uuid,integer)', 'execute') THEN
    RAISE EXCEPTION 'FAIL 7: anon can execute';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.admin_extend_trial(uuid,integer)', 'execute') THEN
    RAISE EXCEPTION 'FAIL 7: authenticated cannot execute';
  END IF;
  IF (SELECT count(*) FROM pg_proc WHERE proname = 'admin_extend_trial') <> 1 THEN
    RAISE EXCEPTION 'FAIL 7: overloads exist';
  END IF;
  RAISE NOTICE 'PASS 7: grants (anon no, authenticated yes), single overload';
END $t$;

-- 8. הענקת Lifetime לעסק שהגיע מהפניה: אין תגמול, תוקף המפנה לא זז, אין רישום ביומן
SET ROLE authenticated;
SELECT admin_set_plan('00000000-0000-0000-0000-000000000011', 'lifetime', NULL);
RESET ROLE;
DO $t$
BEGIN
  IF EXISTS (SELECT 1 FROM referral_conversion_rewards WHERE converted_tenant_id = '00000000-0000-0000-0000-000000000011') THEN
    RAISE EXCEPTION 'FAIL 8: reward row created for free lifetime grant';
  END IF;
  IF (SELECT plan_expires_at FROM tenants WHERE id = '00000000-0000-0000-0000-000000000010')
     IS DISTINCT FROM (SELECT plan_expires_at FROM before_rows WHERE id = '00000000-0000-0000-0000-000000000010') THEN
    RAISE EXCEPTION 'FAIL 8: referrer plan_expires_at moved';
  END IF;
  IF EXISTS (SELECT 1 FROM audit_log WHERE action = 'reward.referral_conversion_credited') THEN
    RAISE EXCEPTION 'FAIL 8: reward audit written';
  END IF;
  IF (SELECT (plan, trial_ends_at) FROM tenants WHERE id = '00000000-0000-0000-0000-000000000011') IS DISTINCT FROM ('lifetime'::text, NULL::timestamptz) THEN
    RAISE EXCEPTION 'FAIL 8: tenant not lifetime with null trial_ends_at';
  END IF;
  RAISE NOTICE 'PASS 8: lifetime grant -> no referral reward, referrer unchanged';
END $t$;

-- 9. נסיגה: מעבר מניסיון ל-premium (המרה בתשלום) עדיין מפעיל תגמול כמו היום
SET ROLE authenticated;
SELECT admin_set_plan('00000000-0000-0000-0000-000000000012', 'premium', NULL);
RESET ROLE;
DO $t$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM referral_conversion_rewards
                 WHERE converted_tenant_id = '00000000-0000-0000-0000-000000000012' AND credit_status = 'credited') THEN
    RAISE EXCEPTION 'FAIL 9: paid conversion did not credit the referrer';
  END IF;
  IF (SELECT plan_expires_at FROM tenants WHERE id = '00000000-0000-0000-0000-000000000010')
     <= (SELECT plan_expires_at FROM before_rows WHERE id = '00000000-0000-0000-0000-000000000010') THEN
    RAISE EXCEPTION 'FAIL 9: referrer plan_expires_at did not move';
  END IF;
  RAISE NOTICE 'PASS 9: trial -> premium still credits the referrer (regression)';
END $t$;

-- 10. חשבונות שלא נגענו בהם לא השתנו
DO $t$
BEGIN
  IF EXISTS (SELECT 1 FROM tenants t JOIN before_rows b USING (id)
             WHERE t.id IN ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000004',
                            '00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000006')
               AND (t.plan, t.trial_ends_at, t.plan_expires_at) IS DISTINCT FROM (b.plan, b.trial_ends_at, b.plan_expires_at)) THEN
    RAISE EXCEPTION 'FAIL 10: untouched accounts changed';
  END IF;
  RAISE NOTICE 'PASS 10: untouched accounts unchanged';
END $t$;

\echo ALL_DB_TESTS_PASSED
