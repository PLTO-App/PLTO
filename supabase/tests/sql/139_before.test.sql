-- 139, חלק ראשון: מוכיח שהפרצה קיימת בהגדרות של לפני 139 (המדיניות והרשאות ברירת המחדל של Supabase, כפי שאומתו בחי ב-21.12.2026).
-- בלי זה בדיקות ההגנה שאחריו לא היו מוכיחות כלום. מכין גם את הנתונים שחלק ב' משתמש בהם.
\set ON_ERROR_STOP on
SET client_min_messages = notice;
CREATE FUNCTION pg_temp.ok(c boolean, msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF c IS NOT TRUE THEN RAISE EXCEPTION 'FAIL: %', msg; END IF; RAISE NOTICE 'ok: %', msg; END $$;

INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-00000000a001'), ('00000000-0000-0000-0000-00000000a002'), ('00000000-0000-0000-0000-00000000a003'), ('00000000-0000-0000-0000-00000000a004');
DO $$
DECLARE t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000'; t2 uuid := '22222222-2222-2222-2222-222222222222';
BEGIN
  INSERT INTO tenants (id, name, slug, plan, trial_ends_at) VALUES (t, 'PLTO', 'agency-887d8b10e940', 'trial', now() + interval '30 days');
  INSERT INTO agent_users (tenant_id, auth_user_id, name, email, role) VALUES
    (t, '00000000-0000-0000-0000-00000000a001', 'בעלים', 'owner@plto.test', 'owner'),
    (t, '00000000-0000-0000-0000-00000000a003', 'סוכן', 'agent@plto.test', 'agent'),
    (t, '00000000-0000-0000-0000-00000000a004', 'צופה', 'viewer@plto.test', 'viewer');
  INSERT INTO pipeline_stages (tenant_id, name, color, order_idx, is_terminal, is_won) VALUES
    (t, 'פנייה חדשה', '#94A3B8', 1, false, false), (t, 'ממתין לתשובה', '#3B82F6', 2, false, false),
    (t, 'נדרש בירור', '#8B5CF6', 3, false, false), (t, 'הצעה שנשלחה', '#F59E0B', 4, false, false),
    (t, 'עסקה שנסגרה', '#10B981', 5, true, true), (t, 'פנייה שלא התקדמה', '#EF4444', 6, true, false);
  INSERT INTO tenants (id, name, slug, plan, trial_ends_at) VALUES (t2, 'עסק אחר', 'other-1', 'trial', now() + interval '30 days');
  INSERT INTO agent_users (tenant_id, auth_user_id, name, email, role) VALUES (t2, '00000000-0000-0000-0000-00000000a002', 'בעלים אחר', 'o@other.test', 'owner');
END $$;
\i supabase/ops/137_intake_stage_roles_plto.sql

-- עוזר: מריץ פקודה כמשתמש מחובר (תפקיד authenticated, uid נתון) ומחזיר 'rows:N' או 'err:<sqlstate>'
CREATE FUNCTION public._t_as(p_uid uuid, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  PERFORM set_config('test.uid', coalesce(p_uid::text, ''), true);
  SET LOCAL ROLE authenticated;
  BEGIN
    EXECUTE p_sql; GET DIAGNOSTICS n = ROW_COUNT;
    RESET ROLE; RETURN 'rows:' || n;
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE; RETURN 'err:' || SQLSTATE;
  END;
END $$;

DO $$
DECLARE r text; a uuid := '00000000-0000-0000-0000-00000000a003';
BEGIN
  r := public._t_as(a, $q$UPDATE agent_users SET role = 'owner' WHERE auth_user_id = '00000000-0000-0000-0000-00000000a003'$q$);
  PERFORM pg_temp.ok(r = 'rows:1' AND (SELECT role FROM agent_users WHERE auth_user_id = a) = 'owner', 'BEFORE 139: an ordinary agent promotes themselves to owner (the hole exists)');
  r := public._t_as(a, $q$UPDATE agent_users SET is_active = false WHERE email = 'viewer@plto.test'$q$);
  PERFORM pg_temp.ok(r = 'rows:1', 'BEFORE 139: a member switches another member off');
  UPDATE agent_users SET role = 'agent' WHERE auth_user_id = a;
  UPDATE agent_users SET is_active = true;
END $$;
