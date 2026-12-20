// track.html: דף המעקב האישי ללקוח (מיגרציות 115, 116, 138). ה-RPC מדומה, ולכן הבדיקה לא מוכיחה שהפונקציות החיות עובדות
// (הן נבדקות בנפרד: scripts/test-db-lead-tracker.sh). היא בודקת מה הדף מציג מתשובה של השרת, ומה הוא שולח:
// לא אינדוקס, צעדים בלי ✓ שגוי לליד שלא התקדם, מצב "הושלם", קוד זיהוי בן 4 עד 6 ספרות, הודעות שגיאה, ובלי גלישה בנייד.
import { startHarness, SUPABASE_MOCK } from './lib/harness.mjs';

// הלקוח המדומה: ה-RPC עונה מ-window.__rpc (שם פונקציה -> תשובה), והקריאות נרשמות ב-window.__sbCalls
const MOCK = SUPABASE_MOCK.replace('rpc: function(name,args){',
  "rpc: function(name,args){ if (window.__rpc && window.__rpc[name]) { (window.__sbCalls = window.__sbCalls || []).push({fn:name,args:args}); var r = window.__rpc[name]; return Promise.resolve(typeof r === 'function' ? r(args) : r); }");
const { ctx, BASE, close } = await startHarness({ viewport: { width: 390, height: 844 }, demo: false, supabaseMock: MOCK });
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) failures++; };

// הדף נטען עם integrity על סקריפט ה-CDN שמוחלף במוק, ולכן מסירים אותו (כמו ב-harness לדף הראשי)
await ctx.route(/\/track\.html/, async r => {
  const res = await r.fetch();
  await r.fulfill({ response: res, body: (await res.text()).replace(/\s+integrity="[^"]*"/g, '').replace(/\s+crossorigin="anonymous"/g, '') });
});

const SLUG = 'ab12cd34ef56ab12';
const steps = (names, isWonLast = true) => names.map((n, i) => ({ id: 'step:' + i, name: n, color: '#2563EB', order_idx: i + 1, is_won: isWonLast && i === names.length - 1 }));
const NEUTRAL = ['הפנייה התקבלה', 'הפנייה בבדיקה', 'הצעה נשלחה', 'העבודה מתחילה'];
// מה שהשרת שולח: רק צעדים שכבר קרו בפועל, עד הצעד הנוכחי (ר' מיגרציה 138)
const payload = (over) => ({ available: true, tenant_name: 'PLTO', lead_name: 'דנה בדיקה', industry: 'other', current_stage_id: 'step:1', progress_state: 'active',
  stages: steps(NEUTRAL.slice(0, 2), false), checklist_template: [], checklist_state: {}, updates: [], messaging_enabled: false, ...over });

async function open(rpc, q = '?p=' + SLUG) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(r => { window.__rpc = r; }, rpc);
  await page.goto(BASE + '/track.html' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  return { page, errors };
}
const dom = (page) => page.evaluate(() => ({
  ready: document.getElementById('state-ready').classList.contains('active'),
  unavailable: document.getElementById('state-unavailable').classList.contains('active'),
  rows: [...document.querySelectorAll('.stage-row')].map(r => ({ label: r.querySelector('.stage-label').textContent, cls: r.querySelector('.stage-label').className, dot: r.querySelector('.stage-dot').className })),
  won: document.getElementById('won-banner-slot').textContent,
  anim: document.getElementById('work-anim-slot').textContent,
  compose: getComputedStyle(document.getElementById('compose-box')).display,
  pinGate: getComputedStyle(document.getElementById('compose-pin-gate')).display,
  overflow: document.scrollingElement.scrollWidth > innerWidth,
  dir: document.documentElement.dir,
  robots: document.querySelector('meta[name=robots]')?.content || '',
  referrer: document.querySelector('meta[name=referrer]')?.content || '',
  text: document.body.innerText,
}));

// 1. לא אינדוקס וללא Referer, בכל מצב
let r = await open({ get_public_lead_tracker: { data: payload(), error: null } });
let d = await dom(r.page);
check(/noindex/.test(d.robots) && /nofollow/.test(d.robots), 'meta robots: noindex, nofollow');
check(d.referrer === 'no-referrer', 'meta referrer: no-referrer (המזהה שבכתובת לא נשלח הלאה)');

// 2. צעד נוכחי: הקודמים הושלמו, הבאים ממתינים
check(d.ready && d.rows.map(x => x.label).join('|') === 'הפנייה התקבלה|הפנייה בבדיקה', 'הדף מציג בדיוק את הצעדים שהשרת שלח, ובלי "הצעה נשלחה" ו"העבודה מתחילה" לפני שקרו');
check(d.rows[0].cls.includes('done') && d.rows[1].cls.includes('current'), 'הצעד הראשון הושלם והשני נוכחי');
check(!/הצעה נשלחה|העבודה מתחילה/.test(d.text), 'הצעד של הצעה ושל תחילת עבודה לא מופיעים בטקסט הדף');
check(d.anim.includes('בטיפול') && d.won === '', 'מצב פעיל: "בטיפול" ובלי באנר הצלחה');
check(d.dir === 'rtl' && !d.overflow && r.errors.length === 0, 'RTL, בלי גלישה לרוחב ב-390px ובלי שגיאות קונסולה' + (r.errors.length ? ': ' + r.errors.join(' | ') : ''));
await r.page.close();

// 3. ליד שלא התקדם (paused): רק "הפנייה התקבלה" (זה קרה), בלי ✓ ובלי שום צעד מתקדם, והודעה ניטרלית במקום "בטיפול"
r = await open({ get_public_lead_tracker: { data: payload({ stages: steps(NEUTRAL.slice(0, 1), false), current_stage_id: 'step:0', progress_state: 'paused' }), error: null } });
d = await dom(r.page);
check(d.rows.length === 1 && d.rows[0].label === 'הפנייה התקבלה' && !d.rows[0].dot.includes('done') && !/הצעה נשלחה|העבודה מתחילה/.test(d.text), 'paused: מוצג רק "הפנייה התקבלה", בלי ✓ ובלי צעדי הצעה או תחילת עבודה');
check(d.anim.includes('הפנייה ממתינה כרגע') && !d.anim.includes('בטיפול') && d.won === '', 'paused: הודעה ניטרלית, בלי "בטיפול" ובלי באנר');
await r.page.close();

// 3ב. אין צעדים להצגה (עסק בלי מסלול ללקוח, ליד שלא התקדם): בלי כרטיס ריק
r = await open({ get_public_lead_tracker: { data: payload({ stages: [], current_stage_id: null, progress_state: 'paused' }), error: null } });
check(await r.page.evaluate(() => getComputedStyle(document.getElementById('stage-track').parentElement).display) === 'none', 'בלי צעדים: כרטיס השלבים מוסתר');
await r.page.close();

// 4. סגירה: כל ארבעת הצעדים, באנר "העבודה מתחילה" (לא "הושלם בהצלחה"), בלי אנימציית "בטיפול"
r = await open({ get_public_lead_tracker: { data: payload({ stages: steps(NEUTRAL), current_stage_id: 'step:3', progress_state: 'won', won_note: '🎉 העבודה מתחילה' }), error: null } });
d = await dom(r.page);
check(d.won.includes('העבודה מתחילה') && !d.won.includes('הושלם') && d.anim === '', 'won: באנר "העבודה מתחילה" (לא "הושלם בהצלחה"), בלי "בטיפול"');
check(d.rows.length === 4 && d.rows.slice(0, 3).every(x => x.cls.includes('done')) && d.rows[3].cls.includes('current') && d.rows[3].label === 'העבודה מתחילה', 'won: הצעדים שלפני הושלמו והאחרון הוא "העבודה מתחילה"');
await r.page.close();

// 5. תשובה בלי progress_state (גרסה ישנה של השרת): הדף ממשיך לעבוד כמו קודם
r = await open({ get_public_lead_tracker: { data: (() => { const p = payload(); delete p.progress_state; return p; })(), error: null } });
d = await dom(r.page);
check(d.ready && d.anim.includes('בטיפול') && d.rows[1].cls.includes('current'), 'תשובה בלי progress_state: התנהגות כמו קודם (תאימות לאחור)');
await r.page.close();

// 6. דף לא זמין: מזהה פגום, או שהשרת אומר שאינו זמין. בלי קריאה לשרת במזהה פגום
r = await open({ get_public_lead_tracker: { data: payload(), error: null } }, '?p=bad');
d = await dom(r.page);
const badCalls = await r.page.evaluate(() => (window.__sbCalls || []).length);
check(d.unavailable && !d.ready && badCalls === 0, 'מזהה פגום: "לא זמין" ובלי קריאה לשרת');
await r.page.close();
r = await open({ get_public_lead_tracker: { data: { available: false }, error: null } });
d = await dom(r.page);
check(d.unavailable && !d.ready, 'available:false: "לא זמין"');
await r.page.close();

// 7. כתיבת הודעה: קוד זיהוי
let replies = { get_public_lead_tracker: { data: payload({ messaging_enabled: true }), error: null }, add_lead_tracker_client_message: { data: { ok: false }, error: null } };
r = await open(replies);
d = await dom(r.page);
check(d.compose !== 'none' && d.pinGate !== 'none', 'הודעות פעילות: תיבת כתיבה ושדה קוד זיהוי');
check(await r.page.evaluate(() => document.getElementById('compose-pin-input').maxLength) === 6, 'שדה הקוד מקבל עד 6 ספרות');
const send = async (text, pin) => {
  await r.page.fill('#compose-text', text);
  if (pin !== null && await r.page.isVisible('#compose-pin-input')) await r.page.fill('#compose-pin-input', pin);
  await r.page.click('#compose-send-btn');
  await r.page.waitForTimeout(300);
  return r.page.evaluate(() => ({ msg: document.getElementById('compose-msg').textContent, calls: (window.__sbCalls || []).filter(c => c.fn === 'add_lead_tracker_client_message') }));
};
let s = await send('שלום', 'abc');
check(s.calls.length === 0 && /ספרות/.test(s.msg), 'קוד לא מספרי: הודעת שגיאה, בלי קריאה לשרת');
s = await send('שלום', '12');
check(s.calls.length === 0, 'קוד קצר מדי: בלי קריאה לשרת');
s = await send('שלום', '123456');
check(s.calls.length === 1 && s.calls[0].args.p_pin === '123456' && s.calls[0].args.p_slug === SLUG, 'קוד בן 6 ספרות נשלח לשרת עם המזהה');
check(/לא ניתן לשלוח כרגע/.test(s.msg) && !/נעול|נעילה|ניסיונות/.test(s.msg), 'דחיית שרת: הודעה גנרית, בלי לרמוז על נעילה');
await r.page.close();

// 8. קוד ישן בן 4 ספרות עדיין נשלח, ושליחה מוצלחת מרעננת את הדף ומסתירה את שדה הקוד
replies = { get_public_lead_tracker: { data: payload({ messaging_enabled: true }), error: null }, add_lead_tracker_client_message: { data: { ok: true }, error: null } };
r = await open(replies);
await r.page.fill('#compose-text', 'מתי נדבר?');
await r.page.fill('#compose-pin-input', '1234');
await r.page.click('#compose-send-btn');
await r.page.waitForTimeout(400);
const after = await r.page.evaluate(() => ({ msg: document.getElementById('compose-msg').textContent, gate: getComputedStyle(document.getElementById('compose-pin-gate')).display, pin: sessionStorage.getItem('plto_track_pin_ab12cd34ef56ab12'),
  calls: (window.__sbCalls || []).filter(c => c.fn === 'get_public_lead_tracker').length }));
check(after.msg === 'ההודעה נשלחה' && after.gate === 'none' && after.pin === '1234' && after.calls === 2, 'קוד בן 4 ספרות מתקבל; אחרי שליחה: "ההודעה נשלחה", שדה הקוד נסגר והדף מתרענן');
await r.page.close();

// 9. הודעות כבויות: אין תיבת כתיבה
r = await open({ get_public_lead_tracker: { data: payload({ messaging_enabled: false }), error: null } });
d = await dom(r.page);
check(d.compose === 'none', 'הודעות כבויות: אין תיבת כתיבה');
await r.page.close();

// 10. הודעת לקוח בפיד מסומנת "הודעה ממך", ותוכן עם HTML לא מפורש
r = await open({ get_public_lead_tracker: { data: payload({ messaging_enabled: true, updates: [{ title: '<img src=x onerror=window.__xss=1>שלום', detail: null, icon: null, sender: 'client', created_at: new Date().toISOString() }] }), error: null } });
d = await dom(r.page);
check(d.text.includes('הודעה ממך') && d.text.includes('<img src=x') && !(await r.page.evaluate(() => window.__xss)), 'הודעת לקוח: מסומנת "הודעה ממך", והתוכן מוצג כטקסט ולא מפורש כ-HTML');
await r.page.close();

await close();
console.log(failures ? `\n${failures} בדיקות נכשלו` : '\nכל הבדיקות עברו');
process.exit(failures ? 1 : 0);
