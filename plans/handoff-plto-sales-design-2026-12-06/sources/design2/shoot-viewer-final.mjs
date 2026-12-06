import { mkdirSync } from 'node:fs';
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1, locale: 'he-IL' });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
await p.goto('file:///tmp/claude-0/s/001092284543/scratchpad/deliver-r2/plto-sales-round2-viewer.html'); await p.waitForTimeout(1800);
const shot = async n => { await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${n}.png`, fullPage: true }); console.log(n); };
await shot('v-today-phone');
for (const [s, d] of [['funnel', 'phone'], ['login', 'phone'], ['today', 'desktop'], ['funnel', 'desktop'], ['login', 'desktop'], ['components', ''], ['states', ''], ['identity', '']]) {
  await p.click(`[data-screen="${s}"]`); if (d) await p.click(`[data-device="${d}"]`); await shot(`v-${s}-${d || 'desk'}`);
}
for (const t of ['icons', 'brand', 'assets', 'sum']) { await p.click(`[data-tab="${t}"]`); await shot('v-tab-' + t); }
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors');
await b.close();
