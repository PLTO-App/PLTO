// בדיקות אינטראקציה של הצופה של סבב 3
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'he-IL', permissions: ['clipboard-read', 'clipboard-write'] });
const p = await ctx.newPage(); const errs = [], res = [];
p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const ok = (n, c, x) => res.push((c ? 'OK   ' : 'FAIL ') + n + (x ? ' ' + x : ''));
await p.goto('file:///tmp/claude-0/s/001092284543/scratchpad/design2/viewer3.html'); await p.waitForTimeout(500);
const sub = () => p.frames().filter(f => f !== p.mainFrame());
const cls = async () => Promise.all(sub().map(async f => { try { return await f.evaluate(() => document.documentElement.className); } catch (e) { return 'ERR'; } }));
const vis = sel => p.$$eval(sel, es => es.filter(e => e.offsetParent).length);
// cmp
await p.click('nav.tabs [data-tab="cmp"]'); await p.waitForTimeout(1200);
let c = await cls(); ok('cmp: שתי מסגרות חיות, A ו-A+', c.length === 2 && c.some(x => x.includes('v-a plus')) && c.some(x => x.includes('v-a') && !x.includes('plus')), JSON.stringify(c));
await p.click('[data-stage="cmp"] [data-act="screen"][data-v="funnel"]'); await p.waitForTimeout(900);
ok('cmp: מעבר למשפך', (await cls()).every(x => x.includes('m-desktop')));
await p.click('[data-stage="cmp"] [data-act="device"][data-v="phone"]'); await p.waitForTimeout(900);
ok('cmp: מעבר לטלפון', (await cls()).every(x => x.includes('m-phone')));
await p.click('[data-stage="cmp"] [data-act="opt"][data-v="ora"]'); await p.waitForTimeout(700);
c = await cls(); ok('cmp: כתום מרוסן מדליק ora רק ב-A+', c.some(x => x.includes('plus') && x.includes('ora')) && c.filter(x => x.includes('ora')).length === 1, JSON.stringify(c));
await p.click('[data-stage="cmp"] [data-act="slot"][data-v="a"]'); await p.waitForTimeout(400);
ok('cmp: הסתרת A משאירה מסגרת אחת', await vis('[data-stage="cmp"] .vcol') === 1);
await p.click('[data-stage="cmp"] [data-act="slot"][data-v="ap"]'); await p.waitForTimeout(300);
ok('cmp: אי אפשר להסתיר את האחרונה', await vis('[data-stage="cmp"] .vcol') === 1);
// pal
await p.click('nav.tabs [data-tab="pal"]'); await p.waitForTimeout(1500);
c = await cls(); ok('pal: ברירת מחדל, שתי מסגרות (בלי כתום, עם כתום)', (await vis('[data-stage="pal"] .vcol')) === 2);
await p.click('[data-stage="pal"] [data-act="slot"][data-v="b"]'); await p.waitForTimeout(1200);
ok('pal: B מוצג כשמדליקים', (await vis('[data-stage="pal"] .vcol')) === 3);
// fonts
await p.click('nav.tabs [data-tab="fnt"]'); await p.waitForTimeout(1500);
ok('fnt: Assistant מול Heebo', (await vis('[data-stage="fnt"] .vcol')) === 2);
await p.click('[data-stage="fnt"] [data-act="slot"][data-v="rubik"]'); await p.waitForTimeout(1200);
c = await cls(); ok('fnt: Rubik נוסף', c.filter(x => x.includes('f-')).length >= 3, JSON.stringify(c.filter(x => x.includes('f-'))));
await p.click('[data-stage="fnt"] [data-act="screen"][data-v="settings"]'); await p.waitForTimeout(1200);
ok('fnt: מסך הגדרות בשלושה פונטים', (await cls()).filter(x => x.includes('f-')).length >= 3);
// topics
await p.click('nav.tabs [data-tab="topics"]'); await p.waitForTimeout(800);
const imgOk = async st => p.$$eval(`[data-stage="${st}"] img`, is => is.filter(i => i.offsetParent).map(i => i.complete && i.naturalWidth > 0));
ok('topics/look: שתי תמונות נטענו', (await imgOk('tlook')).length === 2 && (await imgOk('tlook')).every(Boolean));
for (const [sp, st, nImg, nLive] of [['settings', 'tset', 1, 1], ['lock', 'tlock', 1, 1], ['pay', 'tpay', 1, 1]]) {
  await p.click(`[data-subtab="topic:${sp}"]`); await p.waitForTimeout(1300);
  const im = await imgOk(st), live = await vis(`[data-stage="${st}"] iframe`);
  ok(`topics/${sp}: תמונה אחת נטענה וחיה אחת`, im.length === nImg && im.every(Boolean) && live === nLive, `img=${im.length} live=${live}`);
}
// נעילה אינטראקטיבית: לחיצה על ספרה
await p.click('[data-subtab="topic:lock"]'); await p.waitForTimeout(500);
const lockFrame = sub().find(f => f.url().startsWith('about:srcdoc') && true);
let filled = null;
for (const f of sub()) { try { const has = await f.evaluate(() => !!document.querySelector('.lk-pad')); if (has) { await f.click('.lk-key[data-k="3"]'); await f.click('.lk-key[data-k="7"]'); filled = await f.evaluate(() => document.querySelectorAll('.lk-dots i.f').length); break; } } catch (e) {} }
ok('נעילה: שתי ספרות ממלאות שתי נקודות', filled === 2, 'filled=' + filled);
// קופה אינטראקטיבית
await p.click('[data-subtab="topic:pay"]'); await p.waitForTimeout(500);
let sent = null;
for (const f of sub()) { try { const has = await f.evaluate(() => !!document.querySelector('.pw-plan')); if (has) { await f.click('.pw-cta[data-plan="צוות"]'); sent = await f.evaluate(() => (document.querySelector('.pw-sent') || {}).innerText || ''); break; } } catch (e) {} }
ok('קופה: לחיצה על שמרו לי מקום מציגה אישור', /צוות/.test(sent || ''), (sent || '').slice(0, 40));
// texts
await p.click('nav.tabs [data-tab="texts"]'); await p.waitForTimeout(300);
await p.click('button[data-copy="txt-plain"]'); await p.waitForTimeout(300);
const clip = await p.evaluate(() => navigator.clipboard.readText());
ok('texts: העתקה לכל הטקסטים', clip.length > 500 && clip.includes('פותחים חשבון') && !clip.includes('<bdi'), 'len=' + clip.length);
// patch / sum
await p.click('nav.tabs [data-tab="patch"]'); await p.waitForTimeout(200);
const ptxt = await p.innerText('[data-page="patch"]');
ok('patch: הטבלה מציגה 995 ו-961', ptxt.includes('995') && ptxt.includes('961') && ptxt.includes('243'));
// קישורים פנימיים
await p.click('nav.tabs [data-tab="sum3"]'); await p.waitForTimeout(200);
await p.click('[data-page="sum3"] button.lnk[data-tab="pal"]'); await p.waitForTimeout(500);
ok('קישור פנימי מעביר ללשונית פלטה', await p.evaluate(() => !document.querySelector('[data-page="pal"]').hidden && document.querySelector('nav.tabs [data-tab="pal"]').classList.contains('on')));
// טקסט אסור בצופה עצמו (למעט ציטוטים מהקוד הקיים)
const body = await p.evaluate(() => [...document.querySelectorAll('[data-page]:not([data-page="icons"]):not([data-page="brand"]):not([data-page="assets"])')].map(e => e.textContent).join('\n'));
const forb = []; for (const [n, re] of [['em-dash', /[—–]/], ['arrow', /[→←↔⇒⇐]/], ['slash-he', /[א-ת]\/[א-ת]/]]) { const m = body.match(re); if (m) forb.push(n + ':' + m[0]); }
ok('טקסט הצופה: אין מקף ארוך, חץ או סלאש בין אותיות עבריות', !forb.length, forb.join(','));
console.log(res.join('\n')); console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no console errors');
await b.close();
