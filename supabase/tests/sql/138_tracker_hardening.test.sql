-- בדיקות התנהגות למיגרציה 138, חיזוק דף המעקב האישי (ר' scripts/test-db-lead-tracker.sh). כל כשל זורק שגיאה, והריצה נעצרת.
-- רצות מתיקיית שורש הריפו (\i לסקריפט התפעול של PLTO).
\set ON_ERROR_STOP on
SET client_min_messages = notice;
CREATE FUNCTION pg_temp.ok(c boolean, msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF c IS NOT TRUE THEN RAISE EXCEPTION 'FAIL: %', msg; END IF; RAISE NOTICE 'ok: %', msg; END $$;

-- ── עסק PLTO (שישה שלבים, תפקידים) ועסק ישן בלי תפקידים ──────────────────────────────────────────────────────
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-00000000a001'), ('00000000-0000-0000-0000-00000000a002');
DO $$
DECLARE t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000'; l uuid := '11111111-1111-1111-1111-111111111111';
BEGIN
  INSERT INTO tenants (id, name, slug, plan, trial_ends_at) VALUES (t, 'PLTO', 'agency-887d8b10e940', 'trial', now() + interval '30 days');
  INSERT INTO agent_users (tenant_id, auth_user_id, name, email, role) VALUES (t, '00000000-0000-0000-0000-00000000a001', 'בעלים', 'info@plto.test', 'owner');
  INSERT INTO pipeline_stages (tenant_id, name, color, order_idx, is_terminal, is_won) VALUES
    (t, 'פנייה חדשה', '#94A3B8', 1, false, false), (t, 'ממתין לתשובה', '#3B82F6', 2, false, false),
    (t, 'נדרש בירור', '#8B5CF6', 3, false, false), (t, 'הצעה שנשלחה', '#F59E0B', 4, false, false),
    (t, 'עסקה שנסגרה', '#10B981', 5, true, true), (t, 'פנייה שלא התקדמה', '#EF4444', 6, true, false);
  -- עסק ישן: שלבים משלו, אחד מנצח ואחד סופי "לא נסגר"
  INSERT INTO tenants (id, name, slug, plan, trial_ends_at) VALUES ('22222222-2222-2222-2222-222222222222', 'ישן', 'legacy-1', 'trial', now() + interval '30 days');
  INSERT INTO agent_users (tenant_id, auth_user_id, name, email, role) VALUES ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-00000000a002', 'בעלים', 'o@legacy.test', 'owner');
  INSERT INTO pipeline_stages (tenant_id, name, color, order_idx, is_terminal, is_won) VALUES
    ('22222222-2222-2222-2222-222222222222', 'ליד', '#1', 1, false, false), ('22222222-2222-2222-2222-222222222222', 'פגישה', '#2', 2, false, false),
    ('22222222-2222-2222-2222-222222222222', 'נסגר', '#3', 3, true, true), ('22222222-2222-2222-2222-222222222222', 'אבוד', '#4', 4, true, false);
END $$;
\i supabase/ops/137_intake_stage_roles_plto.sql

CREATE TABLE public._t (name text PRIMARY KEY, v text);
DO $$
DECLARE t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000'; lt uuid := '22222222-2222-2222-2222-222222222222'; l uuid; ll uuid; link jsonb; pin jsonb; s text;
BEGIN
  INSERT INTO leads (tenant_id, pipeline_stage_id, name, phone, source) VALUES
    (t, (SELECT id FROM pipeline_stages WHERE tenant_id = t AND order_idx = 1), 'דנה בדיקה', '0521110000', 'website') RETURNING id INTO l;
  INSERT INTO leads (tenant_id, pipeline_stage_id, name, phone, source) VALUES
    (lt, (SELECT id FROM pipeline_stages WHERE tenant_id = lt AND order_idx = 2), 'ליד ישן', '0522220000', 'website') RETURNING id INTO ll;
  PERFORM set_config('test.uid', '00000000-0000-0000-0000-00000000a001', false);
  link := get_or_create_lead_tracker_link(l);
  pin := set_lead_tracker_write_pin(l);
  INSERT INTO _t VALUES ('lead', l::text), ('slug', link->>'slug'), ('pin', pin->>'pin');
  PERFORM set_config('test.uid', '00000000-0000-0000-0000-00000000a002', false);
  link := get_or_create_lead_tracker_link(ll);
  INSERT INTO _t VALUES ('llead', ll::text), ('lslug', link->>'slug');
  PERFORM set_config('test.uid', '', false);
END $$;

-- ── 1. מה שהלקוח רואה בעסק עם תפקידים: רק צעדים שכבר קרו בפועל, בנוסחים שאושרו ─────────────────────────────────────
CREATE FUNCTION pg_temp.steps(r jsonb) RETURNS text LANGUAGE sql AS $$ SELECT coalesce(string_agg(e->>'name', '|' ORDER BY (e->>'order_idx')::int), '') FROM jsonb_array_elements(r->'stages') e $$;
CREATE FUNCTION pg_temp.go(p_order int) RETURNS jsonb LANGUAGE plpgsql AS $$
BEGIN
  UPDATE leads SET pipeline_stage_id = (SELECT id FROM pipeline_stages WHERE tenant_id = '7fc779ef-14fa-4a5a-8feb-22b476300000' AND order_idx = p_order) WHERE id = (SELECT v::uuid FROM _t WHERE name = 'lead');
  RETURN get_public_lead_tracker((SELECT v FROM _t WHERE name = 'slug'));
END $$;
DO $$
DECLARE r jsonb;
BEGIN
  r := pg_temp.go(1);
  PERFORM pg_temp.ok((r->>'available')::boolean, 'the tracker page is available');
  PERFORM pg_temp.ok(pg_temp.steps(r) = 'הפנייה התקבלה' AND r->>'progress_state' = 'active' AND r->>'current_stage_id' = 'step:received',
    'new inquiry: only "הפנייה התקבלה" is shown (no offer step and no work-start step before they happened)');
  PERFORM pg_temp.ok(r::text NOT LIKE '%נדרש בירור%' AND r::text NOT LIKE '%ממתין לתשובה%' AND r::text NOT LIKE '%פנייה שלא התקדמה%' AND r::text NOT LIKE '%עסקה שנסגרה%' AND r::text NOT LIKE '%פנייה חדשה%',
    'no internal stage name appears anywhere in the public payload');
  PERFORM pg_temp.ok(r::text NOT LIKE '%0521110000%', 'the phone number is not in the payload');
  r := pg_temp.go(2);
  PERFORM pg_temp.ok(pg_temp.steps(r) = 'הפנייה התקבלה|הפנייה בבדיקה' AND r->>'current_stage_id' = 'step:review', '"ממתין לתשובה": received and in review, nothing later');
  r := pg_temp.go(3);
  PERFORM pg_temp.ok(pg_temp.steps(r) = 'הפנייה התקבלה|הפנייה בבדיקה' AND r->>'current_stage_id' = 'step:review', '"נדרש בירור" is the same review step');
  r := pg_temp.go(4);
  PERFORM pg_temp.ok(pg_temp.steps(r) = 'הפנייה התקבלה|הפנייה בבדיקה|הצעה נשלחה' AND r->>'current_stage_id' = 'step:offer' AND r->>'won_note' IS NULL, '"הצעה שנשלחה": the offer step appears only now, and there is no work-start step yet');
  r := pg_temp.go(5);
  PERFORM pg_temp.ok(pg_temp.steps(r) = 'הפנייה התקבלה|הפנייה בבדיקה|הצעה נשלחה|העבודה מתחילה' AND r->>'progress_state' = 'won' AND r->>'current_stage_id' = 'step:won'
                     AND r->>'won_note' = '🎉 העבודה מתחילה' AND (SELECT (e->>'is_won')::boolean FROM jsonb_array_elements(r->'stages') e WHERE e->>'id' = 'step:won'),
    'closed deal: "העבודה מתחילה" appears now, state won, with the banner text');
  -- הבאג שנמצא: ליד שלא התקדם לא מקבל ✓ על "עסקה שנסגרה" ולא רואה הצעה או תחילת עבודה
  r := pg_temp.go(6);
  PERFORM pg_temp.ok(r->>'progress_state' = 'paused' AND pg_temp.steps(r) = 'הפנייה התקבלה' AND r->>'current_stage_id' = 'step:received' AND r::text NOT LIKE '%פנייה שלא התקדמה%',
    'a lead that did not progress is paused: only "הפנייה התקבלה", no offer or work-start step, internal name hidden');
  UPDATE leads SET pipeline_stage_id = NULL WHERE id = (SELECT v::uuid FROM _t WHERE name = 'lead');
  r := get_public_lead_tracker((SELECT v FROM _t WHERE name = 'slug'));
  PERFORM pg_temp.ok(r->>'progress_state' = 'paused' AND pg_temp.steps(r) = 'הפנייה התקבלה', 'a lead with no stage is paused');
  PERFORM pg_temp.go(1);
END $$;

-- ── 2. עסק בלי תפקידים: השלבים שלו, בלי שלב סופי שאינו מנצח ────────────────────────────────────────────────
DO $$
DECLARE lt uuid := '22222222-2222-2222-2222-222222222222'; ll uuid := (SELECT v::uuid FROM _t WHERE name = 'llead'); slug text := (SELECT v FROM _t WHERE name = 'lslug'); r jsonb;
BEGIN
  r := get_public_lead_tracker(slug);
  PERFORM pg_temp.ok((SELECT string_agg(e->>'name', '|' ORDER BY (e->>'order_idx')::int) FROM jsonb_array_elements(r->'stages') e) = 'ליד|פגישה|נסגר', 'legacy business: its own stages, without the terminal not-won stage');
  PERFORM pg_temp.ok(r->>'progress_state' = 'active' AND r->>'current_stage_id' = (SELECT id::text FROM pipeline_stages WHERE tenant_id = lt AND order_idx = 2), 'legacy: current stage is the lead''s stage');
  UPDATE leads SET pipeline_stage_id = (SELECT id FROM pipeline_stages WHERE tenant_id = lt AND order_idx = 4) WHERE id = ll;
  r := get_public_lead_tracker(slug);
  PERFORM pg_temp.ok(r->>'progress_state' = 'paused' AND r->'current_stage_id' = 'null'::jsonb AND jsonb_array_length(r->'stages') = 0, 'legacy: a lead in the terminal not-won stage is paused, with no steps shown at all');
  UPDATE leads SET pipeline_stage_id = (SELECT id FROM pipeline_stages WHERE tenant_id = lt AND order_idx = 3) WHERE id = ll;
  PERFORM pg_temp.ok(get_public_lead_tracker(slug)->>'progress_state' = 'won', 'legacy: the won stage gives state won');
END $$;

-- ── 3. קוד הזיהוי: 6 ספרות והגבלת ניסיונות ────────────────────────────────────────────────────────────────
DO $$
DECLARE slug text := (SELECT v FROM _t WHERE name = 'slug'); pin text := (SELECT v FROM _t WHERE name = 'pin'); l uuid := (SELECT v::uuid FROM _t WHERE name = 'lead');
  bad text; r jsonb; i int; pid uuid; n int; distinct_pins int;
BEGIN
  PERFORM pg_temp.ok(pin ~ '^[0-9]{6}$', 'a new code has six digits');
  PERFORM set_config('test.uid', '00000000-0000-0000-0000-00000000a001', false);
  SELECT count(DISTINCT (set_lead_tracker_write_pin(l))->>'pin') INTO distinct_pins FROM generate_series(1, 30);
  PERFORM pg_temp.ok(distinct_pins >= 25, 'codes are random (30 draws gave ' || distinct_pins || ' distinct)');
  pin := (set_lead_tracker_write_pin(l))->>'pin';
  PERFORM set_config('test.uid', '', false);
  bad := CASE WHEN pin = '000000' THEN '000001' ELSE '000000' END;
  SELECT c.id INTO pid FROM client_pages c WHERE c.slug = (SELECT v FROM _t WHERE name = 'slug') AND c.page_type = 'lead_tracker';
  FOR i IN 1..4 LOOP
    r := add_lead_tracker_client_message(slug, 'ניחוש ' || i, bad);
    PERFORM pg_temp.ok(r = '{"ok": false}'::jsonb, 'wrong code ' || i || ' is refused with the generic answer');
  END LOOP;
  PERFORM pg_temp.ok((SELECT fails FROM lead_tracker_pin_attempts WHERE page_id = pid) = 4 AND (SELECT locked_until FROM lead_tracker_pin_attempts WHERE page_id = pid) IS NULL, 'four failures counted, not locked yet');
  -- הניסיון החמישי נועל, וגם הקוד הנכון נדחה בזמן הנעילה, באותה תשובה
  r := add_lead_tracker_client_message(slug, 'ניחוש 5', bad);
  PERFORM pg_temp.ok((SELECT locked_until > now() FROM lead_tracker_pin_attempts WHERE page_id = pid), 'the fifth failure locks the page for messages');
  r := add_lead_tracker_client_message(slug, 'הקוד הנכון בזמן נעילה', pin);
  PERFORM pg_temp.ok(r = '{"ok": false}'::jsonb, 'the right code is refused while locked, with the same generic answer');
  PERFORM pg_temp.ok(NOT EXISTS (SELECT 1 FROM lead_tracker_updates WHERE lead_id = l AND sender = 'client'), 'nothing was written while locked');
  -- בתום הנעילה הקוד הנכון עובד, והמונה מתאפס
  UPDATE lead_tracker_pin_attempts SET locked_until = now() - interval '1 second' WHERE page_id = pid;
  r := add_lead_tracker_client_message(slug, 'אחרי הנעילה', pin);
  PERFORM pg_temp.ok((r->>'ok')::boolean AND (SELECT fails FROM lead_tracker_pin_attempts WHERE page_id = pid) = 0, 'after the lock ends the right code works and the counter resets');
  -- חלון ניסיונות שפג: כישלון אחד אחרי 4 ישנים לא נועל
  UPDATE lead_tracker_pin_attempts SET fails = 4, window_started_at = now() - interval '20 minutes' WHERE page_id = pid;
  r := add_lead_tracker_client_message(slug, 'ניחוש מאוחר', bad);
  PERFORM pg_temp.ok((SELECT fails FROM lead_tracker_pin_attempts WHERE page_id = pid) = 1 AND (SELECT locked_until FROM lead_tracker_pin_attempts WHERE page_id = pid) IS NULL, 'an old failure window expires: one new failure counts as one');
  -- פורמט לא תקין לא נספר ולא נכנס
  SELECT fails INTO n FROM lead_tracker_pin_attempts WHERE page_id = pid;
  r := add_lead_tracker_client_message(slug, 'x', 'abcdef');
  PERFORM pg_temp.ok(r = '{"ok": false}'::jsonb AND (SELECT fails FROM lead_tracker_pin_attempts WHERE page_id = pid) = n, 'a malformed code is refused without touching the counter');
  -- קוד ישן בן 4 ספרות נשאר תקף
  UPDATE client_pages SET write_pin = '1234' WHERE id = pid;
  r := add_lead_tracker_client_message(slug, 'קוד ישן', '1234');
  PERFORM pg_temp.ok((r->>'ok')::boolean, 'an existing four-digit code keeps working');
  -- חידוש קוד מאפס נעילה
  UPDATE lead_tracker_pin_attempts SET fails = 5, locked_until = now() + interval '10 minutes' WHERE page_id = pid;
  PERFORM set_config('test.uid', '00000000-0000-0000-0000-00000000a001', false);
  pin := (set_lead_tracker_write_pin(l))->>'pin';
  PERFORM set_config('test.uid', '', false);
  PERFORM pg_temp.ok(NOT EXISTS (SELECT 1 FROM lead_tracker_pin_attempts WHERE page_id = pid), 'issuing a new code clears the lock');
  INSERT INTO _t VALUES ('pin2', pin) ON CONFLICT (name) DO UPDATE SET v = EXCLUDED.v;
  -- הודעות כבויות או דף שלא קיים: אותה תשובה
  PERFORM pg_temp.ok(add_lead_tracker_client_message('0000000000000000', 'x', pin) = '{"ok": false}'::jsonb, 'unknown page: same generic answer');
END $$;

CREATE FUNCTION public._t_boom() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.content LIKE '%BOOM%' THEN RAISE EXCEPTION 'boom'; END IF; RETURN NEW; END $f$;

-- ── 4. הודעה נכנסת: פעילות, משימה, last_inbound, והחזרת ליד שלא התקדם ───────────────────────────────────────────
DO $$
DECLARE t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000'; l uuid := (SELECT v::uuid FROM _t WHERE name = 'lead'); slug text := (SELECT v FROM _t WHERE name = 'slug'); pin text := (SELECT v FROM _t WHERE name = 'pin2'); r jsonb;
  a_before int; ok_open int;
BEGIN
  DELETE FROM tasks WHERE lead_id = l; DELETE FROM activities WHERE lead_id = l; DELETE FROM lead_automation_state WHERE lead_id = l; DELETE FROM lead_tracker_updates WHERE lead_id = l;
  PERFORM pg_temp.ok(NOT EXISTS (SELECT 1 FROM lead_automation_state WHERE lead_id = l), 'start: the lead has no automation state row (not created by intake)');
  r := add_lead_tracker_client_message(slug, 'שלום, אפשר לדחות את הפגישה ליום חמישי?', pin);
  PERFORM pg_temp.ok((r->>'ok')::boolean, 'a message with the right code is accepted');
  PERFORM pg_temp.ok((SELECT count(*) FROM lead_tracker_updates WHERE lead_id = l AND sender = 'client') = 1, 'the message is stored for the unread badge');
  PERFORM pg_temp.ok((SELECT count(*) FROM activities WHERE lead_id = l AND type = 'note' AND metadata->>'kind' = 'tracker_message' AND metadata->>'actor' = 'client' AND content LIKE '%לדחות את הפגישה%') = 1,
    'an activity is written to the lead card');
  PERFORM pg_temp.ok((SELECT count(*) FROM tasks WHERE lead_id = l AND done = false AND notes = '[auto:tracker_message]' AND priority = 'high') = 1, 'one open high-priority task is created');
  PERFORM pg_temp.ok((SELECT last_inbound_at IS NOT NULL FROM lead_automation_state WHERE lead_id = l), 'last_inbound_at is set (the row is created when missing)');
  r := add_lead_tracker_client_message(slug, 'ועוד שאלה', pin);
  PERFORM pg_temp.ok((SELECT count(*) FROM tasks WHERE lead_id = l AND notes = '[auto:tracker_message]') = 1 AND (SELECT count(*) FROM activities WHERE lead_id = l AND metadata->>'kind' = 'tracker_message') = 2,
    'a second message adds an activity but not a second task');
  UPDATE tasks SET done = true WHERE lead_id = l;
  r := add_lead_tracker_client_message(slug, 'הודעה אחרי שהמשימה נסגרה', pin);
  PERFORM pg_temp.ok((SELECT count(*) FROM tasks WHERE lead_id = l AND done = false AND notes = '[auto:tracker_message]') = 1, 'after the task is done, a new message opens a new one');
  -- נוסח ההודעה נחתך ל-500 תווים
  r := add_lead_tracker_client_message(slug, repeat('א', 900), pin);
  PERFORM pg_temp.ok((SELECT max(char_length(title)) FROM lead_tracker_updates WHERE lead_id = l) = 500, 'a long message is cut to 500 characters');
  -- ליד שלא התקדם חוזר ל"פנייה חדשה"; עסקה שנסגרה לא זזה
  UPDATE leads SET pipeline_stage_id = (SELECT id FROM pipeline_stages WHERE tenant_id = t AND order_idx = 6) WHERE id = l;
  r := add_lead_tracker_client_message(slug, 'עדיין מעוניין', pin);
  PERFORM pg_temp.ok((SELECT s.order_idx FROM leads x JOIN pipeline_stages s ON s.id = x.pipeline_stage_id WHERE x.id = l) = 1, 'a message on a stalled lead moves it back to "פנייה חדשה"');
  UPDATE leads SET pipeline_stage_id = (SELECT id FROM pipeline_stages WHERE tenant_id = t AND order_idx = 5) WHERE id = l;
  r := add_lead_tracker_client_message(slug, 'תודה רבה', pin);
  PERFORM pg_temp.ok((SELECT s.order_idx FROM leads x JOIN pipeline_stages s ON s.id = x.pipeline_stage_id WHERE x.id = l) = 5, 'a message on a won lead does not move it');
  UPDATE leads SET pipeline_stage_id = (SELECT id FROM pipeline_stages WHERE tenant_id = t AND order_idx = 1) WHERE id = l;
  -- תופעת לוואי שנכשלת לא מאבדת את ההודעה
  CREATE TRIGGER trg_boom BEFORE INSERT ON activities FOR EACH ROW EXECUTE FUNCTION public._t_boom();
  SELECT count(*) INTO a_before FROM lead_tracker_updates WHERE lead_id = l AND sender = 'client';
  r := add_lead_tracker_client_message(slug, 'BOOM', pin);
  PERFORM pg_temp.ok((r->>'ok')::boolean AND (SELECT count(*) FROM lead_tracker_updates WHERE lead_id = l AND sender = 'client') = a_before + 1, 'if the activity cannot be written, the message itself is still saved and the client gets ok');
  DROP TRIGGER trg_boom ON activities;
  DROP FUNCTION public._t_boom();
  -- ההודעה מופיעה לדף עם הסימון "הודעה ממך"
  PERFORM pg_temp.ok(EXISTS (SELECT 1 FROM jsonb_array_elements(get_public_lead_tracker(slug)->'updates') e WHERE e->>'sender' = 'client'), 'the page feed returns the client message with sender = client');
END $$;

-- ── 5. הגבלת 100 העדכונים ────────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000'; l uuid := (SELECT v::uuid FROM _t WHERE name = 'lead'); slug text := (SELECT v FROM _t WHERE name = 'slug');
BEGIN
  INSERT INTO lead_tracker_updates (tenant_id, lead_id, title, created_at) SELECT t, l, 'עדכון ' || g, now() - (g || ' minutes')::interval FROM generate_series(1, 150) g;
  PERFORM pg_temp.ok(jsonb_array_length(get_public_lead_tracker(slug)->'updates') = 100, 'the feed is really capped at the latest 100 updates');
END $$;

-- ── 6. הרשאות וטבלאות ────────────────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
  PERFORM pg_temp.ok(has_function_privilege('anon', 'public.get_public_lead_tracker(text)', 'EXECUTE') AND has_function_privilege('anon', 'public.add_lead_tracker_client_message(text,text,text)', 'EXECUTE'), 'anon can call the two public tracker functions');
  PERFORM pg_temp.ok(NOT has_function_privilege('anon', 'public.set_lead_tracker_write_pin(uuid)', 'EXECUTE') AND has_function_privilege('authenticated', 'public.set_lead_tracker_write_pin(uuid)', 'EXECUTE'), 'only authenticated can issue a code');
  PERFORM pg_temp.ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.lead_tracker_pin_attempts'::regclass) AND NOT EXISTS (SELECT 1 FROM pg_policy WHERE polrelid = 'public.lead_tracker_pin_attempts'::regclass), 'the attempts table has RLS and no policy');
  PERFORM pg_temp.ok(NOT has_table_privilege('anon', 'public.lead_tracker_pin_attempts', 'SELECT') AND NOT has_table_privilege('authenticated', 'public.lead_tracker_pin_attempts', 'SELECT'), 'anon and authenticated have no privileges on the attempts table');
END $$;

DO $$ BEGIN RAISE NOTICE 'ALL_TRACKER_TESTS_PASSED'; END $$;
