-- בדיקות התנהגות למיגרציה 137, קליטת לידים (ר' scripts/test-db-lead-intake.sh). כל כשל זורק שגיאה, והריצה נעצרת.
\set ON_ERROR_STOP on
SET client_min_messages = warning;

CREATE FUNCTION pg_temp.ok(c boolean, msg text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF c IS NOT TRUE THEN RAISE EXCEPTION 'FAIL: %', msg; END IF; RAISE NOTICE 'ok: %', msg; END $$;
SET client_min_messages = notice;

CREATE TABLE public._fixture (name text PRIMARY KEY, id uuid, key text);

-- מעטפת בדיקה (כמו buildEnvelope באתר)
CREATE FUNCTION pg_temp.env(p_ref text, p_name text, p_phone text, p_extra jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('schema','plto.lead.v1','external_ref',p_ref,
    'contact', jsonb_build_object('name',p_name,'phone',p_phone,'email',NULL),
    'origin', jsonb_build_object('kind','website','page','#audit','utm_source','direct'),
    'consent', jsonb_build_object('whatsapp',false,'text',NULL,'at',NULL),
    'topic','אתר או דף נחיתה חדשים',
    'brief', jsonb_build_object('text', 'דרך הגעה: עוזר'||E'\n'||'הערכה שהוצגה: לא הוצגה'||E'\n'||'מזהה בדיקה: '||p_ref, 'missing', '["timeline"]'::jsonb,
                                'summary', '["מי: דנה, בעלת סטודיו"]'::jsonb, 'excerpt', 'שאלה: כמה זמן לוקח?',
                                'choices', '{"type":"site"}'::jsonb),
    'project', '{"v":1,"items":{"type":{"value":"site","source":"chat"}},"shown":[]}'::jsonb,
    'signals','[]'::jsonb,'received_at','2026-12-20T09:00:00Z') || p_extra
$$;

DO $$
DECLARE
  t1 uuid; t2 uuid; t3 uuid; ag uuid; r jsonb; r2 jsonb; k1 jsonb; k2 jsonb; k3 jsonb; kk1b jsonb;
  st uuid[]; roles text[] := ARRAY['new','waiting','needs_info','quote_sent','won','stalled'];
  i int; sid uuid; lid uuid; n int; before_n int; ev int; a record;
BEGIN
  INSERT INTO tenants (name, slug) VALUES ('PLTO', 'plto-test') RETURNING id INTO t1;
  INSERT INTO tenants (name, slug) VALUES ('עסק אחר', 'other-test') RETURNING id INTO t2;
  INSERT INTO tenants (name, slug) VALUES ('בלי הגדרות', 'unconfigured-test') RETURNING id INTO t3;
  INSERT INTO agent_users (tenant_id, name, email) VALUES (t1, 'דוד', 'd@test.local') RETURNING id INTO ag;
  FOREACH sid IN ARRAY ARRAY[t1, t2] LOOP
    FOR i IN 1..6 LOOP
      INSERT INTO pipeline_stages (tenant_id, name, order_idx, is_terminal, is_won) VALUES (sid, 'שלב ' || i, i, i >= 5, i = 5) RETURNING id INTO lid;
      INSERT INTO intake_stage_roles (tenant_id, role, stage_id) VALUES (sid, roles[i], lid);
    END LOOP;
  END LOOP;

  k1 := create_lead_source(t1, 'website', 'האתר של PLTO', ag, false);
  k2 := create_lead_source(t2, 'website', 'האתר של עסק אחר');
  k3 := create_lead_source(t3, 'website', 'בלי שלבים');
  INSERT INTO _fixture VALUES ('t1', t1, NULL), ('t2', t2, NULL), ('t3', t3, NULL), ('agent', ag, NULL),
    ('s1', (k1->>'source_id')::uuid, k1->>'key'), ('s2', (k2->>'source_id')::uuid, k2->>'key');

  PERFORM pg_temp.ok((k1->>'key') ~ '^pls_[0-9a-f]{8}_[0-9a-f]{64}$', 'key format');
  PERFORM pg_temp.ok(NOT EXISTS (SELECT 1 FROM lead_source_keys WHERE key_hash = substr(k1->>'key', 15) OR key_hash = k1->>'key'), 'the key itself is never stored (only a hash of the secret)');
  UPDATE lead_sources SET rate_per_minute = 600 WHERE id = (k1->>'source_id')::uuid;   -- הבדיקות עצמן רבות; קצב נבדק בנפרד על מקור אחר

  -- 1. מפתחות לא תקינים
  PERFORM pg_temp.ok(intake_lead(NULL, pg_temp.env('abcdefgh1','א','0501234567'))->>'error' = 'unauthorized', 'null key rejected');
  PERFORM pg_temp.ok(intake_lead('garbage', pg_temp.env('abcdefgh1','א','0501234567'))->>'error' = 'unauthorized', 'garbage key rejected');
  PERFORM pg_temp.ok(intake_lead('pls_' || substr(k1->>'key',5,8) || '_' || repeat('0',64), pg_temp.env('abcdefgh1','א','0501234567'))->>'error' = 'unauthorized', 'right prefix, wrong secret rejected');
  PERFORM pg_temp.ok((SELECT count(*) FROM leads) = 0 AND (SELECT count(*) FROM lead_intake_events) = 0, 'bad keys create nothing and write no events');

  -- 2. קליטה תקינה
  r := intake_lead(k1->>'key', pg_temp.env('web_0001_aaaa','דנה כהן','050-123-4567', jsonb_build_object('tenant_id', t2::text, 'contact', jsonb_build_object('name','דנה כהן','phone','050-123-4567','email','Dana@Test.COM'))));
  PERFORM pg_temp.ok(r->>'ok' = 'true' AND r->>'outcome' = 'created', 'first intake creates a lead');
  PERFORM pg_temp.ok(NOT (r ? 'lead_id') AND NOT (r::text ILIKE '%' || t1::text || '%'), 'the response carries no lead id and no tenant id');
  SELECT * INTO a FROM leads WHERE phone = '050-123-4567';
  lid := a.id;
  PERFORM pg_temp.ok(a.tenant_id = t1, 'tenant comes from the key, not from the request (a tenant_id field was ignored)');
  PERFORM pg_temp.ok(a.pipeline_stage_id = (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t1 AND role = 'new') AND a.source = 'website' AND a.agent_id = ag AND a.email = 'dana@test.com', 'lead: first stage, source website, default agent, email lower-cased');
  PERFORM pg_temp.ok(a.status = 'new' AND a.score = 50, 'lead: app defaults untouched (status new, score 50)');
  SELECT * INTO a FROM activities WHERE lead_id = lid AND type = 'lead_created';
  PERFORM pg_temp.ok(a.content LIKE '%נושא: אתר או דף נחיתה חדשים%' AND a.content LIKE '%הערכה שהוצגה%' AND a.content LIKE '%מי: דנה%' AND a.content LIKE '%שאלה: כמה זמן לוקח?%', 'activity: readable brief with topic, text, summary and excerpt');
  PERFORM pg_temp.ok(a.metadata->'project'->'items'->'type'->>'value' = 'site' AND a.metadata->'choices'->>'type' = 'site' AND a.metadata->>'actor' = 'intake' AND a.metadata->>'direction' = 'in', 'activity: structured context kept in metadata');
  PERFORM pg_temp.ok(NOT ((a.metadata - 'fp')::text LIKE '%050%' OR (a.metadata - 'fp')::text ILIKE '%dana@%'), 'activity metadata holds no phone or email (they live on the lead)');
  PERFORM pg_temp.ok((SELECT missing FROM lead_automation_state WHERE lead_id = lid) = ARRAY['timeline'], 'state: missing groups kept for the follow-up rules');
  PERFORM pg_temp.ok((SELECT count(*) FROM tasks WHERE lead_id = lid AND notes = '[auto:review_new_lead]' AND NOT done) = 1, 'one review task for the owner');
  PERFORM pg_temp.ok((SELECT count(*) FROM lead_intake_events WHERE outcome = 'created') = 1, 'one event');
  PERFORM pg_temp.ok((SELECT count(*) FROM notify_log) = 0, 'no owner email unless the source asks for it');

  -- 3. אותה בקשה שוב: אידמפוטנטי
  before_n := (SELECT count(*) FROM activities);
  r2 := intake_lead(k1->>'key', pg_temp.env('web_0001_aaaa','דנה כהן','0501234567'));
  PERFORM pg_temp.ok(r2->>'outcome' = 'duplicate' AND (SELECT count(*) FROM leads) = 1 AND (SELECT count(*) FROM activities) = before_n, 'same external_ref again: duplicate, nothing created or changed');

  -- 4. פנייה חוזרת (אותו מספר בפורמט אחר): מתמזגת, בלי לאבד מידע
  UPDATE leads SET email = 'keep@test.com' WHERE id = lid;
  r := intake_lead(k1->>'key', pg_temp.env('web_0002_bbbb','דנה כהן (שוב)','+972501234567', jsonb_build_object('consent', '{"whatsapp":true,"text":"אפשר לחזור אליי גם בהודעת וואטסאפ למספר הזה","at":"2026-12-20T09:00:00Z"}'::jsonb, 'contact', '{"name":"דנה כהן (שוב)","phone":"+972501234567","email":"other@test.com"}'::jsonb)));
  PERFORM pg_temp.ok(r->>'outcome' = 'merged' AND (SELECT count(*) FROM leads) = 1, 'same phone in another format merges into the existing lead');
  PERFORM pg_temp.ok((SELECT name FROM leads WHERE id = lid) = 'דנה כהן' AND (SELECT email FROM leads WHERE id = lid) = 'keep@test.com', 'merge never overwrites the name or an existing email');
  PERFORM pg_temp.ok((SELECT count(*) FROM activities WHERE lead_id = lid AND type = 'note' AND metadata->>'kind' = 'returning_inquiry') = 1
                     AND (SELECT count(*) FROM activities WHERE lead_id = lid AND type = 'lead_created') = 1, 'history kept: the first inquiry and the new one are both on the lead card');
  PERFORM pg_temp.ok((SELECT inquiries FROM lead_automation_state WHERE lead_id = lid) = 2 AND (SELECT consent_whatsapp FROM lead_automation_state WHERE lead_id = lid), 'state: inquiry counter and WhatsApp consent (set only by the visitor tick)');
  PERFORM pg_temp.ok((SELECT count(*) FROM tasks WHERE lead_id = lid AND notes = '[auto:returning_inquiry]') = 1, 'one task for the returning inquiry');
  r := intake_lead(k1->>'key', pg_temp.env('web_0003_cccc','דנה','050 123 4567'));
  PERFORM pg_temp.ok((SELECT count(*) FROM tasks WHERE lead_id = lid AND notes = '[auto:returning_inquiry]') = 1, 'a third inquiry does not pile up more open tasks');
  PERFORM pg_temp.ok((SELECT consent_whatsapp FROM lead_automation_state WHERE lead_id = lid), 'a later inquiry without a tick does not remove an earlier consent');

  -- 5. בידוד בין עסקים: אותו טלפון בעסק אחר = ליד נפרד
  r := intake_lead(k2->>'key', pg_temp.env('web_0001_aaaa','דנה כהן','0501234567'));
  PERFORM pg_temp.ok(r->>'outcome' = 'created' AND (SELECT count(DISTINCT tenant_id) FROM leads) = 2 AND (SELECT tenant_id FROM leads WHERE id = lid) = t1, 'same phone and same ref in ANOTHER business is a separate lead (refs are per source)');

  -- 6. ליד "לא נסגר" שחוזר: ליד חדש עם הפניה לקודם
  INSERT INTO leads (tenant_id, pipeline_stage_id, name, phone, status, source) VALUES (t1, (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t1 AND role='new'), 'אבי', '0521110000', 'closed_lost', 'other') RETURNING id INTO sid;
  r := intake_lead(k1->>'key', pg_temp.env('web_0004_dddd','אבי','052-111-0000'));
  PERFORM pg_temp.ok(r->>'outcome' = 'created' AND (SELECT act.metadata->>'previous_lead_id' FROM leads l JOIN activities act ON act.lead_id = l.id AND act.type = 'lead_created' WHERE l.phone = '052-111-0000') = sid::text, 'a lead closed as lost that returns becomes a new visible lead pointing at the old one');

  -- 7. שלבים: stalled חוזר ל"חדש", won לא זז
  INSERT INTO leads (tenant_id, pipeline_stage_id, name, phone, source) VALUES (t1, (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t1 AND role='stalled'), 'גל', '0531110000', 'other') RETURNING id INTO sid;
  r := intake_lead(k1->>'key', pg_temp.env('web_0005_eeee','גל','0531110000'));
  PERFORM pg_temp.ok(r->>'outcome' = 'merged' AND (SELECT role FROM intake_stage_roles WHERE stage_id = (SELECT pipeline_stage_id FROM leads WHERE id = sid)) = 'new', 'a lead marked "not progressing" returns to "new" on a returning inquiry');
  PERFORM pg_temp.ok((SELECT count(*) FROM activities WHERE lead_id = sid AND type = 'stage_change') = 1, 'the existing trigger logged that stage change');
  -- 7ב. לקוח עם עסקה שנסגרה: הכרטיס הישן לא משתנה (שלב, הערות, היסטוריה), ונפתח כרטיס חדש עם הפניה אליו
  INSERT INTO leads (tenant_id, pipeline_stage_id, name, phone, source, notes) VALUES (t1, (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t1 AND role='won'), 'נוי', '0541119999', 'other', 'עסקה מ-2026') RETURNING id INTO sid;
  INSERT INTO activities (tenant_id, lead_id, type, content) VALUES (t1, sid, 'note', 'היסטוריה קיימת');
  DECLARE
    old_stage uuid := (SELECT pipeline_stage_id FROM leads WHERE id = sid);
    old_acts int := (SELECT count(*) FROM activities WHERE lead_id = sid);
    newid uuid;
  BEGIN
    r := intake_lead(k1->>'key', pg_temp.env('web_0006_ffff','נוי','0541119999'));
    SELECT id INTO newid FROM leads WHERE phone = '0541119999' AND id <> sid;
    PERFORM pg_temp.ok(r->>'outcome' = 'created' AND newid IS NOT NULL, 'a customer with a closed deal opens a NEW card (a new project), not a merge into the won deal');
    PERFORM pg_temp.ok((SELECT pipeline_stage_id FROM leads WHERE id = sid) = old_stage AND (SELECT notes FROM leads WHERE id = sid) = 'עסקה מ-2026' AND (SELECT name FROM leads WHERE id = sid) = 'נוי', 'the closed deal card is untouched: stage, notes and name unchanged');
    PERFORM pg_temp.ok((SELECT count(*) FROM activities WHERE lead_id = sid) = old_acts + 1 AND (SELECT count(*) FROM activities WHERE lead_id = sid AND metadata->>'kind' = 'customer_new_project' AND metadata->>'new_lead_id' = newid::text) = 1, 'the old card only gains one appended pointer note; none of its history is changed or removed');
    PERFORM pg_temp.ok((SELECT act.metadata->>'previous_lead_id' FROM activities act WHERE act.lead_id = newid AND act.type = 'lead_created') = sid::text AND (SELECT act.metadata->>'previous_kind' FROM activities act WHERE act.lead_id = newid AND act.type = 'lead_created') = 'won', 'the new card points at the closed deal and says it was won');
    PERFORM pg_temp.ok((SELECT priority FROM tasks WHERE lead_id = newid AND notes = '[auto:existing_customer]') = 'high' AND (SELECT count(*) FROM tasks WHERE lead_id = sid) = 0, 'a high-priority task is on the new card; none is added to the closed deal');
    -- פנייה נוספת מאותו לקוח: ממשיכה את הכרטיס החדש (הפתוח), לא את העסקה הסגורה
    r := intake_lead(k1->>'key', pg_temp.env('web_0006_gggg','נוי','054-111-9999'));
    PERFORM pg_temp.ok(r->>'outcome' = 'merged' AND (SELECT count(*) FROM leads WHERE phone = '0541119999') = 2 AND (SELECT count(*) FROM activities WHERE lead_id = newid AND metadata->>'kind' = 'returning_inquiry') = 1, 'the next inquiry continues the open new card, never the closed deal');
  END;

  -- 7ג. בקשה כפולה לפי תוכן: אותו תוכן, מזהה אחר (ניסיון חוזר), בתוך 10 דקות: כפילות, לא נכתב דבר לכרטיס
  INSERT INTO leads (tenant_id, pipeline_stage_id, name, phone, source) VALUES (t1, (SELECT stage_id FROM intake_stage_roles WHERE tenant_id = t1 AND role='waiting'), 'ליאור', '0567770000', 'other') RETURNING id INTO sid;
  DECLARE n0 int; inq0 int; same jsonb;
  BEGIN
    same := pg_temp.env('web_0008_dup1','ליאור','0567770000');
    r := intake_lead(k1->>'key', same);
    PERFORM pg_temp.ok(r->>'outcome' = 'merged', 'a first inquiry on an open lead is a continuation');
    n0 := (SELECT count(*) FROM activities WHERE lead_id = sid);
    inq0 := (SELECT inquiries FROM lead_automation_state WHERE lead_id = sid);
    -- אותו תוכן בדיוק, מזהה בקשה חדש (למשל שליחה חוזרת אחרי כשל רשת)
    r := intake_lead(k1->>'key', jsonb_set(same, '{external_ref}', '"web_0008_dup2"'));
    PERFORM pg_temp.ok(r->>'outcome' = 'duplicate' AND (SELECT count(*) FROM activities WHERE lead_id = sid) = n0, 'same content with a new request id within 10 minutes is a duplicate: nothing is written to the card');
    PERFORM pg_temp.ok((SELECT inquiries FROM lead_automation_state WHERE lead_id = sid) = inq0, 'a content duplicate does not inflate the inquiry counter');
    -- אותו תוכן אחרי יותר מ-10 דקות הוא פנייה חוזרת אמיתית
    UPDATE activities SET created_at = now() - interval '11 minutes' WHERE lead_id = sid AND metadata ? 'fp';
    r := intake_lead(k1->>'key', jsonb_set(same, '{external_ref}', '"web_0008_dup3"'));
    PERFORM pg_temp.ok(r->>'outcome' = 'merged', 'the same content after the window is a real returning inquiry');
    -- נושא שונה: ממשיכים את הכרטיס, אבל המשימה מבקשת לבדוק אם לפצל
    r := intake_lead(k1->>'key', pg_temp.env('web_0008_new4','ליאור','0567770000', '{"topic":"מערכת לניהול לידים"}'::jsonb));
    PERFORM pg_temp.ok(r->>'outcome' = 'merged' AND (SELECT count(*) FROM activities WHERE lead_id = sid AND (metadata->>'topic_changed')::boolean) = 1
                       AND (SELECT priority FROM tasks WHERE lead_id = sid AND done = false AND notes = '[auto:returning_inquiry]') = 'high'
                       AND (SELECT title FROM tasks WHERE lead_id = sid AND done = false AND notes = '[auto:returning_inquiry]') LIKE 'פנייה חוזרת בנושא אחר%', 'a different topic on an open lead is flagged for the owner to decide whether to split it');
  END;

  -- 7ד. תוכן ארוך: בכרטיס רק ההתחלה (בפסקה אחת), והמלא נשמר ב-metadata. אין אובדן מידע
  DECLARE long_txt text := repeat('שורה ארוכה מאוד של הקשר. ', 300); lid2 uuid;
  BEGIN
    r := intake_lead(k1->>'key', pg_temp.env('web_0009_long','אורי','0578880000', jsonb_build_object('brief', jsonb_build_object('text', long_txt, 'missing', '[]'::jsonb, 'summary', '[]'::jsonb, 'excerpt', ''))));
    SELECT id INTO lid2 FROM leads WHERE phone = '0578880000';
    PERFORM pg_temp.ok(r->>'outcome' = 'created' AND (SELECT length(content) FROM activities WHERE lead_id = lid2 AND type = 'lead_created') <= 2600, 'a long inquiry shows only its beginning in the card text');
    PERFORM pg_temp.ok((SELECT length(metadata->>'content_full') FROM activities WHERE lead_id = lid2 AND type = 'lead_created') > 2600, 'the full text is kept in the activity metadata, nothing is lost');
  END;

  -- 8. שאלות ל-handoff
  r := intake_lead(k1->>'key', pg_temp.env('web_0007_gggg','רון','0551110000', '{"signals":["online_store","asked_for_human"]}'::jsonb));
  SELECT id INTO sid FROM leads WHERE phone = '0551110000';
  PERFORM pg_temp.ok((SELECT priority FROM tasks WHERE lead_id = sid) = 'high' AND (SELECT notes FROM tasks WHERE lead_id = sid) = '[auto:handoff]' AND (SELECT flags FROM lead_automation_state WHERE lead_id = sid) @> ARRAY['online_store'], 'signals from the assistant: high-priority handoff task and flags stored');

  -- 9. דחיות
  before_n := (SELECT count(*) FROM leads);
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('web_0008_hhhh','א','0501234567') || '{"schema":"other"}')->>'error' = 'bad_schema', 'wrong schema rejected');
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('x','א','0501234567'))->>'error' = 'bad_ref', 'short ref rejected');
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('web_0009_iiii','   ','0501234567'))->>'error' = 'bad_name', 'blank name rejected');
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('web_0010_jjjj','א','12345'))->>'error' = 'bad_phone', 'short phone rejected');
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('web_0011_kkkk','א','0501234567', '{"origin":{"kind":"meta"}}'::jsonb))->>'error' = 'bad_kind', 'a website key cannot post as another kind');
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('web_0012_llll','א','0501234567', '{"signals":["make_me_admin"]}'::jsonb))->>'error' = 'bad_signals', 'unknown signal rejected');
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('web_0013_mmmm','א','0501234567', jsonb_build_object('brief', jsonb_build_object('text', repeat('א', 70000)))))->>'error' = 'too_large', 'oversized envelope rejected');
  PERFORM pg_temp.ok(intake_lead(k1->>'key', '[1,2]'::jsonb)->>'error' = 'bad_schema', 'non-object body rejected');
  PERFORM pg_temp.ok((SELECT count(*) FROM leads) = before_n, 'rejections create no lead');
  PERFORM pg_temp.ok((SELECT count(*) FROM lead_intake_events WHERE outcome = 'rejected') >= 7, 'rejections are logged with a code');
  PERFORM pg_temp.ok(NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'lead_intake_events' AND column_name IN ('name','phone','email','content','message','body','payload')), 'the intake log has no column that could hold personal data');

  -- 10. טקסט נקי
  r := intake_lead(k1->>'key', pg_temp.env('web_0014_nnnn', 'גיא' || chr(8238) || E'\x07' || '  כהן', '0561110000'));
  SELECT name INTO a FROM leads WHERE phone = '0561110000';
  PERFORM pg_temp.ok(a.name = 'גיא כהן', 'control and bidi-override characters are stripped from the name');

  -- 11. עסק בלי שלב "פנייה חדשה"
  PERFORM pg_temp.ok(intake_lead((SELECT key FROM _fixture WHERE name = 's2'), pg_temp.env('web_0099_zzzz','א','0501119999'))->>'ok' = 'true', 'second business with its own roles works');
  UPDATE lead_sources SET status = 'active' WHERE tenant_id = t3;
  PERFORM pg_temp.ok(intake_lead(k3->>'key', pg_temp.env('web_0015_oooo','א','0501234567'))->>'error' = 'not_configured', 'a business with no "new" stage is refused, not guessed');

  -- 12. מפתחות: סבב וביטול
  kk1b := rotate_lead_source_key((k1->>'source_id')::uuid);
  PERFORM pg_temp.ok(intake_lead(kk1b->>'key', pg_temp.env('web_0016_pppp','טל','0571110000'))->>'ok' = 'true' AND intake_lead(k1->>'key', pg_temp.env('web_0017_qqqq','טל','0571110000'))->>'ok' = 'true', 'rotation: old and new key both work during the switch');
  PERFORM revoke_lead_source_key(substr(k1->>'key', 5, 8));
  PERFORM pg_temp.ok(intake_lead(k1->>'key', pg_temp.env('web_0018_rrrr','טל','0571110000'))->>'error' = 'unauthorized' AND intake_lead(kk1b->>'key', pg_temp.env('web_0019_ssss','טל','0571110000'))->>'ok' = 'true', 'revoked key stops, the new key keeps working');
  UPDATE lead_sources SET status = 'paused' WHERE id = (k1->>'source_id')::uuid;
  PERFORM pg_temp.ok(intake_lead(kk1b->>'key', pg_temp.env('web_0020_tttt','טל','0571110000'))->>'error' = 'unauthorized', 'a paused source is refused with the same answer as a bad key');
  UPDATE lead_sources SET status = 'active' WHERE id = (k1->>'source_id')::uuid;

  -- 13. קצב
  UPDATE lead_sources SET rate_per_minute = 3 WHERE id = (k2->>'source_id')::uuid;
  n := 0;
  FOR i IN 1..8 LOOP
    r := intake_lead(k2->>'key', pg_temp.env('rate_' || i || '_uuuu','ק','0581110000'));
    IF r->>'error' = 'rate_limited' THEN n := n + 1; END IF;
  END LOOP;
  PERFORM pg_temp.ok(n >= 4, 'per-source rate limit stops a burst (' || n || ' of 8 refused)');
  UPDATE lead_sources SET rate_per_minute = 30 WHERE id = (k2->>'source_id')::uuid;

  -- 14. התראה במייל: רק כשהמקור ביקש, בלי טלפון, עם הדרת HTML
  UPDATE lead_sources SET notify_owner = true WHERE id = (kk1b->>'source_id')::uuid;
  r := intake_lead(kk1b->>'key', pg_temp.env('web_0021_vvvv','<b>x</b> דני','0591110000'));
  PERFORM pg_temp.ok((SELECT count(*) FROM notify_log) = 1 AND (SELECT body FROM notify_log) NOT LIKE '%059%' AND (SELECT body FROM notify_log) LIKE '%&lt;b&gt;%', 'owner email: only on request, escaped, no phone number');
  INSERT INTO _fixture VALUES ('s1b', (kk1b->>'source_id')::uuid, kk1b->>'key');
END
$$;

-- 15. הטבלאות הקיימות לא השתנו (עמודות ואילוצים)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM (SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('leads','activities','tasks','pipeline_stages','tenants','agent_users')
             EXCEPT SELECT * FROM public._before_cols) x) THEN RAISE EXCEPTION 'FAIL: migration 137 changed the columns of an existing table'; END IF;
  IF EXISTS (SELECT 1 FROM (SELECT * FROM public._before_cols EXCEPT SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('leads','activities','tasks','pipeline_stages','tenants','agent_users')) x) THEN RAISE EXCEPTION 'FAIL: migration 137 removed a column'; END IF;
  IF EXISTS (SELECT 1 FROM (SELECT conrelid::regclass::text AS tbl, conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid IN ('public.leads'::regclass,'public.activities'::regclass,'public.tasks'::regclass,'public.pipeline_stages'::regclass)
             EXCEPT SELECT * FROM public._before_checks) x) THEN RAISE EXCEPTION 'FAIL: migration 137 changed a constraint of an existing table'; END IF;
  RAISE NOTICE 'ok: existing tables untouched (columns and constraints identical to before 137)';
END $$;

-- 16. הרשאות: אין גישה ל-anon ול-authenticated, יש ל-service_role
DO $$
DECLARE t text; f text; r text;
BEGIN
  FOREACH t IN ARRAY ARRAY['lead_sources','lead_source_keys','lead_intake_events','intake_stage_roles','lead_automation_state','lead_automation_settings'] LOOP
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF has_table_privilege(r, 'public.' || t, 'SELECT') OR has_table_privilege(r, 'public.' || t, 'INSERT') OR has_table_privilege(r, 'public.' || t, 'UPDATE') OR has_table_privilege(r, 'public.' || t, 'DELETE') THEN
        RAISE EXCEPTION 'FAIL: % has direct privileges on %', r, t; END IF;
    END LOOP;
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = ('public.' || t)::regclass) OR EXISTS (SELECT 1 FROM pg_policy WHERE polrelid = ('public.' || t)::regclass) THEN
      RAISE EXCEPTION 'FAIL: % must have RLS on and no policies', t; END IF;
  END LOOP;
  FOREACH f IN ARRAY ARRAY['intake_lead(text,jsonb)','create_lead_source(uuid,text,text,uuid,boolean)','rotate_lead_source_key(uuid)','revoke_lead_source_key(text)','lead_followup_snapshot(uuid)','apply_followup_decision(uuid,jsonb)','get_followup_settings(uuid)','list_followup_candidates(integer)'] LOOP
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF has_function_privilege(r, 'public.' || f, 'EXECUTE') THEN RAISE EXCEPTION 'FAIL: % can execute %', r, f; END IF;
    END LOOP;
    IF NOT has_function_privilege('service_role', 'public.' || f, 'EXECUTE') THEN RAISE EXCEPTION 'FAIL: service_role cannot execute %', f; END IF;
  END LOOP;
  RAISE NOTICE 'ok: new tables are RPC-only (RLS on, no policies, no anon/authenticated privileges); functions are service_role only';
END $$;

-- 17. הרשימה של סיבות ההעברה זהה לזו שבקוד הכללים (באתר plto.app נבדק גם מול sales/followup-rules.js)
\echo SQL tests passed
