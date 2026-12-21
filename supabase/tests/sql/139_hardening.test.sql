-- 139, חלק שני: אחרי המיגרציה. הרשאות agent_users, מנגנון המעקב, נרמול טלפון. כל כשל זורק שגיאה והריצה נעצרת.
\set ON_ERROR_STOP on
SET client_min_messages = notice;
CREATE FUNCTION pg_temp.ok(c boolean, msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF c IS NOT TRUE THEN RAISE EXCEPTION 'FAIL: %', msg; END IF; RAISE NOTICE 'ok: %', msg; END $$;

-- ── A. agent_users ──────────────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000';
  ag uuid := '00000000-0000-0000-0000-00000000a003';   -- סוכן רגיל
  ow uuid := '00000000-0000-0000-0000-00000000a001';   -- בעלים
  r text; viewer_id uuid := (SELECT id FROM agent_users WHERE email = 'viewer@plto.test'); other_id uuid := (SELECT id FROM agent_users WHERE email = 'o@other.test');
BEGIN
  r := public._t_as(ag, $q$UPDATE agent_users SET role = 'owner' WHERE auth_user_id = '00000000-0000-0000-0000-00000000a003'$q$);
  PERFORM pg_temp.ok(r = 'err:42501' AND (SELECT role FROM agent_users WHERE auth_user_id = ag) = 'agent', 'a member cannot promote themselves to owner (the role stays "agent")');
  r := public._t_as(ag, $q$UPDATE agent_users SET is_active = false WHERE email = 'viewer@plto.test'$q$);
  PERFORM pg_temp.ok(r = 'err:42501' AND (SELECT is_active FROM agent_users WHERE id = viewer_id), 'a member cannot switch another member off');
  r := public._t_as(ag, $q$UPDATE agent_users SET is_active = false WHERE auth_user_id = '00000000-0000-0000-0000-00000000a003'$q$);
  PERFORM pg_temp.ok(r = 'err:42501', 'a member cannot switch themselves off or on either');
  r := public._t_as(ag, $q$UPDATE agent_users SET auth_user_id = '00000000-0000-0000-0000-00000000a004' WHERE email = 'viewer@plto.test'$q$);
  PERFORM pg_temp.ok(r = 'err:42501' AND (SELECT auth_user_id FROM agent_users WHERE id = viewer_id) = '00000000-0000-0000-0000-00000000a004', 'a member cannot change who a team member is linked to');
  r := public._t_as(ag, format($q$UPDATE agent_users SET tenant_id = '22222222-2222-2222-2222-222222222222' WHERE id = '%s'$q$, viewer_id));
  PERFORM pg_temp.ok(r = 'err:42501' AND (SELECT tenant_id FROM agent_users WHERE id = viewer_id) = t, 'a member cannot move a team member to another business');
  r := public._t_as(ag, $q$UPDATE agent_users SET email = 'x@x.test' WHERE auth_user_id = '00000000-0000-0000-0000-00000000a003'$q$);
  PERFORM pg_temp.ok(r = 'err:42501', 'the e-mail of a member is not editable from the client');
  r := public._t_as(ag, $q$INSERT INTO agent_users (tenant_id, name, email, role) VALUES ('7fc779ef-14fa-4a5a-8feb-22b476300000', 'עוד מושב', 'seat@plto.test', 'owner')$q$);
  PERFORM pg_temp.ok(r = 'err:42501' AND NOT EXISTS (SELECT 1 FROM agent_users WHERE email = 'seat@plto.test'), 'a member cannot add a row to bypass the seat limit');
  r := public._t_as(ow, $q$INSERT INTO agent_users (tenant_id, name, email, role) VALUES ('7fc779ef-14fa-4a5a-8feb-22b476300000', 'עוד מושב', 'seat@plto.test', 'agent')$q$);
  PERFORM pg_temp.ok(r = 'err:42501', 'not even an owner adds team members from the client (the invitation functions do that)');
  r := public._t_as(ow, $q$DELETE FROM agent_users WHERE email = 'viewer@plto.test'$q$);
  PERFORM pg_temp.ok(r = 'err:42501' AND EXISTS (SELECT 1 FROM agent_users WHERE id = viewer_id), 'nobody deletes a team member from the client');
  r := public._t_as(ow, $q$UPDATE agent_users SET role = 'viewer' WHERE email = 'agent@plto.test'$q$);
  PERFORM pg_temp.ok(r = 'err:42501', 'role changes are not a client operation, not even for the owner');

  r := public._t_as(ag, $q$UPDATE agent_users SET name = 'שם חדש' WHERE auth_user_id = '00000000-0000-0000-0000-00000000a003'$q$);
  PERFORM pg_temp.ok(r = 'rows:1' AND (SELECT name FROM agent_users WHERE auth_user_id = ag) = 'שם חדש', 'a member can still edit their own name (what the app does)');
  r := public._t_as(ag, $q$UPDATE agent_users SET name = 'חטיפה' WHERE email = 'viewer@plto.test'$q$);
  PERFORM pg_temp.ok(r = 'rows:0' AND (SELECT name FROM agent_users WHERE id = viewer_id) = 'צופה', 'a member cannot rename someone else');
  r := public._t_as(ag, $q$SELECT 1 FROM agent_users$q$);
  PERFORM pg_temp.ok(r = 'rows:3', 'a member still sees their own team (3) and nobody from another business');
  r := public._t_as(ag, format($q$SELECT 1 FROM agent_users WHERE id = '%s'$q$, other_id));
  PERFORM pg_temp.ok(r = 'rows:0', 'no row of another business is visible');

  -- the functions that run as the table owner (signup, invitations) are not affected
  CREATE FUNCTION public._t_promote(p uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $f$ UPDATE agent_users SET role = 'admin' WHERE auth_user_id = p $f$;
  GRANT EXECUTE ON FUNCTION public._t_promote(uuid) TO authenticated;
  r := public._t_as(ow, $q$SELECT public._t_promote('00000000-0000-0000-0000-00000000a003')$q$);
  PERFORM pg_temp.ok(r = 'rows:1' AND (SELECT role FROM agent_users WHERE auth_user_id = ag) = 'admin', 'a SECURITY DEFINER team function can still change a role (the real flows keep working)');
  UPDATE agent_users SET role = 'agent' WHERE auth_user_id = ag;
  DROP FUNCTION public._t_promote(uuid);

  -- defence in depth: even if somebody grants the column again by mistake, the trigger still refuses
  GRANT UPDATE (role, is_active) ON public.agent_users TO authenticated;
  r := public._t_as(ag, $q$UPDATE agent_users SET role = 'owner' WHERE auth_user_id = '00000000-0000-0000-0000-00000000a003'$q$);
  PERFORM pg_temp.ok(r = 'err:42501' AND (SELECT role FROM agent_users WHERE auth_user_id = ag) = 'agent', 'a future wide GRANT does not reopen it: the trigger refuses the change');
  REVOKE UPDATE (role, is_active) ON public.agent_users FROM authenticated;

  r := public._t_as(NULL, $q$SELECT 1 FROM agent_users$q$);
  PERFORM pg_temp.ok(r = 'rows:0', 'a signed-out session sees no team rows');
  SET LOCAL ROLE anon;
  BEGIN PERFORM 1 FROM agent_users; r := 'rows'; EXCEPTION WHEN insufficient_privilege THEN r := 'err'; END;
  RESET ROLE;
  PERFORM pg_temp.ok(r = 'err', 'anon has no access to agent_users at all');
  PERFORM pg_temp.ok(has_table_privilege('authenticated', 'public.agent_users', 'SELECT') AND NOT has_table_privilege('authenticated', 'public.agent_users', 'INSERT')
    AND NOT has_table_privilege('authenticated', 'public.agent_users', 'DELETE') AND NOT has_table_privilege('authenticated', 'public.agent_users', 'TRUNCATE')
    AND NOT has_any_column_privilege('authenticated', 'public.agent_users', 'INSERT'), 'grants: authenticated has SELECT and column UPDATE only');
END $$;

-- ── C. matching and cleaning ────────────────────────────────────────────────────────────────────────
DO $$
DECLARE x text;
BEGIN
  FOREACH x IN ARRAY ARRAY['0501234567', '+972 (0)50-123-4567', '972-050-1234567', '+972-50-123-4567', '00972501234567', '501234567', '972501234567'] LOOP
    PERFORM pg_temp.ok(public._intake_phone_norm(x) = '972501234567', format('phone "%s" normalizes to 972501234567', x));
  END LOOP;
  PERFORM pg_temp.ok(public._intake_phone_norm('03-1234567') = '97231234567' AND public._intake_phone_norm('+972 (0)3-123-4567') = '97231234567', 'a landline matches in every form');
  PERFORM pg_temp.ok(public._intake_phone_norm('0012345678') !~ '^[0-9]{9,15}$' AND public._intake_phone_norm('0000000000') !~ '^[0-9]{9,15}$', 'numbers that are not phones stay invalid (bad_phone)');
  PERFORM pg_temp.ok(public._intake_line(E'\u200B\u200F\uFEFF', 80) = '' AND public._intake_line(E' דנה\u200B ', 80) = 'דנה', 'zero-width characters do not make a line non-empty');
END $$;

-- ── B. follow-up engine ─────────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000';
  ag uuid := (SELECT id FROM agent_users WHERE email = 'owner@plto.test');
  src jsonb; k text; env jsonb; r jsonb; a uuid; b uuid; c uuid; d uuid; n int;
  st_quote uuid := (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t AND role = 'quote_sent');
  st_won uuid := (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t AND role = 'won');
  st_new uuid := (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t AND role = 'new');
  st_stalled uuid := (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t AND role = 'stalled');
  st_needs uuid := (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t AND role = 'needs_info');
  v_decision jsonb := '{"action":"handoff","reason":"online_store","triggers":["online_store"],"stageTo":"needs_info","priority":"high"}';
BEGIN
  src := create_lead_source(t, 'website', 'האתר', ag, false); k := src->>'key';
  INSERT INTO lead_automation_settings (tenant_id, enabled, follow_up_after_days, stall_after_days) VALUES (t, true, 3, 10);
  -- four leads through the real intake
  r := intake_lead(k, jsonb_build_object('schema','plto.lead.v1','external_ref','ref_phone_0001','contact',jsonb_build_object('name','דנה','phone','0501234567'),'origin',jsonb_build_object('kind','website'),'brief',jsonb_build_object('text','שלום')));
  a := (SELECT id FROM leads WHERE phone = '0501234567');
  PERFORM pg_temp.ok(r->>'outcome' = 'created', 'intake: a new lead');
  r := intake_lead(k, jsonb_build_object('schema','plto.lead.v1','external_ref','ref_phone_0002','contact',jsonb_build_object('name','דנה','phone','+972 (0)50-123-4567'),'origin',jsonb_build_object('kind','website'),'brief',jsonb_build_object('text','שוב')));
  PERFORM pg_temp.ok(r->>'outcome' = 'merged' AND (SELECT count(*) FROM leads WHERE tenant_id = t) = 1, 'intake: "+972 (0)50-123-4567" merges into the existing lead instead of opening a second card');
  r := intake_lead(k, jsonb_build_object('schema','plto.lead.v1','external_ref','ref_name_0003','contact',jsonb_build_object('name',E'\u200B','phone','0529999999'),'origin',jsonb_build_object('kind','website'),'brief',jsonb_build_object('text','x')));
  PERFORM pg_temp.ok(r->>'error' = 'bad_name', 'intake: a name made of zero-width characters is refused');
  FOR n IN 1..3 LOOP
    r := intake_lead(k, jsonb_build_object('schema','plto.lead.v1','external_ref','ref_lead_00' || n,'contact',jsonb_build_object('name','ליד ' || n,'phone','05200000' || n || n),'origin',jsonb_build_object('kind','website'),'brief',jsonb_build_object('text','בדיקה ' || n)));
  END LOOP;
  b := (SELECT id FROM leads WHERE phone = '0520000011'); c := (SELECT id FROM leads WHERE phone = '0520000022'); d := (SELECT id FROM leads WHERE phone = '0520000033');

  -- B.1 a lead that is won or lost is never touched
  UPDATE leads SET pipeline_stage_id = st_won WHERE id = b;
  r := apply_followup_decision(b, v_decision);
  PERFORM pg_temp.ok(r->>'reason' = 'lead_closed' AND (SELECT pipeline_stage_id FROM leads WHERE id = b) = st_won AND NOT EXISTS (SELECT 1 FROM tasks WHERE lead_id = b AND notes = '[auto:handoff]'), 'a won lead is not moved back to "needs info" and gets no task');
  UPDATE leads SET status = 'closed_lost' WHERE id = c;
  r := apply_followup_decision(c, '{"action":"mark_stalled","reason":"no_response_after_follow_up","stageTo":"stalled"}');
  PERFORM pg_temp.ok(r->>'reason' = 'lead_closed' AND (SELECT status FROM leads WHERE id = c) = 'closed_lost' AND (SELECT pipeline_stage_id FROM leads WHERE id = c) = st_new, 'a lost lead is not marked "stalled" and its card does not change');
  -- a lead the owner sent a quote for stays there
  UPDATE leads SET pipeline_stage_id = st_quote WHERE id = d;
  UPDATE lead_automation_state SET flags = ARRAY['online_store'] WHERE lead_id = d;
  r := apply_followup_decision(d, v_decision);
  PERFORM pg_temp.ok((r->>'applied')::boolean AND (SELECT pipeline_stage_id FROM leads WHERE id = d) = st_quote AND EXISTS (SELECT 1 FROM tasks WHERE lead_id = d AND notes = '[auto:handoff]'), 'a handoff on a lead with a quote creates the task but leaves the lead at "quote sent"');
  r := apply_followup_decision(d, '{"action":"mark_stalled","reason":"x","stageTo":"stalled"}');
  PERFORM pg_temp.ok(r->>'reason' = 'owner_stage' AND (SELECT pipeline_stage_id FROM leads WHERE id = d) = st_quote, 'a lead with a quote is never marked "stalled" by the rules');

  -- B.2 handled triggers are cleared; no second handoff, no second task, no second note
  UPDATE tasks SET done = true WHERE lead_id = d AND notes = '[auto:handoff]';
  PERFORM pg_temp.ok(NOT (SELECT 'online_store' = ANY (flags) FROM lead_automation_state WHERE lead_id = d), 'the handled trigger is cleared from the lead');
  PERFORM pg_temp.ok((lead_followup_snapshot(d)->'flags') = '[]'::jsonb, 'so the snapshot no longer asks for a handoff after the owner finished the task');
  UPDATE lead_automation_state SET flags = ARRAY['online_store'] WHERE lead_id = a;
  r := apply_followup_decision(a, v_decision);
  PERFORM pg_temp.ok((r->>'applied')::boolean AND (SELECT pipeline_stage_id FROM leads WHERE id = a) = st_needs, 'a normal handoff still works (task, and "needs info")');
  n := (SELECT count(*) FROM activities WHERE lead_id = a AND metadata->>'actor' = 'automation');
  UPDATE lead_automation_state SET flags = ARRAY['online_store'] WHERE lead_id = a;
  r := apply_followup_decision(a, v_decision);
  PERFORM pg_temp.ok(r->>'reason' = 'task_already_open' AND (SELECT count(*) FROM tasks WHERE lead_id = a AND notes = '[auto:handoff]') = 1 AND (SELECT count(*) FROM activities WHERE lead_id = a AND metadata->>'actor' = 'automation') = n
    AND (SELECT flags FROM lead_automation_state WHERE lead_id = a) = '{}', 'the same handoff twice: one task, no new note, and the trigger is cleared');
  UPDATE leads SET pipeline_stage_id = st_stalled WHERE id = a;
  r := apply_followup_decision(a, '{"action":"mark_stalled","reason":"x","stageTo":"stalled"}');
  PERFORM pg_temp.ok(r->>'reason' = 'already_in_stage', 'marking a stalled lead stalled again does nothing');
  UPDATE leads SET pipeline_stage_id = st_needs WHERE id = a;
  r := apply_followup_decision(a, '{"action":"task_for_owner","reason":"review_new_lead"}');
  r := apply_followup_decision(a, '{"action":"task_for_owner","reason":"review_new_lead"}');
  PERFORM pg_temp.ok(r->>'reason' = 'task_already_open', 'the same task twice: still one open task');
  PERFORM pg_temp.ok((apply_followup_decision(a, '{"action":"handoff","reason":"x","stageTo":"quote_sent"}'))->>'reason' = 'owner_only_stage', 'the rules still never move a lead to "quote sent" or "won"');

  -- B.3 an update the professional wrote on the tracker page counts as outbound
  INSERT INTO lead_tracker_updates (tenant_id, lead_id, title, sender, created_at) VALUES (t, a, 'הלקוח כתב', 'client', now() - interval '2 hours');
  UPDATE lead_automation_state SET last_inbound_at = now() - interval '2 hours' WHERE lead_id = a;
  PERFORM pg_temp.ok((lead_followup_snapshot(a)->>'lastOutboundAt') IS NULL OR (lead_followup_snapshot(a)->>'lastOutboundAt')::timestamptz < (lead_followup_snapshot(a)->>'lastInboundAt')::timestamptz, 'before the reply: the customer message is newer than our last message');
  INSERT INTO lead_tracker_updates (tenant_id, lead_id, title, sender, created_at) VALUES (t, a, 'ענינו', 'professional', now() - interval '1 hour');
  PERFORM pg_temp.ok((lead_followup_snapshot(a)->>'lastOutboundAt')::timestamptz > (lead_followup_snapshot(a)->>'lastInboundAt')::timestamptz, 'after the owner replied on the page: our message is the newer one, so "customer replied" does not repeat');

  -- B.4 no lead is starved by the limit
  UPDATE leads SET pipeline_stage_id = st_new, status = 'new' WHERE id IN (a, b, c);
  UPDATE lead_automation_state SET last_evaluated_at = NULL;
  UPDATE lead_automation_state SET created_at = now() - interval '3 days' WHERE lead_id = a;
  UPDATE lead_automation_state SET created_at = now() - interval '2 days' WHERE lead_id = b;
  UPDATE lead_automation_state SET created_at = now() - interval '1 day' WHERE lead_id = c;
  UPDATE leads SET pipeline_stage_id = st_new, status = 'new' WHERE id = c;
  PERFORM pg_temp.ok((SELECT lead_id FROM list_followup_candidates(1)) = a, 'candidates: the oldest-evaluated lead comes first');
  PERFORM mark_followup_evaluated(a);
  PERFORM pg_temp.ok((SELECT lead_id FROM list_followup_candidates(1)) <> a, 'after it was evaluated the next lead gets its turn (no starvation)');
  PERFORM mark_followup_evaluated((SELECT lead_id FROM list_followup_candidates(1)));
  PERFORM pg_temp.ok((SELECT count(DISTINCT lead_id) FROM (SELECT lead_id FROM list_followup_candidates(1) UNION ALL SELECT lead_id FROM list_followup_candidates(3)) q) >= 2, 'candidates: successive calls cover different leads');

  -- everything new is for the service only
  PERFORM pg_temp.ok(NOT has_function_privilege('authenticated', 'public.mark_followup_evaluated(uuid)', 'EXECUTE') AND NOT has_function_privilege('anon', 'public.apply_followup_decision(uuid,jsonb)', 'EXECUTE')
    AND has_function_privilege('service_role', 'public.apply_followup_decision(uuid,jsonb)', 'EXECUTE') AND NOT has_function_privilege('authenticated', 'public._agent_users_client_guard()', 'EXECUTE'), 'grants: the follow-up functions and the guard are not callable by clients');
END $$;
SELECT 'ALL_139_TESTS_PASSED';
