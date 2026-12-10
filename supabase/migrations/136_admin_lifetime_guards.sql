-- 136: הגנה על חשבונות Lifetime בכלי הניהול (החלטת דוד, 10.12.2026)
--
-- מדיניות הניסיון של PLTO Sales: חשבון Lifetime פתוח ללא הגבלת זמן, והארכת ניסיון ידנית
-- מותרת רק לחשבון בתוכנית 'trial' או 'cancelled'.
--
-- עד עכשיו admin_extend_trial קבעה plan = 'trial' בכל קריאה, בלי לבדוק את התוכנית הנוכחית.
-- הארכה לחשבון lifetime (או לחשבון בתשלום) הייתה מורידה אותו לניסיון עם תאריך סיום.
--
-- השינוי: גוף הפונקציה זהה לגרסה החיה (130, בדיקת מנהל לפי _is_plto_admin) ונוספו לו:
--   * חשבון שלא קיים: שגיאה 'tenant not found'
--   * מספר ימים לא חיובי: שגיאה 'invalid days' (היום מספר שלילי היה מקצר ניסיון)
--   * חשבון בתוכנית שאינה 'trial' או 'cancelled': שגיאה 'trial_extension_not_allowed' (lifetime כלול)
-- אותה חתימה, אותן הרשאות. אין שינוי בנתונים, בטריגרים או בפונקציות אחרות.
--
-- הענקת Lifetime (admin_set_plan עם 'lifetime') לא מפעילה את referral_conversion_reward_trg,
-- כי הטריגר מוגבל למעבר מ-'trial' ל-'basic'/'pro'/'premium'. לכן אין שינוי בטריגר.
--
-- ביטול: להריץ את הגרסה מ-130 (הגוף של 044 עם _is_plto_admin במקום רשימת המיילים).

CREATE OR REPLACE FUNCTION public.admin_extend_trial(p_tenant_id uuid, p_days integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  v_caller text := auth.email();
  v_plan   text;
BEGIN
  IF NOT public._is_plto_admin() THEN
    RAISE EXCEPTION 'admin access required';
  END IF;
  IF p_days IS NULL OR p_days <= 0 THEN
    RAISE EXCEPTION 'invalid days';
  END IF;

  SELECT plan INTO v_plan FROM tenants WHERE id = p_tenant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tenant not found';
  END IF;
  IF v_plan IS DISTINCT FROM 'trial' AND v_plan IS DISTINCT FROM 'cancelled' THEN
    RAISE EXCEPTION 'trial_extension_not_allowed';
  END IF;

  UPDATE tenants
  SET trial_ends_at = GREATEST(COALESCE(trial_ends_at, now()), now()) + (p_days || ' days')::interval,
      plan = 'trial'
  WHERE id = p_tenant_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_extend_trial(uuid, integer) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.admin_extend_trial(uuid, integer) TO authenticated;
