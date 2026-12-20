-- בדיקה: העסק PLTO כפי שהוא בחי אחרי החלפת השלבים (אותו מזהה, שישה שלבים באותם שמות, צבעים, סדר ודגלים, וליד אחד בשלב הראשון)
-- ← הסקריפט של התפקידים ← הקליטה מזהה אותם. רץ מ-scripts/test-db-lead-intake.sh, אחרי בדיקות ההתנהגות.
\set ON_ERROR_STOP on
SET client_min_messages = notice;
CREATE FUNCTION pg_temp.ok(c boolean, msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF c IS NOT TRUE THEN RAISE EXCEPTION 'FAIL: %', msg; END IF; RAISE NOTICE 'ok: %', msg; END $$;

DO $$
DECLARE
  t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000';
  ag uuid; src jsonb; r jsonb; s1 uuid; lead0 uuid; newl uuid;
BEGIN
  INSERT INTO tenants (id, name, slug, plan) VALUES (t, 'PLTO', 'agency-887d8b10e940', 'trial');
  INSERT INTO agent_users (tenant_id, name, email, role) VALUES (t, 'בעלים', 'info@plto.test', 'owner') RETURNING id INTO ag;
  INSERT INTO pipeline_stages (tenant_id, name, color, order_idx, is_terminal, is_won) VALUES
    (t, 'פנייה חדשה',      '#94A3B8', 1, false, false), (t, 'ממתין לתשובה', '#3B82F6', 2, false, false),
    (t, 'נדרש בירור',      '#8B5CF6', 3, false, false), (t, 'הצעה שנשלחה',  '#F59E0B', 4, false, false),
    (t, 'עסקה שנסגרה',     '#10B981', 5, true,  true),  (t, 'פנייה שלא התקדמה', '#EF4444', 6, true, false);
  -- הליד הקיים בחי: בשלב הראשון, מקור ad, סטטוס new, עם פעילות קצרה אחת
  INSERT INTO leads (tenant_id, pipeline_stage_id, name, phone, source) VALUES (t, (SELECT id FROM pipeline_stages WHERE tenant_id = t AND order_idx = 1), 'ליד קיים', '0521230000', 'ad') RETURNING id INTO lead0;
  INSERT INTO activities (tenant_id, lead_id, type, content) VALUES (t, lead0, 'note', 'הערה קיימת');
END $$;

\i supabase/ops/137_intake_stage_roles_plto.sql

DO $$
DECLARE
  t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000';
  ag uuid := (SELECT id FROM agent_users WHERE tenant_id = '7fc779ef-14fa-4a5a-8feb-22b476300000');
  src jsonb; r jsonb; lead0 uuid := (SELECT id FROM leads WHERE phone = '0521230000'); nid uuid; stalled uuid;
  env jsonb;
BEGIN
  PERFORM pg_temp.ok((SELECT count(*) FROM intake_stage_roles WHERE tenant_id = t) = 6, 'all six stages get a role');
  PERFORM pg_temp.ok((SELECT string_agg(r.role, ',' ORDER BY s.order_idx) FROM intake_stage_roles r JOIN pipeline_stages s ON s.id = r.stage_id WHERE r.tenant_id = t) = 'new,waiting,needs_info,quote_sent,won,stalled', 'roles follow the stage order: new, waiting, needs_info, quote_sent, won, stalled');
  PERFORM pg_temp.ok(public._intake_role_of_stage(t, (SELECT pipeline_stage_id FROM leads WHERE id = lead0)) = 'new', 'the existing lead (first stage) is recognised as role "new"');

  src := create_lead_source(t, 'website', 'האתר של PLTO', ag, false);
  env := jsonb_build_object('schema','plto.lead.v1','external_ref','plto_ref_0001','contact',jsonb_build_object('name','פונה חדש','phone','0501112222'),'origin',jsonb_build_object('kind','website'),'brief',jsonb_build_object('text','בדיקת קליטה'));
  r := intake_lead(src->>'key', env);
  nid := (SELECT id FROM leads WHERE phone = '0501112222');
  PERFORM pg_temp.ok(r->>'outcome' = 'created' AND (SELECT name FROM pipeline_stages WHERE id = (SELECT pipeline_stage_id FROM leads WHERE id = nid)) = 'פנייה חדשה', 'a new inquiry lands in the stage named "פנייה חדשה"');
  PERFORM pg_temp.ok((SELECT agent_id FROM leads WHERE id = nid) = ag, 'and is assigned to the owner (info@plto.app) as the default agent');

  -- פנייה חוזרת לליד שהוזז ל"פנייה שלא התקדמה": חוזר ל"פנייה חדשה"
  UPDATE leads SET pipeline_stage_id = (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t AND role = 'stalled') WHERE id = nid;
  r := intake_lead(src->>'key', jsonb_set(jsonb_set(env, '{external_ref}', '"plto_ref_0002"'), '{brief,text}', '"פנייה נוספת"'));
  PERFORM pg_temp.ok(r->>'outcome' = 'merged' AND (SELECT name FROM pipeline_stages WHERE id = (SELECT pipeline_stage_id FROM leads WHERE id = nid)) = 'פנייה חדשה', 'a returning inquiry on "פנייה שלא התקדמה" moves the lead back to "פנייה חדשה"');

  -- עסקה שנסגרה: כרטיס חדש, והישן לא משתנה
  UPDATE leads SET pipeline_stage_id = (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t AND role = 'won') WHERE id = nid;
  r := intake_lead(src->>'key', jsonb_set(jsonb_set(env, '{external_ref}', '"plto_ref_0003"'), '{brief,text}', '"פרויקט חדש"'));
  PERFORM pg_temp.ok(r->>'outcome' = 'created' AND (SELECT name FROM pipeline_stages WHERE id = (SELECT pipeline_stage_id FROM leads WHERE id = nid)) = 'עסקה שנסגרה' AND (SELECT count(*) FROM leads WHERE phone = '0501112222') = 2, 'a customer in "עסקה שנסגרה" gets a new card; the closed deal stays in its stage');

  -- הליד הקיים ופעילותו נשארו
  PERFORM pg_temp.ok((SELECT count(*) FROM activities WHERE lead_id = lead0 AND content = 'הערה קיימת') = 1 AND (SELECT status FROM leads WHERE id = lead0) = 'new', 'the lead that existed before the stage change and its note are untouched');

  -- המעקב: ליד בשלב בלי תפקיד נשאר hold. כאן לכל ששת השלבים יש תפקיד, ולכן תמונת המצב מחזירה שלב
  PERFORM pg_temp.ok((lead_followup_snapshot(lead0))->>'stage' = 'new', 'the follow-up snapshot reads the stage role "new" for the existing lead');
END $$;
