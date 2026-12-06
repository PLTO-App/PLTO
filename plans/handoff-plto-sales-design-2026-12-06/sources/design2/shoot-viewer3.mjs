// צילום ובדיקת הצופה של סבב 3. שימוש: node shoot-viewer3.mjs <outdir> [width]
import { mkdirSync } from 'node:fs';
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const out = process.argv[2] || 'viewer3-shots', W = +(process.argv[3] || 1440);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await (await b.newContext({ viewport: { width: W, height: 900 }, locale: 'he-IL' })).newPage();
const errs = [];
p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p.goto('file:///tmp/claude-0/s/001092284543/scratchpad/design2/viewer3.html');
await p.waitForTimeout(600);
const tabs = await p.$$eval('nav.tabs button', bs => bs.map(x => x.dataset.tab));
const rep = [];
for (const t of tabs) {
  await p.click(`nav.tabs button[data-tab="${t}"]`); await p.waitForTimeout(1400);
  const r = await p.evaluate(() => {
    const d = document.documentElement, vis = [...document.querySelectorAll('[data-page]')].filter(x => !x.hidden);
    const frames = [...vis[0].querySelectorAll('.stage-box .vcol')].filter(c => c.offsetParent);
    return { vw: d.clientWidth, sw: d.scrollWidth, pages: vis.length, frames: frames.length, sizes: frames.map(c => { const f = c.querySelector('.vframe'); return Math.round(f.getBoundingClientRect().width) + 'x' + Math.round(f.getBoundingClientRect().height); }) };
  });
  rep.push(t + ' ' + JSON.stringify(r) + (r.sw > r.vw ? ' OVERFLOW' : ''));
  await p.screenshot({ path: `${out}/${t}.png`, fullPage: true });
}
console.log(rep.join('\n')); console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no console errors');
await b.close();
