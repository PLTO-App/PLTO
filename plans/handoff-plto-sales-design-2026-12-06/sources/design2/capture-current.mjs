// לכידת המצב הקיים של האפליקציה האמיתית (קריאה בלבד, Supabase מדומה): מסך היום, הגדרות, נעילה וקופה, בשני המראות.
import { readFileSync, mkdirSync } from 'node:fs';
const { startHarness } = await import('/home/user/PLTO/scripts/lib/harness.mjs');
const NM = '/tmp/claude-0/s/001092284543/scratchpad/design2/pkg/node_modules/@fontsource/heebo/files/';
const HE = 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F', LA = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
let faces = '';
for (const w of [400, 500, 600, 700, 800]) for (const [sub, rng] of [['hebrew', HE], ['latin', LA]])
  faces += `@font-face{font-family:'Heebo';font-style:normal;font-weight:${w};src:url(/__heebo/heebo-${sub}-${w}-normal.woff2) format('woff2');unicode-range:${rng}}\n`;
const OUT = '/tmp/claude-0/s/001092284543/scratchpad/design2/topics/current/';
const log = [];
for (const look of ['classic', 'new']) {
  for (const [dev, vw, vh] of [['phone', 390, 844], ['desktop', 1280, 800]]) {
    const h = await startHarness({ scale: 2, viewport: { width: vw, height: vh }, touch: dev === 'phone', demo: false });
    const { page, errors } = h;
    // ה-CSP של האפליקציה מתיר גופנים רק מהמקור עצמו, ולכן Heebo המקומי מוגש מכתובת של אותו מקור (לצילום בלבד)
    await h.ctx.route('**/__heebo/*', r => r.fulfill({ contentType: 'font/woff2', body: readFileSync(NM + r.request().url().split('/').pop()) }));
    // בוחרים את המראה כמו משתמש אמיתי: הבחירה נשמרת ב-localStorage והדף נטען מחדש
    await page.evaluate(l => localStorage.setItem('plto_ui', l), look); await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof App !== 'undefined' && typeof App.loginDemo === 'function', null, { timeout: 15000 });
    await page.evaluate(() => { App.loginDemo(); State.isDemo = false; });
    await page.waitForSelector('#app-shell:not(.hidden)', { timeout: 10000 });
    await page.evaluate(() => { State.isDemo = false; document.getElementById('support-fab-btn')?.classList.remove('hidden'); });
    await page.waitForTimeout(800);
    log.push(look + ' ' + dev + ' html.ux2=' + await page.evaluate(() => document.documentElement.classList.contains('ux2')));
    await page.addStyleTag({ content: faces }); await page.evaluate(() => document.fonts.ready);
    const shot = async (name, full) => {
      if (full) { const hh = await page.evaluate(() => Math.min(6000, Math.max(...[...document.querySelectorAll('.screen-body,#settings-body,.paywall-wrapper,#screen-paywall')].map(e => e.scrollHeight)) + 160)); await page.setViewportSize({ width: vw, height: Math.max(vh, hh) }); await page.waitForTimeout(250); }
      await page.screenshot({ path: `${OUT}${name}-${look}-${dev}${full ? '-full' : ''}.png` });
      if (full) await page.setViewportSize({ width: vw, height: vh });
      log.push(`${name}-${look}-${dev}${full ? '-full' : ''}`);
    };
    // 1. מסך היום (הרושם הראשון)
    await page.evaluate(() => App.go('dashboard')); await page.waitForTimeout(500); await shot('today', false);
    // 2. הגדרות
    await page.evaluate(() => { App.go('settings'); }); await page.waitForTimeout(500); await shot('settings', false);
    await page.evaluate(() => { document.querySelectorAll('#settings-body .settings-section-title').forEach(t => { const s = t.closest('.settings-section'); if (!s.classList.contains('sc-open')) t.click(); }); }); await page.waitForTimeout(400);
    await shot('settings', true);
    // 3. מסך נעילה
    await page.evaluate(() => { localStorage.setItem('plto_pin_hash', 'demo'); AppLock.lock(); }); await page.waitForTimeout(400); await shot('lock', false);
    await page.evaluate(() => { document.getElementById('screen-lock').classList.add('hidden'); localStorage.removeItem('plto_pin_hash'); });
    // 4. קופה אחרי סוף הניסיון
    await page.evaluate(() => {
      State.agent = Object.assign({}, State.agent, { email: 'someone@example.com' });
      State.tenant = Object.assign({}, State.tenant, { plan: 'trial', created_at: new Date(Date.now() - 50 * 864e5).toISOString(), trial_ends_at: new Date(Date.now() - 5 * 864e5).toISOString() });
      Billing.showPaywall();
    }); await page.waitForTimeout(500); await shot('paywall', false); await shot('paywall', true);
    if (errors.length) log.push('ERRORS ' + look + dev + ': ' + errors.join(' | '));
    await h.close();
  }
}
console.log(log.join('\n'));
