-- ביטול מיגרציה 138: מחזיר את שלוש הפונקציות לגרסאות של מיגרציה 116 (הועתקו מ-116 כלשונן) ומוחק את טבלת הניסיונות.
-- אחרי הביטול: הלקוח שוב רואה את כל שלבי העסק, קוד הזיהוי חוזר ל-4 ספרות בלי הגבלת ניסיונות, והודעת לקוח לא יוצרת פעילות או משימה.
-- קודים בני 6 ספרות שכבר נוצרו נשארים תקפים (ההשוואה היא טקסט), אבל הדף הישן בודק 4 ספרות בלבד: לחדש את הקוד בכל דף פעיל.
BEGIN;
CREATE OR REPLACE FUNCTION public.set_lead_tracker_write_pin(p_lead_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $fn$
DECLARE
  v_tenant_id uuid := get_my_tenant_id();
  v_pin       text;
  v_updated   int;
BEGIN
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'no tenant for current user'; END IF;

  v_pin := lpad((floor(random() * 10000))::int::text, 4, '0');

  UPDATE client_pages SET write_pin = v_pin, updated_at = now()
  WHERE tenant_id = v_tenant_id AND page_type = 'lead_tracker' AND lead_id = p_lead_id;
  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated = 0 THEN
    RAISE EXCEPTION 'tracker link not found, create it first';
  END IF;

  RETURN jsonb_build_object('pin', v_pin);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.add_lead_tracker_client_message(
  p_slug text, p_message text, p_pin text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $fn$
DECLARE
  v_page  client_pages%ROWTYPE;
BEGIN
  SELECT * INTO v_page FROM client_pages
  WHERE slug = p_slug AND page_type = 'lead_tracker' AND status = 'published';

  IF NOT FOUND
     OR NOT public.public_page_tenant_active(v_page.tenant_id)
     OR v_page.write_pin IS NULL
     OR v_page.write_pin IS DISTINCT FROM p_pin
     OR coalesce(trim(p_message), '') = ''
  THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  IF (SELECT count(*) FROM lead_tracker_updates u
      WHERE u.lead_id = v_page.lead_id AND u.sender = 'client'
        AND u.created_at > now() - interval '24 hours') >= 20 THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  INSERT INTO lead_tracker_updates (tenant_id, lead_id, title, sender)
  VALUES (v_page.tenant_id, v_page.lead_id, left(trim(p_message), 500), 'client');

  RETURN jsonb_build_object('ok', true);
END;
$fn$;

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

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', s.id, 'name', s.name, 'color', s.color,
           'order_idx', s.order_idx, 'is_won', s.is_won
         ) ORDER BY s.order_idx), '[]'::jsonb)
  INTO v_stages
  FROM pipeline_stages s
  WHERE s.tenant_id = v_page.tenant_id;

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
  FROM lead_tracker_updates u
  WHERE u.lead_id = v_page.lead_id
  LIMIT 100;

  RETURN jsonb_build_object(
    'available', true,
    'tenant_name', v_tname,
    'lead_name', v_lead.name,
    'industry', v_industry,
    'current_stage_id', v_lead.pipeline_stage_id,
    'stages', v_stages,
    'checklist_template', v_checklist,
    'checklist_state', coalesce(v_lead.checklist, '{}'::jsonb),
    'updates', v_updates,
    'messaging_enabled', v_page.write_pin IS NOT NULL
  );
END;
$fn$;

DROP TABLE IF EXISTS public.lead_tracker_pin_attempts;
COMMIT;
