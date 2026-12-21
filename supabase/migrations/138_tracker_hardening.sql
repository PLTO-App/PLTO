-- 138: חיזוק דף המעקב האישי ללקוח (track.html) כערוץ של מכונת המכירות.
--
-- הרקע: הדף נבנה ב-115 ו-116 ולא נוסה אף פעם בייצור (0 דפים, 0 עדכונים, 0 צפיות ב-20.12.2026). בדיקה מקומית עם ששת השלבים
-- של עסק PLTO הראתה: (א) הלקוח רואה גם שלבים פנימיים ("נדרש בירור", "פנייה שלא התקדמה"); (ב) ליד שלא התקדם מוצג עם ✓ על
-- "עסקה שנסגרה", כי הציר מחשב "הושלם" לפי מיקום ברשימה; (ג) קוד הזיהוי הוא 4 ספרות בלי הגבלת ניסיונות כושלים; (ד) הודעת לקוח
-- לא יוצרת פעילות ולא משימה אצל בעל העסק. מסמך הבדיקה: docs/tracker-page-audit.md באתר plto.app (ריפו plto-website).
--
-- מה משתנה:
--   1. get_public_lead_tracker: החישוב של מה שהלקוח רואה עובר לשרת.
--      * עסק שיש לו תפקידי שלבים (intake_stage_roles, מיגרציה 137): הלקוח רואה צעדים בשמות ניטרליים בלבד, בנוסחים שדוד אישר
--        ב-20.12.2026: הפנייה התקבלה, הפנייה בבדיקה, הצעה נשלחה, העבודה מתחילה. "ממתין לתשובה" ו"נדרש בירור" הם אותו צעד,
--        ושמות השלבים הפנימיים לא יוצאים מהשרת. **מוצגים רק צעדים שכבר קרו בפועל, עד הצעד הנוכחי**: לפני שנשלחה הצעה
--        אין צעד "הצעה נשלחה", ולפני סגירה אין "העבודה מתחילה". באנר ההצלחה בשלב הסגירה הוא "העבודה מתחילה".
--      * עסק בלי תפקידים: כל השלבים שלו, חוץ משלב סופי שאינו "נסגר בהצלחה" (שנשאר פנימי).
--      * חדש: progress_state = active | won | paused. ליד בשלב "לא התקדם", בשלב סופי שאינו מנצח או בלי שלב: paused.
--        בעסק עם תפקידים מוצג רק "הפנייה התקבלה" (זה קרה), בלי ✓ ובלי שום צעד מתקדם; בעסק בלי תפקידים לא מוצגים צעדים.
--        תשובת הפונקציה נשארת תואמת לדף הקודם (אותם שדות stages ו-current_stage_id).
--      * תיקון: LIMIT 100 חל על שורת הסיכום ולא הגביל את העדכונים. עכשיו מוגבל בפועל ל-100 העדכונים האחרונים.
--   2. set_lead_tracker_write_pin: קוד בן 6 ספרות מ-gen_random_uuid() (מקור אקראי מאובטח) במקום random(). קודים קיימים בני 4 ספרות
--      נשארים תקפים עד שמחדשים אותם (בחי אין היום אף קוד).
--   3. add_lead_tracker_client_message: הגבלת ניסיונות. 5 קודים שגויים בתוך 15 דקות נועלים את שליחת ההודעות בדף הזה ל-15 דקות
--      (טבלת lead_tracker_pin_attempts, נעילת שורה שמסדרת ניסיונות מקבילים). כל דחייה נשארת בתשובה גנרית, כך שאי אפשר להבדיל
--      בין קוד שגוי, נעילה או הודעות כבויות. מחיר ידוע: מי שמנחש יכול לנעול ללקוח האמיתי את השליחה ל-15 דקות; הקריאה
--      והתקשורת בערוצים אחרים לא נפגעות.
--   4. הודעה נכנסת מהלקוח יוצרת עכשיו: פעילות בכרטיס (type note, metadata.kind = tracker_message), משימה פתוחה אחת
--      "ללקוח יש הודעה בדף המעקב" (סימון [auto:tracker_message]), עדכון last_inbound_at, וליד שסומן "פנייה שלא התקדמה" חוזר ל"פנייה חדשה".
--      התראה: פעילות ומשימה בתוך המערכת, ועל זה נוסף סימון "הודעות שלא נקראו" הקיים. אין מייל: _notify_owner_email נמענה קבוע
--      לבעל הפלטפורמה ולא לבעל העסק, ולכן לא משתמשים בו כאן. כישלון בתופעות הלוואי לא מאבד את ההודעה עצמה.
--
-- מה לא משתנה: חתימות הפונקציות (כך שהרשאות ושימוש קיים נשארים), טבלאות 115 ו-116, ה-RLS (בלי מדיניות), והדף הציבורי נשאר
-- קריאה ושליחה דרך RPC בלבד.
--
-- תלות: מיגרציה 137 (intake_stage_roles, _intake_role_of_stage, _intake_stage_for_role, lead_automation_state). ללא 137 המיגרציה נכשלת בלי לשנות דבר.
--
-- ביטול: supabase/rollbacks/138_tracker_hardening.rollback.sql (מחזיר את הגרסאות של 115 ו-116 ומוחק את טבלת הניסיונות).
-- לא הוחלה באף מסד חי.

DO $guard$
BEGIN
  IF to_regclass('public.intake_stage_roles') IS NULL OR to_regclass('public.lead_automation_state') IS NULL THEN
    RAISE EXCEPTION '138 requires migration 137 (intake_stage_roles, lead_automation_state)';
  END IF;
END
$guard$;

-- ── ניסיונות קוד זיהוי: מספרים וזמנים בלבד ──
CREATE TABLE IF NOT EXISTS public.lead_tracker_pin_attempts (
  page_id           uuid PRIMARY KEY REFERENCES public.client_pages(id) ON DELETE CASCADE,
  fails             integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until      timestamptz
);
ALTER TABLE public.lead_tracker_pin_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lead_tracker_pin_attempts FROM PUBLIC, anon, authenticated;

-- ── set_lead_tracker_write_pin: 6 ספרות, מקור אקראי מאובטח, ואיפוס מונה הניסיונות ──
CREATE OR REPLACE FUNCTION public.set_lead_tracker_write_pin(p_lead_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $fn$
DECLARE
  v_tenant_id uuid := get_my_tenant_id();
  v_pin       text;
  v_page_id   uuid;
BEGIN
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'no tenant for current user'; END IF;

  -- 32 ביטים אקראיים מ-gen_random_uuid() (CSPRNG), מודולו מיליון. ההטיה זניחה (4.29e9 מול 1e6)
  v_pin := lpad(((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint) % 1000000)::text, 6, '0');

  UPDATE client_pages SET write_pin = v_pin, updated_at = now()
  WHERE tenant_id = v_tenant_id AND page_type = 'lead_tracker' AND lead_id = p_lead_id
  RETURNING id INTO v_page_id;

  IF v_page_id IS NULL THEN
    RAISE EXCEPTION 'tracker link not found, create it first';
  END IF;

  DELETE FROM lead_tracker_pin_attempts WHERE page_id = v_page_id;
  RETURN jsonb_build_object('pin', v_pin);
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public.set_lead_tracker_write_pin(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.set_lead_tracker_write_pin(uuid) TO authenticated;

-- ── add_lead_tracker_client_message: הגבלת ניסיונות + פעילות, משימה ועדכון מצב ──
CREATE OR REPLACE FUNCTION public.add_lead_tracker_client_message(
  p_slug text, p_message text, p_pin text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $fn$
DECLARE
  v_page  client_pages%ROWTYPE;
  v_att   lead_tracker_pin_attempts%ROWTYPE;
  v_lead  leads%ROWTYPE;
  v_msg   text;
  v_fails integer;
  v_marker constant text := '[auto:tracker_message]';
BEGIN
  SELECT * INTO v_page FROM client_pages
  WHERE slug = p_slug AND page_type = 'lead_tracker' AND status = 'published';

  -- כל דחייה היא אותה תשובה: אי אפשר להבדיל בין דף חסר, הודעות כבויות, קוד שגוי או נעילה
  IF NOT FOUND
     OR NOT public.public_page_tenant_active(v_page.tenant_id)
     OR v_page.write_pin IS NULL
     OR coalesce(trim(p_message), '') = ''
     OR p_pin IS NULL OR p_pin !~ '^[0-9]{4,6}$'
  THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  -- נעילת שורת הניסיונות מסדרת ניחושים מקבילים על אותו דף
  INSERT INTO lead_tracker_pin_attempts (page_id) VALUES (v_page.id) ON CONFLICT (page_id) DO NOTHING;
  SELECT * INTO v_att FROM lead_tracker_pin_attempts WHERE page_id = v_page.id FOR UPDATE;

  IF v_att.locked_until IS NOT NULL AND v_att.locked_until > now() THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  IF v_page.write_pin IS DISTINCT FROM p_pin THEN
    v_fails := CASE WHEN v_att.window_started_at < now() - interval '15 minutes' THEN 1 ELSE v_att.fails + 1 END;
    UPDATE lead_tracker_pin_attempts
    SET fails = v_fails,
        window_started_at = CASE WHEN v_att.window_started_at < now() - interval '15 minutes' THEN now() ELSE v_att.window_started_at END,
        locked_until = CASE WHEN v_fails >= 5 THEN now() + interval '15 minutes' END
    WHERE page_id = v_page.id;
    RETURN jsonb_build_object('ok', false);
  END IF;

  UPDATE lead_tracker_pin_attempts SET fails = 0, window_started_at = now(), locked_until = NULL WHERE page_id = v_page.id;

  IF (SELECT count(*) FROM lead_tracker_updates u
      WHERE u.lead_id = v_page.lead_id AND u.sender = 'client'
        AND u.created_at > now() - interval '24 hours') >= 20 THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  v_msg := left(trim(p_message), 500);
  INSERT INTO lead_tracker_updates (tenant_id, lead_id, title, sender)
  VALUES (v_page.tenant_id, v_page.lead_id, v_msg, 'client');

  -- תופעות לוואי בתוך המערכת. אם משהו נכשל, ההודעה עצמה כבר נשמרה (והסימון "לא נקרא" באפליקציה נשאר)
  BEGIN
    SELECT * INTO v_lead FROM leads WHERE id = v_page.lead_id;
    IF FOUND THEN
      INSERT INTO activities (tenant_id, agent_id, lead_id, type, content, metadata)
      VALUES (v_lead.tenant_id, v_lead.agent_id, v_lead.id, 'note',
              'הודעה מהלקוח בדף המעקב:' || E'\n' || v_msg,
              jsonb_build_object('actor', 'client', 'kind', 'tracker_message'));

      INSERT INTO lead_automation_state (lead_id, tenant_id, last_inbound_at)
      VALUES (v_lead.id, v_lead.tenant_id, now())
      ON CONFLICT (lead_id) DO UPDATE SET last_inbound_at = now(), updated_at = now();

      IF NOT EXISTS (SELECT 1 FROM tasks WHERE lead_id = v_lead.id AND done = false AND notes = v_marker) THEN
        INSERT INTO tasks (tenant_id, agent_id, lead_id, title, type, priority, due_date, notes)
        VALUES (v_lead.tenant_id, v_lead.agent_id, v_lead.id,
                'ללקוח יש הודעה בדף המעקב: ' || v_lead.name, 'other', 'high', now(), v_marker);
      END IF;

      -- ליד שסומן "פנייה שלא התקדמה" חוזר ל"פנייה חדשה" (כמו פנייה חוזרת בקליטה). "עסקה שנסגרה" לא זזה.
      IF public._intake_role_of_stage(v_lead.tenant_id, v_lead.pipeline_stage_id) = 'stalled'
         AND public._intake_stage_for_role(v_lead.tenant_id, 'new') IS NOT NULL THEN
        UPDATE leads SET pipeline_stage_id = public._intake_stage_for_role(v_lead.tenant_id, 'new') WHERE id = v_lead.id;
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object('ok', true);
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public.add_lead_tracker_client_message(text, text, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.add_lead_tracker_client_message(text, text, text) TO anon, authenticated;

-- ── get_public_lead_tracker: מה שהלקוח רואה מחושב בשרת ──
CREATE OR REPLACE FUNCTION public.get_public_lead_tracker(p_slug text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $fn$
DECLARE
  v_page      client_pages%ROWTYPE;
  v_industry  text;
  v_tname     text;
  v_lead      leads%ROWTYPE;
  v_stages    jsonb;
  v_checklist jsonb;
  v_updates   jsonb;
  v_current   text;
  v_state     text;
  v_role      text;
  v_mapped    boolean;
  v_cur_stage pipeline_stages%ROWTYPE;
  v_won_note  text;
  v_cur_ord   integer;
BEGIN
  SELECT * INTO v_page FROM client_pages
  WHERE slug = p_slug AND page_type = 'lead_tracker' AND status = 'published';

  IF NOT FOUND OR NOT public.public_page_tenant_active(v_page.tenant_id) THEN
    RETURN jsonb_build_object('available', false);
  END IF;

  SELECT * INTO v_lead FROM leads WHERE id = v_page.lead_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('available', false);
  END IF;

  SELECT industry, name INTO v_industry, v_tname FROM tenants WHERE id = v_page.tenant_id;

  UPDATE client_pages SET view_count = view_count + 1 WHERE id = v_page.id;

  SELECT EXISTS (SELECT 1 FROM intake_stage_roles WHERE tenant_id = v_page.tenant_id) INTO v_mapped;
  SELECT * INTO v_cur_stage FROM pipeline_stages WHERE id = v_lead.pipeline_stage_id AND tenant_id = v_page.tenant_id;

  IF v_mapped THEN
    -- ארבעה צעדים ניטרליים לפי תפקיד. שמות השלבים הפנימיים לא יוצאים מכאן.
    v_role := public._intake_role_of_stage(v_page.tenant_id, v_lead.pipeline_stage_id);
    v_current := CASE v_role
      WHEN 'new' THEN 'step:received'
      WHEN 'waiting' THEN 'step:review' WHEN 'needs_info' THEN 'step:review'
      WHEN 'quote_sent' THEN 'step:offer'
      WHEN 'won' THEN 'step:won'
    END;
    v_state := CASE WHEN v_role = 'won' THEN 'won' WHEN v_current IS NULL THEN 'paused' ELSE 'active' END;
    v_cur_ord := CASE v_current WHEN 'step:received' THEN 1 WHEN 'step:review' THEN 2 WHEN 'step:offer' THEN 3 WHEN 'step:won' THEN 4 ELSE 1 END;
    -- ליד שלא התקדם: הפנייה אכן התקבלה, ושום דבר מעבר לכך לא מוצג
    IF v_state = 'paused' THEN v_current := 'step:received'; END IF;
    IF v_state = 'won' THEN v_won_note := '🎉 העבודה מתחילה'; END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'color', '#2563EB', 'order_idx', x.ord, 'is_won', x.is_won) ORDER BY x.ord), '[]'::jsonb)
    INTO v_stages
    FROM (VALUES (1, 'step:received', 'הפנייה התקבלה', false, ARRAY['new']),
                 (2, 'step:review',   'הפנייה בבדיקה', false, ARRAY['waiting','needs_info']),
                 (3, 'step:offer',    'הצעה נשלחה',    false, ARRAY['quote_sent']),
                 (4, 'step:won',      'העבודה מתחילה', true, ARRAY['won'])) AS x(ord, id, name, is_won, roles)
    -- מציגים צעד רק אם הוא כבר קרה בפועל (עד הצעד הנוכחי) ולעסק יש לפחות שלב אחד שממופה אליו
    WHERE x.ord <= v_cur_ord AND EXISTS (SELECT 1 FROM intake_stage_roles r WHERE r.tenant_id = v_page.tenant_id AND r.role = ANY (x.roles));
  ELSE
    -- עסק בלי תפקידים: השלבים שלו כפי שהוא הגדיר, בלי שלב סופי שאינו "נסגר בהצלחה"
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'id', s.id, 'name', s.name, 'color', s.color,
             'order_idx', s.order_idx, 'is_won', s.is_won
           ) ORDER BY s.order_idx), '[]'::jsonb)
    INTO v_stages
    FROM pipeline_stages s
    WHERE s.tenant_id = v_page.tenant_id AND NOT (s.is_terminal AND NOT s.is_won);

    IF v_cur_stage.id IS NULL OR (v_cur_stage.is_terminal AND NOT v_cur_stage.is_won) THEN
      v_current := NULL; v_state := 'paused'; v_stages := '[]'::jsonb;
    ELSE
      v_current := v_cur_stage.id::text; v_state := CASE WHEN v_cur_stage.is_won THEN 'won' ELSE 'active' END;
    END IF;
  END IF;

  v_checklist := CASE v_industry
    WHEN 'realestate_lawyer' THEN jsonb_build_array(
      jsonb_build_object('key','client_id','label','זיהוי וייפוי כוח מהלקוח'),
      jsonb_build_object('key','docs_gathered','label','איסוף מסמכים ואסמכתאות'),
      jsonb_build_object('key','initial_review','label','בדיקה וניתוח משפטי ראשוני'),
      jsonb_build_object('key','draft_ready','label','הכנת טיוטת מסמך / כתב טענות'),
      jsonb_build_object('key','client_approval','label','אישור הלקוח לתוכן הסופי'),
      jsonb_build_object('key','final_signed','label','חתימה / הגשה סופית')
    )
    WHEN 'interior' THEN jsonb_build_array(
      jsonb_build_object('key','renderings','label','הדמיות ואישור קונספט'),
      jsonb_build_object('key','materials','label','בחירת חומרים וריהוט'),
      jsonb_build_object('key','budget_lock','label','סגירת תקציב מול הלקוח'),
      jsonb_build_object('key','execution','label','ביצוע בשטח'),
      jsonb_build_object('key','handover','label','מסירת הפרויקט')
    )
    ELSE '[]'::jsonb
  END;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'title', u.title, 'detail', u.detail, 'icon', u.icon,
           'sender', u.sender, 'created_at', u.created_at
         ) ORDER BY u.created_at DESC), '[]'::jsonb)
  INTO v_updates
  FROM (SELECT * FROM lead_tracker_updates WHERE lead_id = v_page.lead_id ORDER BY created_at DESC LIMIT 100) u;

  RETURN jsonb_build_object(
    'available', true,
    'tenant_name', v_tname,
    'lead_name', v_lead.name,
    'industry', v_industry,
    'current_stage_id', v_current,
    'progress_state', v_state,
    'won_note', v_won_note,
    'stages', v_stages,
    'checklist_template', v_checklist,
    'checklist_state', coalesce(v_lead.checklist, '{}'::jsonb),
    'updates', v_updates,
    'messaging_enabled', v_page.write_pin IS NOT NULL
  );
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public.get_public_lead_tracker(text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_public_lead_tracker(text) TO anon, authenticated;
