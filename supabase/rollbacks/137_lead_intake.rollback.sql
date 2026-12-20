-- ביטול מיגרציה 137 (קליטת לידים). מוחק רק אובייקטים ש-137 יוצרת. בדיקה בחי ב-20.12.2026 (קריאה בלבד): אף אחד מהשמות האלה
-- לא היה קיים לפני 137, ולכן אין מה שנדרס.
-- אזהרה: מוחק גם את הנתונים בטבלאות הקליטה (מקורות, מפתחות, יומן קליטה, תפקידי שלבים, מצב אוטומציה). הלידים, הפעילויות
-- והמשימות שנוצרו נשארים. לפני הרצה בחי לוודא שאין מקור פעיל שעדיין שולח פניות.
BEGIN;
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p
           WHERE p.pronamespace = 'public'::regnamespace
             AND p.proname IN ('_intake_phone_norm','_intake_line','_intake_text','_intake_json','_intake_handoff_triggers',
                               '_intake_stage_for_role','_intake_role_of_stage','_intake_notify','_intake_issue_key',
                               'create_lead_source','rotate_lead_source_key','revoke_lead_source_key','_intake_reject','intake_lead',
                               'lead_followup_snapshot','get_followup_settings','list_followup_candidates','_intake_task_title','apply_followup_decision')
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || f.sig; END LOOP;
END $$;
DROP TABLE IF EXISTS public.lead_automation_settings, public.lead_automation_state, public.intake_stage_roles,
                     public.lead_intake_events, public.lead_source_keys, public.lead_sources;
COMMIT;
