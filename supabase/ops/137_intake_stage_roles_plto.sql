-- תפקידי השלבים של עסק PLTO ב-137 (ששת השלבים: פנייה חדשה, ממתין לתשובה, נדרש בירור, הצעה שנשלחה, עסקה שנסגרה, פנייה שלא התקדמה).
-- העסק: 7fc779ef-14fa-4a5a-8feb-22b476300000, בעלים info@plto.app (נבדק בקריאה בלבד ב-20.12.2026).
-- מתי להריץ: רק אחרי ש-137 הוחלה באישור נפרד של דוד. סקריפט תפעול חד-פעמי, לא מיגרציה: הוא תלוי בנתוני עסק אחד.
-- הקליטה מזהה שלב לפי תפקיד ולא לפי שם. הסקריפט מתאים לפי שם וסדר פעם אחת, ונכשל (בלי לשנות דבר) אם מספר השלבים,
-- השמות, הסדר או הדגלים סופי/מנצח שונים. הוא לא מנחש.
-- מפתח מקור נוצר בנפרד (create_lead_source), כדי שיוצג פעם אחת ולא יישמר בקובץ.
DO $$
DECLARE
  t uuid := '7fc779ef-14fa-4a5a-8feb-22b476300000';
  n int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tenants WHERE id = t) THEN RAISE EXCEPTION 'PLTO tenant not found'; END IF;
  IF (SELECT count(*) FROM pipeline_stages WHERE tenant_id = t) <> 6 THEN RAISE EXCEPTION 'expected exactly 6 stages'; END IF;

  INSERT INTO intake_stage_roles (tenant_id, role, stage_id)
  SELECT s.tenant_id, m.role, s.id
  FROM pipeline_stages s
  JOIN (VALUES (1, 'פנייה חדשה', 'new'), (2, 'ממתין לתשובה', 'waiting'), (3, 'נדרש בירור', 'needs_info'),
               (4, 'הצעה שנשלחה', 'quote_sent'), (5, 'עסקה שנסגרה', 'won'), (6, 'פנייה שלא התקדמה', 'stalled')) AS m(idx, name, role)
    ON m.name = s.name AND m.idx = s.order_idx
  WHERE s.tenant_id = t
  ON CONFLICT (tenant_id, role) DO UPDATE SET stage_id = EXCLUDED.stage_id;

  SELECT count(*) INTO n FROM intake_stage_roles WHERE tenant_id = t;
  IF n <> 6 THEN RAISE EXCEPTION 'stage roles mapped: % of 6', n; END IF;
  -- הדגלים שהכללים נשענים עליהם: "עסקה שנסגרה" סופי ומנצח, "פנייה שלא התקדמה" סופי ולא מנצח, ושאר השלבים פתוחים
  IF NOT EXISTS (SELECT 1 FROM intake_stage_roles r JOIN pipeline_stages s ON s.id = r.stage_id WHERE r.tenant_id = t AND r.role = 'won'     AND s.is_terminal AND s.is_won)     THEN RAISE EXCEPTION 'won stage flags'; END IF;
  IF NOT EXISTS (SELECT 1 FROM intake_stage_roles r JOIN pipeline_stages s ON s.id = r.stage_id WHERE r.tenant_id = t AND r.role = 'stalled' AND s.is_terminal AND NOT s.is_won) THEN RAISE EXCEPTION 'stalled stage flags'; END IF;
  IF EXISTS (SELECT 1 FROM intake_stage_roles r JOIN pipeline_stages s ON s.id = r.stage_id WHERE r.tenant_id = t AND r.role IN ('new','waiting','needs_info','quote_sent') AND (s.is_terminal OR s.is_won)) THEN RAISE EXCEPTION 'open stage flags'; END IF;
END $$;
