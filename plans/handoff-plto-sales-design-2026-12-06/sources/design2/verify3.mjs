// אימות סבב 3. שימוש: node verify3.mjs [v:s:m[:f=..][:o=1] ...]   בלי ארגומנטים: כל המסכים של A+ והמשתנים שלו
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let combos = process.argv.slice(2);
if (!combos.length) {
  for (const s of ['today', 'funnel']) for (const m of ['phone', 'desktop']) combos.push(`ap:${s}:${m}`);
  for (const f of ['asst', 'heebo', 'rubik']) for (const s of ['today', 'funnel', 'specimen']) for (const m of ['phone', 'desktop']) combos.push(`ap:${s}:${m}:f=${f}`);
  for (const s of ['today', 'funnel']) for (const m of ['phone', 'desktop']) combos.push(`ap:${s}:${m}:o=1`);
}
let bad = 0;
for (const spec of combos) {
  const [v, s, m, ...ex] = spec.split(':'); const phone = m === 'phone';
  const ctx = await b.newContext({ viewport: { width: phone ? 390 : 1280, height: phone ? 844 : 800 }, locale: 'he-IL' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', x => { if (x.type() === 'error') errs.push(x.text()); });
  await p.goto(`file:///tmp/claude-0/s/001092284543/scratchpad/design2/proto.html?v=${v}&s=${s}&m=${m}&tall=1${ex.map(x => '&' + x).join('')}`); await p.waitForTimeout(350);
  await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(() => {
    const txt = document.body.innerText, forb = [];
    for (const [n, re] of [['emoji', /\p{Extended_Pictographic}/u], ['arrow', /[→←↔⇒⇐]/], ['dash', /[—–]/], ['slash-he', /[א-ת]\/[א-ת]/], ['check-cross', /[✓✕✔✖]/]]) { const mm = txt.match(re); if (mm) forb.push(n + ':' + mm[0]); }
    const small = [];
    document.querySelectorAll('button,a,[role=tab],input').forEach(el => { const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) return; if (r.width < 44 || r.height < 44) small.push((el.className || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (el.getAttribute('aria-label') || el.textContent.trim().slice(0, 14))); });
    const d = document.documentElement, vw = d.clientWidth, out = [];
    document.querySelectorAll('body *').forEach(el => { if (el.closest('.ap-seg,svg')) return; const r = el.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1)) out.push((el.className && el.className.baseVal === undefined ? el.className : el.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); });
    // טקסט שנחתך בשורה אחת (אליפסיס) באלמנטים שאינם תוויות קצרות
    const font = getComputedStyle(document.body).fontFamily.split(',')[0];
    return { forb, small, out: [...new Set(out)].slice(0, 6), ov: d.scrollWidth > d.clientWidth ? d.scrollWidth + '>' + d.clientWidth : '', h: Math.max(d.scrollHeight, document.body.scrollHeight), font };
  });
  const ok = !r.forb.length && !r.ov && !errs.length && !r.out.length && (!phone || !r.small.length);
  if (!ok) bad++;
  console.log((ok ? 'OK  ' : 'FLAG') + ' ' + spec + ` h=${r.h} font=${r.font}` + (r.ov ? ' OVERFLOW ' + r.ov : '') + (r.out.length ? ' OUTSIDE ' + r.out.join('|') : '') + (r.forb.length ? ' FORBIDDEN ' + r.forb.join(',') : '') + (errs.length ? ' ERR ' + errs.join('|') : '') + (phone && r.small.length ? ' SMALL(' + r.small.length + ')' : ''));
  if (phone && r.small.length) console.log('   ' + [...new Set(r.small)].slice(0, 12).join('\n   '));
  await ctx.close();
}
await b.close(); console.log(bad ? bad + ' flagged' : 'all clean');
