const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const combos = [];
for (const v of ['a', 'b']) { for (const s of ['today', 'funnel', 'login']) { combos.push([v, s, 'phone']); combos.push([v, s, 'desktop']); } for (const s of ['components', 'states', 'identity']) combos.push([v, s, 'desktop']); }
let bad = 0;
for (const [v, s, m] of combos) {
  const phone = m === 'phone';
  const ctx = await b.newContext({ viewport: { width: phone ? 390 : 1280, height: phone ? 844 : 800 }, locale: 'he-IL' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', x => { if (x.type() === 'error') errs.push(x.text()); });
  await p.goto(`file:///tmp/claude-0/s/001092284543/scratchpad/design2/proto.html?v=${v}&s=${s}&m=${m}&tall=1`); await p.waitForTimeout(350);
  const r = await p.evaluate(() => {
    const txt = document.body.innerText;
    const forb = [];
    for (const [n, re] of [['emoji', /\p{Extended_Pictographic}/u], ['arrow', /[→←↔⇒⇐]/], ['dash', /[—–]/], ['slash-he', /[א-ת]\/[א-ת]/], ['check-cross', /[✓✕✔✖]/]]) { const m = txt.match(re); if (m) forb.push(n + ':' + m[0]); }
    const small = [];
    document.querySelectorAll('button,a,[role=tab],input').forEach(el => { const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) return; if (r.width < 44 || r.height < 44) small.push((el.className || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (el.getAttribute('aria-label') || el.textContent.trim().slice(0, 14))); });
    const d = document.documentElement;
    return { forb, small, ov: d.scrollWidth > d.clientWidth ? d.scrollWidth + '>' + d.clientWidth : '', h: Math.max(d.scrollHeight, document.body.scrollHeight) };
  });
  const tag = `${v}:${s}:${m}`;
  const ok = !r.forb.length && !r.ov && !errs.length && (!phone || !r.small.length);
  if (!ok) bad++;
  console.log((ok ? 'OK  ' : 'FLAG') + ' ' + tag + (r.ov ? ' OVERFLOW ' + r.ov : '') + (r.forb.length ? ' FORBIDDEN ' + r.forb.join(',') : '') + (errs.length ? ' ERR ' + errs.join('|') : '') + (phone && r.small.length ? ' SMALL(' + r.small.length + ')' : ''));
  if (phone && r.small.length) console.log('   ' + [...new Set(r.small)].slice(0, 12).join('\n   '));
  await ctx.close();
}
await b.close(); console.log(bad ? bad + ' flagged' : 'all clean');
