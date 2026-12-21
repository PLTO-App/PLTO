-- PLTO — Migration 139: agent_users permissions, follow-up engine fixes, phone matching
-- Prepared 21.12.2026 after the comprehensive audit. NOT APPLIED: needs a separate approval from David.
--
-- A. agent_users (security finding, verified read-only against the live catalog on 21.12.2026):
--    the only policy was FOR ALL by tenant, and `authenticated` could UPDATE every column. Any member of a tenant could
--    PATCH their own row with role = 'owner', switch other members off (is_active), or insert rows past the seat limit.
--    Now: SELECT for the tenant; UPDATE only on the user's own row and only the profile columns (name, phone, avatar_url);
--    no INSERT/DELETE from the client at all. Everything else goes through the existing SECURITY DEFINER functions
--    (signup, invitations, seats), which run as the table owner and are not affected. A trigger repeats the rule
--    for any direct client call, so a future wide GRANT or policy cannot silently reopen it.
--    The tenant_access_active() check added by migration 012 is kept in both policies.
-- B. Follow-up engine (disabled by default, no runner yet; must be fixed before it is ever enabled):
--    1. apply_followup_decision never touches a lead that is won or lost, never moves a lead out of "quote_sent",
--       and writes nothing when nothing changed.
--    2. A handoff clears the triggers it handled, so the same handoff is not created again when the task is done.
--    3. lead_followup_snapshot counts professional tracker updates as outbound.
--    4. list_followup_candidates orders by last evaluation, so leads beyond the limit are no longer starved.
-- C. Phone matching: "+972 (0)50-123-4567", "972-050-1234567" and "501234567" now match 0501234567;
--    zero-width characters no longer make a name or a line "non-empty".
-- Safe to run twice.

-- ── A. agent_users ────────────────────────────────────────────────────────────────────────────────────────

REVOKE ALL ON TABLE public.agent_users FROM anon, authenticated;
GRANT SELECT ON TABLE public.agent_users TO authenticated;
GRANT UPDATE (name, phone, avatar_url) ON TABLE public.agent_users TO authenticated;

DROP POLICY IF EXISTS "agents in same tenant" ON public.agent_users;
DROP POLICY IF EXISTS agent_users_select ON public.agent_users;
DROP POLICY IF EXISTS agent_users_update_self ON public.agent_users;
CREATE POLICY agent_users_select ON public.agent_users FOR SELECT TO authenticated
  USING (tenant_id = get_my_tenant_id() AND tenant_access_active());
CREATE POLICY agent_users_update_self ON public.agent_users FOR UPDATE TO authenticated
  USING (tenant_id = get_my_tenant_id() AND tenant_access_active() AND auth_user_id = auth.uid())
  WITH CHECK (tenant_id = get_my_tenant_id() AND tenant_access_active() AND auth_user_id = auth.uid());

CREATE OR REPLACE FUNCTION public._agent_users_client_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $fn$
BEGIN
  -- current_user is the role that runs the statement: 'authenticated' for a direct client call, the function owner inside
  -- the SECURITY DEFINER functions (signup, invitations), and service_role for Edge functions.
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP IN ('INSERT', 'DELETE') THEN
      RAISE EXCEPTION 'agent_users is changed only through the team functions' USING ERRCODE = '42501';
    END IF;
    IF (to_jsonb(NEW) - 'name' - 'phone' - 'avatar_url' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'name' - 'phone' - 'avatar_url' - 'updated_at') THEN
      RAISE EXCEPTION 'role, status, email and tenant of a team member cannot be changed from the client' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public._agent_users_client_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS agent_users_client_guard ON public.agent_users;
CREATE TRIGGER agent_users_client_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.agent_users
  FOR EACH ROW EXECUTE FUNCTION public._agent_users_client_guard();

-- ── C. Matching and cleaning (functions only: no index depends on them) ───────────────────────────────────

CREATE OR REPLACE FUNCTION public._intake_phone_norm(p text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT CASE WHEN d ~ '^9720[0-9]{8,9}$' THEN '972' || substr(d, 5)     -- +972 (0)50...: the trunk zero typed after the country code
              WHEN d ~ '^972[0-9]{8,9}$'  THEN d
              WHEN d ~ '^0[0-9]{8,9}$'    THEN '972' || substr(d, 2)
              WHEN d ~ '^5[0-9]{8}$'      THEN '972' || d                 -- an Israeli mobile written without the leading zero
              ELSE d END
  FROM (SELECT regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^00', '') AS d) s
$fn$;

CREATE OR REPLACE FUNCTION public._intake_line(p text, n integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT left(btrim(regexp_replace(regexp_replace(coalesce(p, ''),
    '[\x01-\x1F\x7F-\x9F\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069\uFEFF]', ' ', 'g'), ' {2,}', ' ', 'g')), n)
$fn$;

-- ── B. Follow-up engine ───────────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.lead_automation_state ADD COLUMN IF NOT EXISTS last_evaluated_at timestamptz;

-- B.3 (snapshot): professional tracker updates count as outbound
CREATE OR REPLACE FUNCTION public.lead_followup_snapshot(p_lead uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  l          leads%ROWTYPE;
  s          lead_automation_state%ROWTYPE;
  v_role     text;
  v_since    timestamptz;
  v_out      timestamptz;
  v_in       timestamptz;
BEGIN
  SELECT * INTO l FROM leads WHERE id = p_lead;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO s FROM lead_automation_state WHERE lead_id = p_lead;
  v_role := public._intake_role_of_stage(l.tenant_id, l.pipeline_stage_id);

  SELECT coalesce(max(created_at), l.created_at) INTO v_since FROM activities
  WHERE lead_id = p_lead AND type = 'stage_change' AND metadata->>'new_stage' = l.pipeline_stage_id::text;

  -- יוצא: כל קשר שהצוות תיעד (שיחה, וואטסאפ, מייל) שאינו מסומן כנכנס, או תאריך "קשר אחרון" שבליד
  SELECT greatest(max(created_at), l.last_contact) INTO v_out FROM activities
  WHERE lead_id = p_lead AND type IN ('call','whatsapp','email') AND coalesce(metadata->>'direction', 'out') <> 'in';
  v_out := coalesce(v_out, l.last_contact);
  -- 139: an update the professional wrote on the tracker page is also a message to the customer. Without it a customer
  -- reply would stay "newer than our last message" forever, and the same task would be created again and again.
  v_out := greatest(v_out, (SELECT max(created_at) FROM lead_tracker_updates WHERE lead_id = p_lead AND sender = 'professional'));

  -- נכנס: פנייה חוזרת שנקלטה, או הודעה של הלקוח מדף המעקב האישי (lead_tracker_updates.sender, מיגרציה 116)
  v_in := greatest(s.last_inbound_at, (SELECT max(created_at) FROM lead_tracker_updates WHERE lead_id = p_lead AND sender = 'client'));

  RETURN jsonb_build_object(
    'stage', v_role,
    'stageSinceAt', v_since,
    'lastOutboundAt', v_out,
    'lastInboundAt', v_in,
    'ackSent', s.ack_sent_at IS NOT NULL,
    'missing', to_jsonb(coalesce(s.missing, '{}')),
    'missingRequested', s.missing_requested_at IS NOT NULL,
    'followUpsInStage', (SELECT count(*) FROM activities WHERE lead_id = p_lead AND metadata->>'automation_kind' = 'follow_up' AND created_at >= v_since),
    'humanOwned', coalesce(s.human_owned, false),
    'ownerTaskOpen', EXISTS (SELECT 1 FROM tasks WHERE lead_id = p_lead AND done = false AND notes LIKE '[auto:%'),
    'handoffOpen', EXISTS (SELECT 1 FROM tasks WHERE lead_id = p_lead AND done = false AND notes = '[auto:handoff]'),
    'optedOut', s.opted_out_at IS NOT NULL,
    'flags', to_jsonb(coalesce(s.flags, '{}')),
    'contact', jsonb_build_object('email', nullif(l.email, ''), 'phone', nullif(l.phone, '')),
    'consent', jsonb_build_object('whatsapp', coalesce(s.consent_whatsapp, false)));
END;
$fn$;

-- B.4: candidates by last evaluation, oldest first (never evaluated = by creation time). The runner marks each one it looked at.
CREATE OR REPLACE FUNCTION public.list_followup_candidates(p_limit integer DEFAULT 200)
RETURNS TABLE (lead_id uuid, tenant_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT s.lead_id, s.tenant_id FROM lead_automation_state s
  JOIN lead_automation_settings cfg ON cfg.tenant_id = s.tenant_id AND cfg.enabled
  JOIN leads l ON l.id = s.lead_id
  WHERE l.status <> 'closed_lost'
    AND coalesce(public._intake_role_of_stage(l.tenant_id, l.pipeline_stage_id), 'unmapped') NOT IN ('won','stalled')
  ORDER BY coalesce(s.last_evaluated_at, s.created_at) ASC
  LIMIT greatest(1, least(coalesce(p_limit, 200), 1000))
$fn$;

CREATE OR REPLACE FUNCTION public.mark_followup_evaluated(p_lead uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  UPDATE lead_automation_state SET last_evaluated_at = now() WHERE lead_id = p_lead
$fn$;

-- B.1, B.2: the guards. Same contract as 137: { applied, ... }, internal changes only, never to "quote_sent" or "won".
CREATE OR REPLACE FUNCTION public.apply_followup_decision(p_lead uuid, p_decision jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  l          leads%ROWTYPE;
  v_action   text := p_decision->>'action';
  v_reason   text := coalesce(p_decision->>'reason', '');
  v_to       text := p_decision->>'stageTo';
  v_role     text;
  v_marker   text;
  v_stage    uuid;
  v_agent    uuid;
  v_prio     text;
  v_task     boolean := false;
  v_moved    boolean := false;
  v_handled  text[];
BEGIN
  IF v_action IS NULL OR p_decision IS NULL THEN RETURN jsonb_build_object('applied', false, 'reason', 'bad_decision'); END IF;
  IF v_action IN ('none','hold','defer') THEN RETURN jsonb_build_object('applied', false, 'action', v_action); END IF;
  IF v_action IN ('ack','request_missing','follow_up') THEN
    RETURN jsonb_build_object('applied', false, 'action', v_action, 'reason', 'channel_not_implemented');
  END IF;
  IF v_action NOT IN ('task_for_owner','handoff','mark_stalled') THEN RETURN jsonb_build_object('applied', false, 'reason', 'unknown_action'); END IF;
  IF v_to IS NOT NULL AND v_to IN ('quote_sent','won') THEN RETURN jsonb_build_object('applied', false, 'reason', 'owner_only_stage'); END IF;
  IF v_action = 'mark_stalled' THEN v_to := 'stalled'; END IF;

  SELECT * INTO l FROM leads WHERE id = p_lead FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('applied', false, 'reason', 'lead_not_found'); END IF;
  v_agent := l.agent_id;
  UPDATE lead_automation_state SET last_evaluated_at = now() WHERE lead_id = p_lead;

  -- The decision was made on an earlier snapshot: check the lead as it is NOW.
  v_role := public._intake_role_of_stage(l.tenant_id, l.pipeline_stage_id);
  IF l.status = 'closed_lost' OR v_role = 'won' THEN RETURN jsonb_build_object('applied', false, 'reason', 'lead_closed'); END IF;
  IF v_to IS NOT NULL AND v_role = 'quote_sent' THEN
    IF v_action = 'mark_stalled' THEN RETURN jsonb_build_object('applied', false, 'reason', 'owner_stage'); END IF;
    v_to := NULL;                                  -- a task is fine, but only the owner moves a lead out of "quote_sent"
  END IF;
  IF v_action = 'mark_stalled' AND v_role = 'stalled' THEN RETURN jsonb_build_object('applied', false, 'reason', 'already_in_stage'); END IF;

  IF v_to IS NOT NULL THEN
    v_stage := public._intake_stage_for_role(l.tenant_id, v_to);
    IF v_stage IS NULL THEN RETURN jsonb_build_object('applied', false, 'reason', 'stage_not_configured'); END IF;
  END IF;

  IF v_action IN ('task_for_owner','handoff') THEN
    v_marker := CASE WHEN v_action = 'handoff' THEN '[auto:handoff]' ELSE '[auto:' || v_reason || ']' END;
    IF v_action = 'handoff' THEN
      -- the triggers this handoff stands for are handled once the task exists (or already exists): clear them
      v_handled := ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_decision->'triggers') = 'array' THEN p_decision->'triggers' ELSE '[]'::jsonb END));
      IF v_reason <> '' THEN v_handled := v_handled || v_reason; END IF;
    END IF;
    IF EXISTS (SELECT 1 FROM tasks WHERE lead_id = p_lead AND done = false AND notes = v_marker) THEN
      IF v_action = 'handoff' THEN
        UPDATE lead_automation_state SET flags = ARRAY(SELECT f FROM unnest(flags) f WHERE f <> ALL (v_handled)) WHERE lead_id = p_lead;
      END IF;
      RETURN jsonb_build_object('applied', false, 'reason', 'task_already_open');
    END IF;
    v_prio := CASE WHEN p_decision->>'priority' IN ('low','medium','high','urgent') THEN p_decision->>'priority'
                   WHEN v_action = 'handoff' THEN 'high' ELSE 'medium' END;
    INSERT INTO tasks (tenant_id, agent_id, lead_id, title, type, priority, due_date, notes)
    VALUES (l.tenant_id, v_agent, p_lead,
            CASE WHEN v_action = 'handoff' THEN public._intake_task_title('handoff') ELSE public._intake_task_title(v_reason) END || ': ' || l.name,
            'call', v_prio, now(), v_marker);
    v_task := true;
    IF v_action = 'handoff' THEN
      UPDATE lead_automation_state SET flags = ARRAY(SELECT f FROM unnest(flags) f WHERE f <> ALL (v_handled)) WHERE lead_id = p_lead;
    END IF;
  END IF;

  IF v_stage IS NOT NULL AND l.pipeline_stage_id IS DISTINCT FROM v_stage THEN
    UPDATE leads SET pipeline_stage_id = v_stage WHERE id = p_lead;   -- the existing trigger records stage_change
    v_moved := true;
  END IF;

  IF NOT v_task AND NOT v_moved THEN RETURN jsonb_build_object('applied', false, 'reason', 'no_change'); END IF;

  INSERT INTO activities (tenant_id, agent_id, lead_id, type, content, metadata)
  VALUES (l.tenant_id, v_agent, p_lead, 'note',
          CASE v_action WHEN 'mark_stalled' THEN 'אוטומציה: הפנייה סומנה "לא התקדמה" (אפשר להחזיר)'
                        WHEN 'handoff'      THEN 'אוטומציה: הפנייה הועברה אליך (' || v_reason || ')'
                        ELSE 'אוטומציה: נוצרה משימה (' || v_reason || ')' END,
          jsonb_build_object('actor', 'automation', 'decision', p_decision));
  RETURN jsonb_build_object('applied', true, 'action', v_action, 'reason', v_reason, 'stage_to', v_to);
END;
$fn$;

-- ── grants: everything new is service_role only (same rule as 137) ───────────────────────────────────────
DO $grants$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    '_intake_phone_norm(text)', '_intake_line(text,integer)', 'lead_followup_snapshot(uuid)',
    'list_followup_candidates(integer)', 'mark_followup_evaluated(uuid)', 'apply_followup_decision(uuid,jsonb)'
  ] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END
$grants$;
