-- Rollback of migration 139. Restores the 137 function bodies and the pre-139 agent_users rules.
-- WARNING: this brings back the permission hole on agent_users (any member can change role and status).
-- Use only if 139 breaks a flow that cannot be fixed forward. The column lead_automation_state.last_evaluated_at stays (harmless).

DROP TRIGGER IF EXISTS agent_users_client_guard ON public.agent_users;
DROP FUNCTION IF EXISTS public._agent_users_client_guard();
DROP POLICY IF EXISTS agent_users_select ON public.agent_users;
DROP POLICY IF EXISTS agent_users_update_self ON public.agent_users;
DROP POLICY IF EXISTS "agents in same tenant" ON public.agent_users;
CREATE POLICY "agents in same tenant" ON public.agent_users FOR ALL
  USING (tenant_id = get_my_tenant_id() AND tenant_access_active())
  WITH CHECK (tenant_id = get_my_tenant_id() AND tenant_access_active());
GRANT ALL ON TABLE public.agent_users TO authenticated;

DROP FUNCTION IF EXISTS public.mark_followup_evaluated(uuid);

CREATE OR REPLACE FUNCTION public._intake_phone_norm(p text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT CASE WHEN d ~ '^972[0-9]{8,9}$' THEN d
              WHEN d ~ '^0[0-9]{8,9}$'   THEN '972' || substr(d, 2)
              ELSE d END
  FROM (SELECT regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^00', '') AS d) s
$fn$;

CREATE OR REPLACE FUNCTION public._intake_line(p text, n integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT left(btrim(regexp_replace(regexp_replace(coalesce(p, ''),
    '[\x01-\x1F\x7F-\x9F\u2028\u2029\u202A-\u202E\u2066-\u2069]', ' ', 'g'), ' {2,}', ' ', 'g')), n)
$fn$;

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

CREATE OR REPLACE FUNCTION public.list_followup_candidates(p_limit integer DEFAULT 200)
RETURNS TABLE (lead_id uuid, tenant_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT s.lead_id, s.tenant_id FROM lead_automation_state s
  JOIN lead_automation_settings cfg ON cfg.tenant_id = s.tenant_id AND cfg.enabled
  JOIN leads l ON l.id = s.lead_id
  WHERE l.status <> 'closed_lost'
    AND coalesce(public._intake_role_of_stage(l.tenant_id, l.pipeline_stage_id), 'unmapped') NOT IN ('won','stalled')
  ORDER BY s.updated_at ASC
  LIMIT greatest(1, least(coalesce(p_limit, 200), 1000))
$fn$;

CREATE OR REPLACE FUNCTION public.apply_followup_decision(p_lead uuid, p_decision jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  l          leads%ROWTYPE;
  v_action   text := p_decision->>'action';
  v_reason   text := coalesce(p_decision->>'reason', '');
  v_to       text := p_decision->>'stageTo';
  v_marker   text;
  v_stage    uuid;
  v_agent    uuid;
  v_prio     text;
BEGIN
  IF v_action IS NULL OR p_decision IS NULL THEN RETURN jsonb_build_object('applied', false, 'reason', 'bad_decision'); END IF;
  IF v_action IN ('none','hold','defer') THEN RETURN jsonb_build_object('applied', false, 'action', v_action); END IF;
  IF v_action IN ('ack','request_missing','follow_up') THEN
    RETURN jsonb_build_object('applied', false, 'action', v_action, 'reason', 'channel_not_implemented');
  END IF;
  IF v_action NOT IN ('task_for_owner','handoff','mark_stalled') THEN RETURN jsonb_build_object('applied', false, 'reason', 'unknown_action'); END IF;
  IF v_to IS NOT NULL AND v_to IN ('quote_sent','won') THEN RETURN jsonb_build_object('applied', false, 'reason', 'owner_only_stage'); END IF;
  IF v_action = 'mark_stalled' THEN v_to := 'stalled'; END IF;

  SELECT * INTO l FROM leads WHERE id = p_lead;
  IF NOT FOUND THEN RETURN jsonb_build_object('applied', false, 'reason', 'lead_not_found'); END IF;
  v_agent := l.agent_id;

  IF v_to IS NOT NULL THEN
    v_stage := public._intake_stage_for_role(l.tenant_id, v_to);
    IF v_stage IS NULL THEN RETURN jsonb_build_object('applied', false, 'reason', 'stage_not_configured'); END IF;
  END IF;

  IF v_action IN ('task_for_owner','handoff') THEN
    v_marker := CASE WHEN v_action = 'handoff' THEN '[auto:handoff]' ELSE '[auto:' || v_reason || ']' END;
    IF EXISTS (SELECT 1 FROM tasks WHERE lead_id = p_lead AND done = false AND notes = v_marker) THEN
      RETURN jsonb_build_object('applied', false, 'reason', 'task_already_open');
    END IF;
    v_prio := CASE WHEN p_decision->>'priority' IN ('low','medium','high','urgent') THEN p_decision->>'priority'
                   WHEN v_action = 'handoff' THEN 'high' ELSE 'medium' END;
    INSERT INTO tasks (tenant_id, agent_id, lead_id, title, type, priority, due_date, notes)
    VALUES (l.tenant_id, v_agent, p_lead,
            CASE WHEN v_action = 'handoff' THEN public._intake_task_title('handoff') ELSE public._intake_task_title(v_reason) END || ': ' || l.name,
            'call', v_prio, now(), v_marker);
  END IF;

  IF v_stage IS NOT NULL AND l.pipeline_stage_id IS DISTINCT FROM v_stage THEN
    UPDATE leads SET pipeline_stage_id = v_stage WHERE id = p_lead;   -- הטריגר הקיים רושם stage_change
  END IF;

  INSERT INTO activities (tenant_id, agent_id, lead_id, type, content, metadata)
  VALUES (l.tenant_id, v_agent, p_lead, 'note',
          CASE v_action WHEN 'mark_stalled' THEN 'אוטומציה: הפנייה סומנה "לא התקדמה" (אפשר להחזיר)'
                        WHEN 'handoff'      THEN 'אוטומציה: הפנייה הועברה אליך (' || v_reason || ')'
                        ELSE 'אוטומציה: נוצרה משימה (' || v_reason || ')' END,
          jsonb_build_object('actor', 'automation', 'decision', p_decision));
  RETURN jsonb_build_object('applied', true, 'action', v_action, 'reason', v_reason, 'stage_to', v_to);
END;
$fn$;
