// מסך הניהול (admin.html) וחשבונות Lifetime (החלטת דוד, 10.12.2026, מיגרציה 136):
// הארכת ניסיון מוצגת רק לחשבון trial או cancelled, הכפתור ⭐ מעניק lifetime ולא premium,
// ובחלון עריכת החשבון יש lifetime ברשימה, ואפשר לשנות בו תוכנית של חשבון Lifetime (בלי נעילה, החלטת דוד).
// Supabase מדומה: הבדיקה לא מוכיחה שהמסד החי מתנהג כך (לזה scripts/test-db-admin-lifetime.sh).
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPABASE_MOCK } from './lib/harness.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) failures++; };

async function loadChromium() {
  try { return (await import('playwright')).chromium; } catch (_) {
    return (await import('/opt/node22/lib/node_modules/playwright/index.mjs')).chromium;
  }
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const file = join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  let body = readFileSync(file);
  if (file.endsWith('.html')) body = body.toString('utf8').replace(/\s+integrity="[^"]*"/g, '').replace(/\s+crossorigin="[^"]*"/g, '');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(body);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const chromium = await loadChromium();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ locale: 'he-IL', viewport: { width: 1280, height: 900 } });
await ctx.route('**cdn.jsdelivr.net**supabase**', r => r.fulfill({ contentType: 'application/javascript; charset=utf-8', body: SUPABASE_MOCK }));
await ctx.route(url => !url.href.startsWith(BASE) && !/cdn\.jsdelivr\.net/.test(url.href), r => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text().slice(0, 160)}`); });
const dialogs = [];
page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });

await page.goto(BASE + '/admin.html', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof openTenantMgmt === 'function' && typeof renderSaasTable === 'function', null, { timeout: 15000 });

const r = await page.evaluate(async () => {
  window.__sbCalls = [];
  const tenants = [
    { id: 't-life', name: 'Lifetime', plan: 'lifetime', trial_ends_at: null },
    { id: 't-trial', name: 'Trial', plan: 'trial', trial_ends_at: new Date(Date.now() + 5 * 864e5).toISOString() },
    { id: 't-cancel', name: 'Cancelled', plan: 'cancelled', trial_ends_at: null },
    { id: 't-pro', name: 'Pro', plan: 'pro', trial_ends_at: null },
    { id: 't-prem', name: 'Premium', plan: 'premium', trial_ends_at: null, billing_email: 'x@example.com' },
  ];
  allSaasTenants = tenants;
  renderSaasTable(tenants);
  const row = id => [...document.querySelectorAll('#saas-tbody tr')].find(tr => tr.innerHTML.includes(`'${id}'`));
  const hasStar = id => !!row(id).querySelector('button[onclick^="grantFreePlan"]');
  const mgmt = id => {
    openTenantMgmt(id);
    const btns = document.getElementById('mgmt-extend-btns');
    const note = document.getElementById('mgmt-extend-blocked');
    const out = { btnsShown: getComputedStyle(btns).display !== 'none', noteShown: !note.hidden && getComputedStyle(note).display !== 'none', note: note.textContent };
    closeModal('modal-tenant-mgmt');
    return out;
  };
  const stars = Object.fromEntries(tenants.map(t => [t.plan, hasStar(t.id)]));
  const m = Object.fromEntries(tenants.map(t => [t.plan, mgmt(t.id)]));

  // לחיצה על הארכה לחשבון Lifetime (אם מישהו יקרא לפונקציה ישירות): לא נשלחת קריאה למסד
  window.__sbCalls = [];
  await extendTrial('t-life', 7);
  await extendTrial('t-pro', 7);
  const extendBlockedCalls = window.__sbCalls.filter(c => c.fn === 'admin_extend_trial').length;
  await extendTrial('t-trial', 7);
  await extendTrial('t-cancel', 14);
  const extendAllowed = window.__sbCalls.filter(c => c.fn === 'admin_extend_trial').map(c => c.args.p_tenant_id);

  // הכפתור ⭐
  window.__sbCalls = [];
  await grantFreePlan('t-trial');
  const grant = window.__sbCalls.find(c => c.fn === 'admin_set_plan');

  // חלון עריכת החשבון
  const opts = [...document.querySelectorAll('#acc-plan option')].map(o => o.value);
  allAccounts = [{ id: 't-life', name: 'Lifetime', plan: 'lifetime' }, { id: 't-trial', name: 'Trial', plan: 'trial' }];
  openEditAccount('t-life');
  const lifeEdit = { value: document.getElementById('acc-plan').value, disabled: document.getElementById('acc-plan').disabled };
  window.__sbCalls = [];
  await saveAccount();
  const saveLife = window.__sbCalls.find(c => c.fn === 'admin_save_account');
  await new Promise(res => setTimeout(res, 100));
  allAccounts = [{ id: 't-life', name: 'Lifetime', plan: 'lifetime' }];
  openEditAccount('t-life');
  document.getElementById('acc-plan').value = 'pro';
  window.__sbCalls = [];
  await saveAccount();
  const changeLife = window.__sbCalls.find(c => c.fn === 'admin_save_account');
  await new Promise(res => setTimeout(res, 100));
  allAccounts = [{ id: 't-life', name: 'Lifetime', plan: 'lifetime' }, { id: 't-trial', name: 'Trial', plan: 'trial' }];
  openEditAccount('t-trial');
  const trialEdit = { value: document.getElementById('acc-plan').value, disabled: document.getElementById('acc-plan').disabled };
  openAddAccount();
  const addDisabled = document.getElementById('acc-plan').disabled;

  return {
    stars, m, extendBlockedCalls, extendAllowed,
    grant, opts, lifeEdit, saveLife, changeLife, trialEdit, addDisabled,
  };
});

check(!r.m.lifetime.btnsShown && r.m.lifetime.noteShown && r.m.lifetime.note === 'לחשבון Lifetime אין תקופת ניסיון', 'Lifetime: כפתורי ההארכה מוסתרים ומוצגת ההודעה "' + r.m.lifetime.note + '"');
for (const p of ['pro', 'premium']) check(!r.m[p].btnsShown && r.m[p].noteShown, `${p}: כפתורי ההארכה מוסתרים`);
for (const p of ['trial', 'cancelled']) check(r.m[p].btnsShown && !r.m[p].noteShown, `${p}: כפתורי ההארכה מוצגים, בלי הודעת חסימה`);
check(r.extendBlockedCalls === 0, 'קריאה ישירה להארכה לחשבון Lifetime או Pro לא נשלחת למסד');
check(JSON.stringify(r.extendAllowed) === JSON.stringify(['t-trial', 't-cancel']), 'הארכה לחשבון trial ולחשבון cancelled נשלחת למסד');
check(r.grant && r.grant.args.p_plan === 'lifetime' && r.grant.args.p_trial_ends_at === null, 'הכפתור ⭐ שולח admin_set_plan עם lifetime ובלי תאריך סיום');
check(dialogs.some(d => /Lifetime/.test(d) && /לא נחשבת כהמרה בתשלום/.test(d) && /תגמול הפניה/.test(d)), 'שאלת האישור של ⭐ מסבירה שזו גישה חינמית ולא המרה בתשלום');
check(!r.stars.lifetime && r.stars.trial && r.stars.premium, 'הכפתור ⭐ מוסתר לחשבון Lifetime ומוצג לאחרים');
check(r.opts.includes('lifetime'), 'ברשימת התוכניות בחלון עריכת החשבון יש lifetime');
check(r.lifeEdit.value === 'lifetime' && !r.lifeEdit.disabled, 'עריכת חשבון Lifetime: התוכנית מוצגת כ-lifetime והשדה לא נעול');
check(r.saveLife && r.saveLife.args.p_plan === 'lifetime', 'שמירת חשבון Lifetime שולחת lifetime (לא מורידה אותו לניסיון)');
check(r.changeLife && r.changeLife.args.p_plan === 'pro', 'אפשר לשנות תוכנית של חשבון Lifetime דרך חלון העריכה (נשלח ל-admin_save_account בלי חסימה)');
check(r.trialEdit.value === 'trial' && !r.trialEdit.disabled && !r.addDisabled, 'עריכת חשבון אחר והוספת חשבון: התוכנית פתוחה לשינוי');
check(errors.length === 0, 'אין שגיאות בדף' + (errors.length ? ': ' + errors.join(' | ') : ''));

await browser.close(); server.close();
console.log(failures ? `\n${failures} נכשלו` : '\nכל הבדיקות עברו');
process.exit(failures ? 1 : 0);
