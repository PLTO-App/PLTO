// admin.html בנייד (390px): איפה מעניקים Lifetime, ושהכפתור נגיש בכל התצוגות שמציגות חשבונות.
// (הבדיקה scripts/test-admin-lifetime.mjs בודקת את הלוגיקה בדסקטופ.) Supabase מדומה: הבדיקה לא מוכיחה את ההתנהגות החיה
// של admin_set_plan (לזה scripts/test-db-admin-lifetime.sh). כאן: הכפתור מופיע בדשבורד, ב"לקוחות פלטפורמה" וב"לקוחות SaaS" לכל חשבון
// שאינו Lifetime; בעמודת הפעולות של ה-SaaS הוא נראה בלי גלילה אופקית; שאלת האישור מציגה את שם העסק והמייל (יש כמה עסקים בשם PLTO);
// אישור שולח admin_set_plan עם lifetime ובלי תאריך, וכל התצוגות מתרעננות; ביטול לא שולח כלום.
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPABASE_MOCK } from './lib/harness.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) failures++; };
async function loadChromium() {
  try { return (await import('playwright')).chromium; } catch (_) { return (await import('/opt/node22/lib/node_modules/playwright/index.mjs')).chromium; }
}
const server = http.createServer((req, res) => {
  const file = join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  let body = readFileSync(file);
  if (file.endsWith('.html')) body = body.toString('utf8').replace(/\s+integrity="[^"]*"/g, '').replace(/\s+crossorigin="[^"]*"/g, '');
  res.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }[extname(file)] || 'application/octet-stream' });
  res.end(body);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

// כניסה כאדמין (info@plto.app) ותשובות RPC מתוך window.__tenants. admin_set_plan משנה את הנתונים כמו המסד
const MOCK = SUPABASE_MOCK
  .replace("cb('INITIAL_SESSION',null)", "cb('INITIAL_SESSION',{user:{email:'info@plto.app'}})")
  .replace('rpc: function(name,args){', `rpc: function(name,args){
    (window.__sbCalls = window.__sbCalls || []).push({fn:name,args:args});
    var T = window.__tenants || [];
    if (name === 'admin_get_accounts') return Promise.resolve({data:T.map(function(t){return {id:t.id,name:t.name,billing_email:t.billing_email,plan:t.plan,trial_ends_at:t.trial_ends_at,created_at:t.created_at};}),error:null});
    if (name === 'get_saas_tenants_admin') return Promise.resolve({data:T.map(function(t){return Object.assign({lead_count:0,task_count:0,agent_count:1,marketing_addon:false,notes:null,billing_period:null},t);}),error:null});
    if (name === 'admin_set_plan') { T.forEach(function(t){ if (t.id === args.p_tenant_id) { t.plan = args.p_plan; t.trial_ends_at = args.p_trial_ends_at; } }); return Promise.resolve({data:null,error:null}); }`);

const chromium = await loadChromium();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ locale: 'he-IL', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await ctx.route('**cdn.jsdelivr.net**supabase**', r => r.fulfill({ contentType: 'application/javascript; charset=utf-8', body: MOCK }));
await ctx.route(url => !url.href.startsWith(BASE) && !/cdn\.jsdelivr\.net/.test(url.href), r => r.abort());
await ctx.addInitScript(() => {
  const d = new Date().toISOString();
  window.__tenants = [
    { id: 'tn-plto-info', name: 'PLTO', billing_email: 'info@plto.app', plan: 'trial', trial_ends_at: '2026-12-17T19:02:59Z', created_at: d },
    { id: 'tn-plto-life', name: 'PLTO', billing_email: 'liders.crm@gmail.com', plan: 'lifetime', trial_ends_at: null, created_at: d },
    { id: 'tn-agency', name: 'הסוכנות של דקלה', billing_email: 'diklayehoshua@gmail.com', plan: 'trial', trial_ends_at: '2026-12-30T00:00:00Z', created_at: d },
  ];
});
const page = await ctx.newPage();
const errors = [], dialogs = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
let answer = true;
page.on('dialog', d => { dialogs.push(d.message()); answer ? d.accept() : d.dismiss(); });

await page.goto(BASE + '/admin.html', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app-shell', { state: 'visible', timeout: 15000 });
await page.waitForFunction(() => document.querySelectorAll('#dash-recent-tbody tr').length >= 3, null, { timeout: 10000 });

const rowOf = (tbodyId, email) => page.locator(`#${tbodyId} tr`, { hasText: email });
const starIn = (tbodyId, email) => rowOf(tbodyId, email).locator('button[onclick^="grantFreePlan"]');
const calls = () => page.evaluate(() => window.__sbCalls.filter(c => c.fn === 'admin_set_plan'));

// 1. דשבורד: הכפתור קיים לחשבון trial ולא לחשבון Lifetime
check(await starIn('dash-recent-tbody', 'info@plto.app').count() === 1, 'דשבורד: ⭐ Lifetime מופיע ליד info@plto.app (trial)');
check(await starIn('dash-recent-tbody', 'liders.crm@gmail.com').count() === 0, 'דשבורד: אין כפתור לחשבון שכבר Lifetime');
check((await page.locator('#dash-recent-tbody tr', { hasText: 'liders.crm@gmail.com' }).locator('.badge').getAttribute('class')).includes('badge-purple'), 'דשבורד: תג lifetime נצבע (לא אפור)');

// 2. לקוחות פלטפורמה
await page.click('.nav-tab:nth-child(2)');
await page.waitForSelector('#accounts-tbody tr:nth-child(3)');
check(await starIn('accounts-tbody', 'info@plto.app').count() === 1 && await starIn('accounts-tbody', 'liders.crm@gmail.com').count() === 0, 'לקוחות פלטפורמה: ⭐ Lifetime לחשבון שאינו Lifetime בלבד');

// 3. לקוחות SaaS: הכפתור נראה בתוך המסך בלי גלילה אופקית
await page.click('.nav-tab:nth-child(4)');
await page.waitForSelector('#saas-tbody tr:nth-child(3)');
const box = await starIn('saas-tbody', 'info@plto.app').boundingBox();
check(box && box.x >= 0 && box.x + box.width <= 390 && box.width > 0, 'לקוחות SaaS ב-390px: הכפתור ⭐ Lifetime בתוך המסך בלי גלילה אופקית (x=' + Math.round(box?.x) + ', רוחב ' + Math.round(box?.width) + ')');
check(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth), 'לקוחות SaaS: הדף עצמו לא גולש לרוחב');

// 4. ביטול בשאלת האישור: לא נשלח כלום
answer = false; dialogs.length = 0;
await starIn('saas-tbody', 'info@plto.app').click();
await page.waitForTimeout(200);
check(dialogs.length === 1 && dialogs[0].includes('info@plto.app') && dialogs[0].includes('PLTO'), 'שאלת האישור מציגה את שם העסק ואת המייל (info@plto.app), כי יש כמה עסקים בשם PLTO');
check((await calls()).length === 0, 'ביטול: לא נשלחה קריאה ל-admin_set_plan');

// 5. אישור: lifetime בלי תאריך סיום, לעסק הנכון בלבד, וכל התצוגות מתרעננות
answer = true;
await starIn('saas-tbody', 'info@plto.app').click();
await page.waitForFunction(() => window.__sbCalls.some(c => c.fn === 'admin_set_plan'));
await page.waitForTimeout(400);
const c = await calls();
check(c.length === 1 && c[0].args.p_tenant_id === 'tn-plto-info' && c[0].args.p_plan === 'lifetime' && c[0].args.p_trial_ends_at === null, 'אישור: admin_set_plan נשלח פעם אחת, לעסק של info@plto.app, עם lifetime ובלי תאריך סיום');
check(await starIn('saas-tbody', 'info@plto.app').count() === 0, 'אחרי ההענקה: הכפתור נעלם מטבלת ה-SaaS');
const badge = (tb) => rowOf(tb, 'info@plto.app').locator('.badge').first().textContent();
check(await badge('saas-tbody') === 'lifetime', 'טבלת ה-SaaS מציגה lifetime');
check(await badge('accounts-tbody') === 'lifetime' && await badge('dash-recent-tbody') === 'lifetime', 'לקוחות פלטפורמה והדשבורד התרעננו ל-lifetime');
check(await starIn('saas-tbody', 'diklayehoshua@gmail.com').count() === 1, 'עסקים אחרים בניסיון לא הושפעו');
check(errors.length === 0, 'אין שגיאות בדף' + (errors.length ? ': ' + errors.join(' | ') : ''));

await browser.close(); server.close();
console.log(failures ? `\n${failures} נכשלו` : '\nכל הבדיקות עברו');
process.exit(failures ? 1 : 0);
