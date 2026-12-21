-- 137: קליטת לידים מבחוץ (מפתחות מקור, קליטה אידמפוטנטית, כללי כפילות) ותשתית מעקב אוטומטי פנימי.
--
-- מה זה: מאפשר לאתר plto.app (ובהמשך מקורות אחרים) לשלוח פנייה לעסק שלו ב-PLTO Sales, בלי להכניס ידנית.
-- הפונקציה intake_lead(מפתח, מעטפת plto.lead.v1) מזהה את העסק לפי מפתח המקור בלבד, יוצרת ליד חדש או מצרפת
-- פנייה חוזרת לליד פתוח, ומסמנת בקשה כפולה. ההחלטה בין "בקשה כפולה", "המשך פנייה פתוחה" ו"פרויקט חדש של לקוח
-- קיים" מתועדת בגוף הפונקציה ובבדיקות; היסטוריה של עסקה שנסגרה לא נדרסת, ונוצר ליד חדש עם הפניה לקודם.
-- apply_followup_decision מיישמת רק פעולות פנימיות (משימה, העברה לאדם, העברת שלב, סימון "פנייה שלא התקדמה").
-- שליחה ללקוח לא ממומשת כאן (channel_not_implemented), ומעקב אוטומטי מושבת כברירת מחדל לכל עסק.
--
-- מה לא משתנה: אין עמודות חדשות ב-leads, אין שינוי ב-CHECK של activities או tasks, אין מדיניות RLS חדשה.
-- כל הטבלאות החדשות: RLS פעיל, בלי מדיניות, בלי הרשאות ל-anon ול-authenticated (כמו 132). כל הפונקציות:
-- SECURITY DEFINER, search_path קבוע, EXECUTE רק ל-service_role (פונקציית Edge lead-intake עם מפתח שירות).
-- אין שום tenant_id שמגיע מבחוץ. ביומן הקליטה אין שם, טלפון, מייל או טקסט פנייה.
--
-- תלויות (נבדקו מול המסד החי ב-20.12.2026, Postgres 17.6, קריאה בלבד): טבלאות tenants, agent_users, pipeline_stages,
-- leads, activities, tasks; lead_tracker_updates.sender (116); הפונקציות _notify_owner_email ו-_html_escape; הרחבת pgcrypto.
-- שמות האובייקטים האלה לא קיימים היום במסד, ולכן אין התנגשות. המסד החי אינו העתק של קובצי המיגרציה
-- (למשל idx_tasks_overdue חסר בו), ולכן לפני הרצה בודקים מחדש לפי CLAUDE.md, סעיף סטיית סכמה.
--
-- הרצה: לא בוצעה באף מסד חי. נבדקה על Postgres 16 מקומי וזמני (scripts/test-db-lead-intake.sh). נדרשת בדיקה נוספת על Postgres 17
-- לפני הרצה בחי. אחרי ההרצה: supabase/ops/137_intake_stage_roles_plto.sql (תפקידי השלבים של עסק PLTO) ויצירת מפתח מקור
-- באמצעות create_lead_source (המפתח מוצג פעם אחת ואינו נשמר בקובץ). לא להפעיל את הקליטה לפני אישור דוד.
--
-- ביטול: supabase/rollbacks/137_lead_intake.rollback.sql. הוא מוחק גם את הנתונים שנשמרו בטבלאות החדשות.
-- הלידים, הפעילויות והמשימות שנוצרו נשארים, כי הם בטבלאות הקיימות.
--
-- לשים לב בהמשך: האפליקציה טוענת רק את 50 הפעילויות האחרונות של העסק (loadAll). פעילויות שהקליטה יוצרת מופיעות שם,
-- אבל כדי להציג היסטוריה מלאה בכרטיס ליד נדרש שינוי נפרד באפליקציה. ההתראה במייל (_intake_notify) עוברת דרך
-- _notify_owner_email, שנמענה קבוע לבעל הפלטפורמה, ולכן notify_owner כבוי כברירת מחדל.

-- ── 1. מקורות ומפתחות ───────────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.lead_sources (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  kind             text NOT NULL CHECK (kind IN ('website','form','landing','meta','google_ads','api')),
  name             text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  status           text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','revoked')),
  default_agent_id uuid REFERENCES public.agent_users(id) ON DELETE SET NULL,
  notify_owner     boolean NOT NULL DEFAULT false,   -- התראת מייל מהמסד (ר' _intake_notify)
  create_task      boolean NOT NULL DEFAULT true,    -- משימה "לבדוק פנייה חדשה" בכל קליטה
  rate_per_minute  integer NOT NULL DEFAULT 30 CHECK (rate_per_minute BETWEEN 1 AND 600),
  created_at       timestamptz NOT NULL DEFAULT now(),
  last_used_at     timestamptz
);
CREATE INDEX IF NOT EXISTS idx_lead_sources_tenant ON public.lead_sources(tenant_id);

CREATE TABLE IF NOT EXISTS public.lead_source_keys (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id   uuid NOT NULL REFERENCES public.lead_sources(id) ON DELETE CASCADE,
  key_prefix  text NOT NULL UNIQUE CHECK (key_prefix ~ '^[0-9a-f]{8}$'),
  key_hash    text NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),   -- sha256 של הסוד בלבד. המפתח עצמו לא נשמר
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  revoked_at  timestamptz,
  last_used_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_lead_source_keys_source ON public.lead_source_keys(source_id);

-- יומן קליטה: מספרים ומזהים בלבד. בלי שם, טלפון, מייל או טקסט.
CREATE TABLE IF NOT EXISTS public.lead_intake_events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  source_id    uuid NOT NULL REFERENCES public.lead_sources(id) ON DELETE CASCADE,
  external_ref text,
  outcome      text NOT NULL CHECK (outcome IN ('created','merged','duplicate','rejected')),
  error_code   text,
  lead_id      uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  received_at  timestamptz NOT NULL DEFAULT now()
);
-- אידמפוטנטיות: אותה בקשה מאותו מקור נקלטת פעם אחת בלבד
CREATE UNIQUE INDEX IF NOT EXISTS uq_lead_intake_ref ON public.lead_intake_events(source_id, external_ref)
  WHERE external_ref IS NOT NULL AND outcome IN ('created','merged');
CREATE INDEX IF NOT EXISTS idx_lead_intake_events_rate ON public.lead_intake_events(source_id, received_at DESC);

-- ── 2. תפקידי שלבים, מצב אוטומציה והגדרות ──────────────────────────────────────────────────────────────────

-- ששת הסטטוסים של דוד כתפקידים. את השמות והצבעים העסק עורך באפליקציה; הקוד מזהה לפי תפקיד, לא לפי שם.
CREATE TABLE IF NOT EXISTS public.intake_stage_roles (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  role      text NOT NULL CHECK (role IN ('new','waiting','needs_info','quote_sent','won','stalled')),
  stage_id  uuid NOT NULL REFERENCES public.pipeline_stages(id) ON DELETE CASCADE,
  PRIMARY KEY (tenant_id, role),
  UNIQUE (tenant_id, stage_id)
);

-- מצב אוטומציה לכל ליד שנקלט (טבלה נלווית, כדי לא לגעת ב-`leads`)
CREATE TABLE IF NOT EXISTS public.lead_automation_state (
  lead_id              uuid PRIMARY KEY REFERENCES public.leads(id) ON DELETE CASCADE,
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  consent_whatsapp     boolean NOT NULL DEFAULT false,
  consent_text         text,
  consent_at           timestamptz,
  opted_out_at         timestamptz,
  ack_sent_at          timestamptz,
  missing_requested_at timestamptz,
  human_owned          boolean NOT NULL DEFAULT false,
  missing              text[] NOT NULL DEFAULT '{}',
  flags                text[] NOT NULL DEFAULT '{}',
  last_inbound_at      timestamptz,                 -- הודעה של הלקוח אחרי הפנייה הראשונה (פנייה חוזרת). הפנייה הראשונה עצמה לא נספרת
  inquiries            integer NOT NULL DEFAULT 1,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_lead_automation_state_tenant ON public.lead_automation_state(tenant_id);

-- החלטות של דוד (ימים, חלון שליחה, תבניות מאושרות, ערוצים). ריק ומושבת עד שיוחלט.
CREATE TABLE IF NOT EXISTS public.lead_automation_settings (
  tenant_id          uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  enabled            boolean NOT NULL DEFAULT false,
  follow_up_after_days integer CHECK (follow_up_after_days BETWEEN 1 AND 60),
  stall_after_days   integer CHECK (stall_after_days BETWEEN 1 AND 120),
  send_window        jsonb,                                   -- { tz, startHour, endHour, blocked:[...], blockedDates:[...] }
  approved_templates text[] NOT NULL DEFAULT '{}' CHECK (approved_templates <@ ARRAY['ack','request_missing','follow_up']),
  channels           jsonb NOT NULL DEFAULT '{"email":false,"whatsapp":false}'::jsonb,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (follow_up_after_days IS NULL OR stall_after_days IS NULL OR stall_after_days > follow_up_after_days)
);

DO $rls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['lead_sources','lead_source_keys','lead_intake_events','intake_stage_roles',
                           'lead_automation_state','lead_automation_settings'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
  END LOOP;
END
$rls$;

-- ── 3. עזרים פנימיים ───────────────────────────────────────────────────────────────────────────────────

-- מספר טלפון מנורמל להשוואה: ספרות בלבד, 0501234567 ו-+972-50-1234567 הם אותו מספר
CREATE OR REPLACE FUNCTION public._intake_phone_norm(p text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT CASE WHEN d ~ '^972[0-9]{8,9}$' THEN d
              WHEN d ~ '^0[0-9]{8,9}$'   THEN '972' || substr(d, 2)
              ELSE d END
  FROM (SELECT regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^00', '') AS d) s
$fn$;

-- טקסט נקי: בלי תווי בקרה ותווי כיווניות מוסתרים. השורה הבודדת גם מכווצת רווחים ושורות.
CREATE OR REPLACE FUNCTION public._intake_line(p text, n integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT left(btrim(regexp_replace(regexp_replace(coalesce(p, ''),
    '[\x01-\x1F\x7F-\x9F\u2028\u2029\u202A-\u202E\u2066-\u2069]', ' ', 'g'), ' {2,}', ' ', 'g')), n)
$fn$;

CREATE OR REPLACE FUNCTION public._intake_text(p text, n integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT left(btrim(regexp_replace(regexp_replace(replace(coalesce(p, ''), E'\r', ''),
    '[\x01-\x08\x0B-\x1F\x7F-\x9F\u2028\u2029\u202A-\u202E\u2066-\u2069]', ' ', 'g'), E'\n{3,}', E'\n\n', 'g')), n)
$fn$;

CREATE OR REPLACE FUNCTION public._intake_json(ok boolean, outcome_or_error text, extra jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT CASE WHEN ok THEN jsonb_build_object('ok', true,  'outcome', outcome_or_error) || extra
                      ELSE jsonb_build_object('ok', false, 'error',   outcome_or_error) END
$fn$;

-- סיבות העברה לאדם: אותה רשימה כמו HANDOFF_TRIGGERS ב-sales/followup-rules.js (יש בדיקה שמשווה ביניהן)
CREATE OR REPLACE FUNCTION public._intake_handoff_triggers()
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT ARRAY['asked_for_human','price_or_discount','budget_below_range','online_store','outside_catalog',
               'unknown_answer','complaint','legal_or_personal','high_interest_complete','agent_unsure']
$fn$;

CREATE OR REPLACE FUNCTION public._intake_stage_for_role(p_tenant uuid, p_role text)
RETURNS uuid LANGUAGE sql STABLE SET search_path = public AS $fn$
  SELECT stage_id FROM intake_stage_roles WHERE tenant_id = p_tenant AND role = p_role
$fn$;

CREATE OR REPLACE FUNCTION public._intake_role_of_stage(p_tenant uuid, p_stage uuid)
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $fn$
  SELECT role FROM intake_stage_roles WHERE tenant_id = p_tenant AND stage_id = p_stage
$fn$;

-- התראה לבעל הפלטפורמה במייל. הנמען של _notify_owner_email קבוע (בעל הפלטפורמה), לא בעל העסק.
-- מתאים לעסק PLTO עצמו. לעסקים אחרים צריך נמען לפי העסק (החלטה נפרדת). כישלון לא מפיל את הקליטה.
CREATE OR REPLACE FUNCTION public._intake_notify(p_subject text, p_body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  PERFORM public._notify_owner_email(p_subject, p_body);
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$fn$;

-- ── 4. יצירה וסבב של מפתחות מקור ───────────────────────────────────────────────────────────────────────────
-- פורמט המפתח: pls_<8 תווים הקסה>_<64 תווים הקסה>. נשמר רק hash של החלק השני. המפתח המלא מוחזר פעם אחת.

CREATE OR REPLACE FUNCTION public._intake_issue_key(p_source uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_prefix text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_secret text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
BEGIN
  INSERT INTO lead_source_keys (source_id, key_prefix, key_hash)
  VALUES (p_source, v_prefix, encode(sha256(convert_to(v_secret, 'UTF8')), 'hex'));
  RETURN 'pls_' || v_prefix || '_' || v_secret;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.create_lead_source(
  p_tenant uuid, p_kind text, p_name text, p_default_agent uuid DEFAULT NULL, p_notify_owner boolean DEFAULT false
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tenants WHERE id = p_tenant) THEN RAISE EXCEPTION 'tenant not found'; END IF;
  IF p_default_agent IS NOT NULL AND NOT EXISTS (SELECT 1 FROM agent_users WHERE id = p_default_agent AND tenant_id = p_tenant) THEN
    RAISE EXCEPTION 'agent not in tenant';
  END IF;
  INSERT INTO lead_sources (tenant_id, kind, name, default_agent_id, notify_owner)
  VALUES (p_tenant, p_kind, p_name, p_default_agent, p_notify_owner) RETURNING id INTO v_id;
  RETURN jsonb_build_object('source_id', v_id, 'key', public._intake_issue_key(v_id));
END;
$fn$;

-- סבב: מפתח חדש נוצר והישן ממשיך לעבוד עד שמבטלים אותו (בלי השבתה בזמן החלפת הסוד ב-Cloudflare)
CREATE OR REPLACE FUNCTION public.rotate_lead_source_key(p_source uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM lead_sources WHERE id = p_source AND status <> 'revoked') THEN RAISE EXCEPTION 'source not found'; END IF;
  RETURN jsonb_build_object('source_id', p_source, 'key', public._intake_issue_key(p_source));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.revoke_lead_source_key(p_prefix text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  UPDATE lead_source_keys SET status = 'revoked', revoked_at = now() WHERE key_prefix = p_prefix AND status = 'active'
$fn$;

-- ── 5. הקליטה ────────────────────────────────────────────────────────────────────────────────────────────
-- intake_lead(מפתח, מעטפת plto.lead.v1) -> { ok, outcome | error, event_id? }
-- outcome: created (ליד חדש) | merged (פנייה חוזרת נוספה לליד קיים) | duplicate (אותה בקשה שנשלחה שוב; לא נוצר דבר)
-- שגיאות: unauthorized, rate_limited, too_large, bad_schema, bad_ref, bad_name, bad_phone, bad_kind, bad_signals,
--         not_configured (אין שלב "פנייה חדשה" מוגדר לעסק), internal. הקריאה לא מחזירה מידע על העסק או על הליד.

CREATE OR REPLACE FUNCTION public._intake_reject(p_src public.lead_sources, p_ref text, p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  INSERT INTO lead_intake_events (tenant_id, source_id, external_ref, outcome, error_code)
  VALUES (p_src.tenant_id, p_src.id, CASE WHEN p_ref ~ '^[A-Za-z0-9_-]{8,64}$' THEN p_ref END, 'rejected', p_code);
  RETURN public._intake_json(false, p_code);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.intake_lead(p_key text, p_envelope jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_m        text[];
  v_key      lead_source_keys%ROWTYPE;
  v_src      lead_sources%ROWTYPE;
  v_ref      text;
  v_name     text;
  v_phone    text;
  v_norm     text;
  v_email    text;
  v_topic    text;
  v_text     text;
  v_content  text;
  v_signals  text[];
  v_missing  text[];
  v_consent  boolean;
  v_new_stage uuid;
  v_lead     leads%ROWTYPE;
  v_prev_id  uuid;
  v_prev_kind text;
  v_fp       text;
  v_full     text;
  v_last_topic text;
  v_topic_changed boolean := false;
  v_role     text;
  v_lead_id  uuid;
  v_event    uuid;
  v_outcome  text;
  v_marker   text;
  v_summary  text;
  v_meta     jsonb;
BEGIN
  -- 5.1 מפתח. כל כשל נראה אותו דבר מבחוץ (בלי לחשוף אם המפתח קיים, בוטל או שהמקור מושהה)
  v_m := regexp_match(coalesce(p_key, ''), '^pls_([0-9a-f]{8})_([0-9a-f]{64})$');
  IF v_m IS NULL THEN RETURN public._intake_json(false, 'unauthorized'); END IF;
  SELECT * INTO v_key FROM lead_source_keys WHERE key_prefix = v_m[1] AND status = 'active';
  IF NOT FOUND OR v_key.key_hash <> encode(sha256(convert_to(v_m[2], 'UTF8')), 'hex') THEN
    RETURN public._intake_json(false, 'unauthorized');
  END IF;
  SELECT * INTO v_src FROM lead_sources WHERE id = v_key.source_id AND status = 'active';
  IF NOT FOUND THEN RETURN public._intake_json(false, 'unauthorized'); END IF;

  -- 5.2 קצב: לפי המקור, מכל הניסיונות (גם דחויים). מעל המגבלה לא נכתב כלום.
  IF (SELECT count(*) FROM lead_intake_events WHERE source_id = v_src.id AND received_at > now() - interval '1 minute') >= v_src.rate_per_minute THEN
    RETURN public._intake_json(false, 'rate_limited');
  END IF;

  -- 5.3 בדיקת המעטפת (באתר כבר נבדקו אותם כללים; כאן הגנה נוספת)
  IF p_envelope IS NULL OR jsonb_typeof(p_envelope) <> 'object' THEN RETURN public._intake_reject(v_src, NULL, 'bad_schema'); END IF;
  v_ref := p_envelope->>'external_ref';
  IF octet_length(p_envelope::text) > 60000 THEN RETURN public._intake_reject(v_src, v_ref, 'too_large'); END IF;
  IF p_envelope->>'schema' IS DISTINCT FROM 'plto.lead.v1' THEN RETURN public._intake_reject(v_src, v_ref, 'bad_schema'); END IF;
  IF v_ref IS NULL OR v_ref !~ '^[A-Za-z0-9_-]{8,64}$' THEN RETURN public._intake_reject(v_src, NULL, 'bad_ref'); END IF;
  IF p_envelope#>>'{origin,kind}' IS DISTINCT FROM v_src.kind THEN RETURN public._intake_reject(v_src, v_ref, 'bad_kind'); END IF;
  v_name := public._intake_line(p_envelope#>>'{contact,name}', 80);
  IF v_name = '' THEN RETURN public._intake_reject(v_src, v_ref, 'bad_name'); END IF;
  v_phone := public._intake_line(p_envelope#>>'{contact,phone}', 30);
  v_norm  := public._intake_phone_norm(v_phone);
  IF v_norm !~ '^[0-9]{9,15}$' THEN RETURN public._intake_reject(v_src, v_ref, 'bad_phone'); END IF;
  v_email := lower(public._intake_line(p_envelope#>>'{contact,email}', 120));
  IF v_email !~ '^[^@ ]+@[^@ ]+\.[^@ ]+$' THEN v_email := NULL; END IF;
  v_topic := nullif(public._intake_line(p_envelope->>'topic', 120), '');
  BEGIN
    -- JSON null (the site sends null for "not given") counts as an empty list
    v_signals := coalesce(ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_envelope->'signals') = 'array' THEN p_envelope->'signals' ELSE '[]'::jsonb END)), '{}');
    v_missing := coalesce(ARRAY(SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_envelope#>'{brief,missing}') = 'array' THEN p_envelope#>'{brief,missing}' ELSE '[]'::jsonb END)), '{}');
  EXCEPTION WHEN OTHERS THEN
    RETURN public._intake_reject(v_src, v_ref, 'bad_signals');
  END;
  IF NOT (v_signals <@ public._intake_handoff_triggers()) THEN RETURN public._intake_reject(v_src, v_ref, 'bad_signals'); END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_missing) m WHERE m !~ '^[a-z][a-z0-9_]{0,31}$') THEN RETURN public._intake_reject(v_src, v_ref, 'bad_signals'); END IF;
  v_consent := coalesce((p_envelope#>>'{consent,whatsapp}')::boolean, false);

  -- 5.4 נעילות: קודם לפי הבקשה (אידמפוטנטיות), אחר כך לפי הטלפון בעסק (בלי שני לידים מקבילים)
  PERFORM pg_advisory_xact_lock(hashtextextended('intake-ref:' || v_src.id::text || ':' || v_ref, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('intake-phone:' || v_src.tenant_id::text || ':' || v_norm, 0));

  -- 5.5 אותה בקשה שוב: מחזירים הצלחה, לא יוצרים ולא משנים כלום
  IF EXISTS (SELECT 1 FROM lead_intake_events WHERE source_id = v_src.id AND external_ref = v_ref AND outcome IN ('created','merged')) THEN
    INSERT INTO lead_intake_events (tenant_id, source_id, external_ref, outcome, lead_id)
    SELECT v_src.tenant_id, v_src.id, v_ref, 'duplicate', lead_id FROM lead_intake_events
    WHERE source_id = v_src.id AND external_ref = v_ref AND outcome IN ('created','merged') LIMIT 1
    RETURNING id INTO v_event;
    RETURN public._intake_json(true, 'duplicate', jsonb_build_object('event_id', v_event));
  END IF;

  v_new_stage := public._intake_stage_for_role(v_src.tenant_id, 'new');
  IF v_new_stage IS NULL THEN RETURN public._intake_reject(v_src, v_ref, 'not_configured'); END IF;

  -- 5.6 התוכן הקריא של הפעילות (כל ההקשר שנאסף), והמטא-דאטה המובנה (בלי פרטי קשר: הם בליד)
  v_summary := array_to_string(ARRAY(SELECT public._intake_line(x, 110) FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_envelope#>'{brief,summary}') = 'array' THEN p_envelope#>'{brief,summary}' ELSE '[]'::jsonb END) x LIMIT 8), E'\n');
  v_text := public._intake_text(p_envelope#>>'{brief,text}', 8000);
  v_full := left(concat_ws(E'\n\n',
    nullif('נושא: ' || coalesce(v_topic, ''), 'נושא: '),
    nullif(v_text, ''),
    nullif(v_summary, ''),
    nullif('מהשיחה:' || E'\n' || public._intake_text(p_envelope#>>'{brief,excerpt}', 1500), 'מהשיחה:' || E'\n')), 12000);
  -- בכרטיס הליד התוכן מוצג כפסקה אחת, ולכן בשדה content נכנסת רק ההתחלה (עד 2,500 תווים). הטקסט המלא נשמר ב-metadata.content_full
  v_content := CASE WHEN length(v_full) > 2500 THEN left(v_full, 2480) || E'\n…(המשך בפרטי הפעילות)' ELSE v_full END;
  v_meta := jsonb_build_object(
    'actor', 'intake', 'direction', 'in', 'source_id', v_src.id, 'schema', 'plto.lead.v1', 'external_ref', v_ref,
    'origin', p_envelope->'origin', 'consent', p_envelope->'consent', 'topic', v_topic,
    'estimate', p_envelope#>'{brief,estimate}', 'choices', p_envelope#>'{brief,choices}',
    'project', p_envelope->'project', 'signals', to_jsonb(v_signals), 'received_at', p_envelope->>'received_at');
  -- טביעת אצבע של התוכן (טלפון מנורמל + התוכן הקריא): בקשה זהה שנשלחה שוב בתוך 10 דקות (למשל ניסיון חוזר עם מזהה חדש) היא כפילות, לא פנייה חוזרת
  v_fp := encode(sha256(convert_to(v_norm || '|' || v_full, 'UTF8')), 'hex');
  v_meta := v_meta || jsonb_build_object('fp', v_fp) || CASE WHEN length(v_full) > 2500 THEN jsonb_build_object('content_full', v_full) ELSE '{}'::jsonb END;

  -- 5.7 ליד קיים עם אותו טלפון (כולל טלפון שני), לא "לא נסגר": פנייה חוזרת
  SELECT * INTO v_lead FROM leads l
  WHERE l.tenant_id = v_src.tenant_id AND l.status <> 'closed_lost'
    AND coalesce(public._intake_role_of_stage(l.tenant_id, l.pipeline_stage_id), 'unmapped') <> 'won'   -- עסקה שנסגרה לעולם לא מקבלת המשך: פנייה חדשה ממנה היא פרויקט חדש
    AND (public._intake_phone_norm(l.phone) = v_norm OR public._intake_phone_norm(l.phone2) = v_norm)
  ORDER BY l.updated_at DESC LIMIT 1;

  IF FOUND THEN
    v_lead_id := v_lead.id;
    -- (1) בקשה כפולה: אותו תוכן בדיוק לאותו ליד בתוך 10 דקות. לא נכתב דבר לכרטיס, רק אירוע (מספרים ומזהים).
    IF EXISTS (SELECT 1 FROM activities a WHERE a.lead_id = v_lead_id AND a.created_at > now() - interval '10 minutes' AND a.metadata->>'fp' = v_fp) THEN
      INSERT INTO lead_intake_events (tenant_id, source_id, external_ref, outcome, lead_id)
      VALUES (v_src.tenant_id, v_src.id, v_ref, 'duplicate', v_lead_id) RETURNING id INTO v_event;
      RETURN public._intake_json(true, 'duplicate', jsonb_build_object('event_id', v_event));
    END IF;
    -- (2) המשך של פנייה פתוחה. אם הנושא שונה מהפנייה הקודמת, מסמנים זאת למשימה כדי שדוד יחליט אם לפצל לכרטיס נפרד
    v_outcome := 'merged';
    v_role := public._intake_role_of_stage(v_src.tenant_id, v_lead.pipeline_stage_id);
    SELECT a.metadata->>'topic' INTO v_last_topic FROM activities a
      WHERE a.lead_id = v_lead_id AND a.metadata ? 'topic' AND coalesce(a.metadata->>'topic', '') <> ''
      ORDER BY a.created_at DESC LIMIT 1;
    v_topic_changed := v_topic IS NOT NULL AND v_last_topic IS NOT NULL AND lower(v_topic) <> lower(v_last_topic);
    v_meta := v_meta || jsonb_build_object('topic_changed', v_topic_changed);
    -- ליד שסומן "פנייה שלא התקדמה" חוזר ל"פנייה חדשה" (הסגירה האוטומטית הייתה הפיכה). "עסקה שנסגרה" לא זזה.
    IF v_role = 'stalled' THEN UPDATE leads SET pipeline_stage_id = v_new_stage WHERE id = v_lead_id; END IF;
    UPDATE leads SET email = coalesce(nullif(email, ''), v_email) WHERE id = v_lead_id;   -- משלימים, אף פעם לא דורסים
    INSERT INTO activities (tenant_id, agent_id, lead_id, type, content, metadata)
    VALUES (v_src.tenant_id, v_lead.agent_id, v_lead_id, 'note', 'פנייה חוזרת מאותו מספר' || E'\n\n' || v_content,
            v_meta || jsonb_build_object('kind', 'returning_inquiry', 'stage_role', v_role));
    INSERT INTO lead_automation_state (lead_id, tenant_id, consent_whatsapp, consent_text, consent_at, missing, flags, last_inbound_at)
    VALUES (v_lead_id, v_src.tenant_id, v_consent, p_envelope#>>'{consent,text}', CASE WHEN v_consent THEN now() END, v_missing, v_signals, now())
    ON CONFLICT (lead_id) DO UPDATE SET
      inquiries        = lead_automation_state.inquiries + 1,
      consent_whatsapp = lead_automation_state.consent_whatsapp OR EXCLUDED.consent_whatsapp,
      consent_text     = CASE WHEN EXCLUDED.consent_whatsapp THEN EXCLUDED.consent_text ELSE lead_automation_state.consent_text END,
      consent_at       = CASE WHEN EXCLUDED.consent_whatsapp THEN EXCLUDED.consent_at ELSE lead_automation_state.consent_at END,
      missing          = EXCLUDED.missing,
      flags            = ARRAY(SELECT DISTINCT unnest(lead_automation_state.flags || EXCLUDED.flags)),
      last_inbound_at  = now(), updated_at = now();
    v_marker := '[auto:returning_inquiry]';
    IF v_src.create_task AND NOT EXISTS (SELECT 1 FROM tasks WHERE lead_id = v_lead_id AND done = false AND notes = v_marker) THEN
      INSERT INTO tasks (tenant_id, agent_id, lead_id, title, type, priority, due_date, notes)
      VALUES (v_src.tenant_id, v_lead.agent_id, v_lead_id,
              CASE WHEN v_topic_changed THEN 'פנייה חוזרת בנושא אחר (לבדוק אם לפצל): ' ELSE 'פנייה חוזרת: ' END || v_name,
              'call', CASE WHEN v_topic_changed OR v_role = 'quote_sent' OR cardinality(v_signals) > 0 THEN 'high' ELSE 'medium' END, now(), v_marker);
    ELSIF v_src.create_task AND v_topic_changed THEN
      -- כבר יש משימה פתוחה לפנייה חוזרת: לא יוצרים עוד אחת, אבל משדרגים אותה כדי שהנושא השונה לא יאבד
      UPDATE tasks SET title = 'פנייה חוזרת בנושא אחר (לבדוק אם לפצל): ' || v_name, priority = 'high'
      WHERE lead_id = v_lead_id AND done = false AND notes = v_marker;
    END IF;
  ELSE
    v_outcome := 'created';
    -- (3) לקוח שכבר קיים בכרטיס סגור: "עסקה שנסגרה" (פרויקט חדש של לקוח קיים) או "לא נסגר" (חוזר אחרי שנסגר).
    -- בשני המקרים נפתח כרטיס חדש עם הפניה לקודם, והכרטיס הישן לא משתנה (ההיסטוריה שלו נשמרת במלואה).
    SELECT l.id, CASE WHEN l.status = 'closed_lost' THEN 'lost' ELSE 'won' END INTO v_prev_id, v_prev_kind FROM leads l
    WHERE l.tenant_id = v_src.tenant_id
      AND (l.status = 'closed_lost' OR public._intake_role_of_stage(l.tenant_id, l.pipeline_stage_id) = 'won')
      AND (public._intake_phone_norm(l.phone) = v_norm OR public._intake_phone_norm(l.phone2) = v_norm)
    ORDER BY l.updated_at DESC LIMIT 1;
    INSERT INTO leads (tenant_id, agent_id, pipeline_stage_id, name, phone, email, source, notes)
    VALUES (v_src.tenant_id, v_src.default_agent_id, v_new_stage, v_name, v_phone, v_email,
            CASE v_src.kind WHEN 'meta' THEN 'facebook' WHEN 'google_ads' THEN 'ad' WHEN 'api' THEN 'other' ELSE 'website' END,
            coalesce(v_topic, ''))
    RETURNING id INTO v_lead_id;
    INSERT INTO activities (tenant_id, agent_id, lead_id, type, content, metadata)
    VALUES (v_src.tenant_id, v_src.default_agent_id, v_lead_id, 'lead_created', 'פנייה חדשה (' || v_src.name || ')' || E'\n\n' || v_content,
            v_meta || CASE WHEN v_prev_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('previous_lead_id', v_prev_id, 'previous_kind', v_prev_kind) END);
    IF v_prev_id IS NOT NULL AND v_prev_kind = 'won' THEN
      -- הערה בלבד (הוספה, לא שינוי) בכרטיס של העסקה שנסגרה, כדי שמי שפותח אותו יראה שנפתח פרויקט חדש
      INSERT INTO activities (tenant_id, agent_id, lead_id, type, content, metadata)
      SELECT v_src.tenant_id, l.agent_id, l.id, 'note', 'לקוח קיים פנה בפרויקט חדש. נפתח כרטיס נפרד.',
             jsonb_build_object('actor', 'intake', 'kind', 'customer_new_project', 'new_lead_id', v_lead_id)
      FROM leads l WHERE l.id = v_prev_id;
    END IF;
    -- last_inbound_at stays empty: the first inquiry is not "a reply". Only later messages count (returning inquiry, tracker page).
    INSERT INTO lead_automation_state (lead_id, tenant_id, consent_whatsapp, consent_text, consent_at, missing, flags)
    VALUES (v_lead_id, v_src.tenant_id, v_consent, CASE WHEN v_consent THEN p_envelope#>>'{consent,text}' END,
            CASE WHEN v_consent THEN now() END, v_missing, v_signals);
    v_marker := CASE WHEN cardinality(v_signals) > 0 THEN '[auto:handoff]' WHEN v_prev_kind = 'won' THEN '[auto:existing_customer]' ELSE '[auto:review_new_lead]' END;
    IF v_src.create_task THEN
      INSERT INTO tasks (tenant_id, agent_id, lead_id, title, type, priority, due_date, notes)
      VALUES (v_src.tenant_id, v_src.default_agent_id, v_lead_id,
              CASE WHEN cardinality(v_signals) > 0 THEN 'פנייה שמחכה להחלטה שלך: ' WHEN v_prev_kind = 'won' THEN 'לקוח קיים, פרויקט חדש: ' ELSE 'לבדוק פנייה חדשה: ' END || v_name,
              'call', CASE WHEN cardinality(v_signals) > 0 OR v_prev_kind = 'won' THEN 'high' ELSE 'medium' END, now(), v_marker);
    END IF;
  END IF;

  INSERT INTO lead_intake_events (tenant_id, source_id, external_ref, outcome, lead_id)
  VALUES (v_src.tenant_id, v_src.id, v_ref, v_outcome, v_lead_id) RETURNING id INTO v_event;
  UPDATE lead_sources SET last_used_at = now() WHERE id = v_src.id;
  UPDATE lead_source_keys SET last_used_at = now() WHERE id = v_key.id;

  IF v_src.notify_owner THEN
    PERFORM public._intake_notify(
      CASE v_outcome WHEN 'created' THEN 'ליד חדש: ' ELSE 'פנייה חוזרת: ' END || left(regexp_replace(v_name, '\s+', ' ', 'g'), 80),
      '<p>' || CASE v_outcome WHEN 'created' THEN CASE WHEN v_prev_kind = 'won' THEN 'לקוח קיים פנה בפרויקט חדש' ELSE 'נקלטה פנייה חדשה' END ELSE 'פנייה חוזרת בכרטיס פתוח' END || ' (' || public._html_escape(v_src.name) || ').</p>'
      || '<p><b>שם:</b> ' || public._html_escape(v_name) || '</p>'
      || coalesce('<p><b>נושא:</b> ' || public._html_escape(v_topic) || '</p>', '')
      || '<p>הפרטים המלאים בכרטיס הליד במערכת.</p>');
  END IF;

  RETURN public._intake_json(true, v_outcome, jsonb_build_object('event_id', v_event));
EXCEPTION WHEN OTHERS THEN
  -- בלי פרטים בהודעה: רק קוד השגיאה של Postgres (נכנס ללוג של Supabase ולא כולל תוכן פנייה)
  RAISE WARNING 'intake_lead failed: sqlstate %', SQLSTATE;
  RETURN public._intake_json(false, 'internal');
END;
$fn$;

-- ── 6. התאמה למנגנון המעקב (sales/followup-rules.js) ────────────────────────────────────────────────────────
-- lead_followup_snapshot: בונה בדיוק את האובייקט ש-decide() מקבל. שלב שלא מופה לתפקיד -> stage = null -> hold (בטוח).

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

-- הגדרות בפורמט ש-decide() מקבל. NULL = מעקב מושבת לעסק (אין שורה, או enabled = false)
CREATE OR REPLACE FUNCTION public.get_followup_settings(p_tenant uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT jsonb_build_object(
    'followUpAfterDays', follow_up_after_days, 'stallAfterDays', stall_after_days,
    'window', send_window, 'approvedTemplates', to_jsonb(approved_templates), 'channels', channels)
  FROM lead_automation_settings WHERE tenant_id = p_tenant AND enabled
$fn$;

-- מועמדים לריצה: לידים שנקלטו, בעסק שהמעקב מופעל בו, ושאינם בשלב סופי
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

-- ── 7. יישום החלטה ───────────────────────────────────────────────────────────────────────────────────────
-- apply_followup_decision(ליד, החלטה מ-decide()) -> { applied, ... }
-- בגרסה הראשונה היא מיישמת רק דברים פנימיים: משימה לדוד, העברה לדוד, העברת שלב, וסימון "פנייה שלא התקדמה".
-- שליחת הודעה ללקוח (ack, request_missing, follow_up) לא ממומשת: אין ערוץ מאושר. היא מוחזרת כ-channel_not_implemented.
-- כל יישום נרשם כפעילות עם actor = automation. הפונקציה לא עוברת לשלבי "הצעה שנשלחה" ו"עסקה שנסגרה" לעולם.

CREATE OR REPLACE FUNCTION public._intake_task_title(p_reason text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $fn$
  SELECT CASE
    WHEN p_reason = 'review_new_lead'          THEN 'לבדוק פנייה חדשה'
    WHEN p_reason = 'missing_info_needs_owner' THEN 'להשלים פרטים חסרים מהלקוח'
    WHEN p_reason = 'customer_replied'         THEN 'הלקוח כתב: לחזור אליו'
    WHEN p_reason = 'quote_follow_up'          THEN 'מעקב אחרי הצעה שנשלחה'
    WHEN p_reason = 'opted_out_needs_owner'    THEN 'הלקוח ביקש לא לקבל הודעות: לטפל ידנית'
    WHEN p_reason LIKE 'cannot_send_%'         THEN 'לא ניתן לשלוח אוטומטית: לטפל ידנית'
    ELSE 'פנייה שמחכה להחלטה שלך' END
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

-- ── 8. הרשאות: כל הפונקציות ל-service_role בלבד (פונקציית Edge ורץ מתוזמן) ───────────────────────────────────

DO $grants$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    '_intake_phone_norm(text)', '_intake_line(text,integer)', '_intake_text(text,integer)',
    '_intake_json(boolean,text,jsonb)', '_intake_handoff_triggers()', '_intake_stage_for_role(uuid,text)',
    '_intake_role_of_stage(uuid,uuid)', '_intake_notify(text,text)', '_intake_issue_key(uuid)',
    'create_lead_source(uuid,text,text,uuid,boolean)', 'rotate_lead_source_key(uuid)', 'revoke_lead_source_key(text)',
    '_intake_reject(public.lead_sources,text,text)', 'intake_lead(text,jsonb)', 'lead_followup_snapshot(uuid)',
    'get_followup_settings(uuid)', 'list_followup_candidates(integer)', '_intake_task_title(text)',
    'apply_followup_decision(uuid,jsonb)'
  ] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END
$grants$;
