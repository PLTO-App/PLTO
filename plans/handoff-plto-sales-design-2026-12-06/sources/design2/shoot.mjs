// שימוש: node shoot.mjs <out-dir> <spec...>   spec = v:s:m[:tall][:f=heebo][:o=1]   למשל a:today:phone ap:funnel:desktop:tall:f=heebo:o=1
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const [out, ...specs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errs = [];
for (const spec of specs) {
  const [v, s, m, ...ex] = spec.split(':');
  const tall = ex.includes('tall'); const extra = ex.filter(x => x.includes('=')).map(x => '&' + x).join(''); const suffix = ex.filter(x => x !== 'tall').map(x => '-' + x.replace('=', '')).join('');
  const phone = m === 'phone';
  const ctx = await browser.newContext({ viewport: { width: phone ? 390 : 1280, height: phone ? 844 : 800 }, deviceScaleFactor: Number(process.env.DSF || 2), locale: 'he-IL', isMobile: false });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(spec + ' ' + e.message));
  page.on('console', msg => { if (msg.type() === 'error') errs.push(spec + ' console: ' + msg.text()); });
  await page.goto('file:///tmp/claude-0/s/001092284543/scratchpad/design2/proto.html?v=' + v + '&s=' + s + '&m=' + m + (tall ? '&tall=1' : '') + extra);
  await page.waitForTimeout(400);
  await page.evaluate(() => document.fonts.ready);
  const name = `${v}-${s}-${m}${suffix}${tall ? '-tall' : ''}.png`;
  if (tall) { const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)); await page.setViewportSize({ width: phone ? 390 : 1280, height: h }); await page.waitForTimeout(150); }
  await page.screenshot({ path: join(out, name) });
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  console.log(name, ov.sw > ov.cw ? `OVERFLOW sw=${ov.sw} cw=${ov.cw}` : 'ok');
  await ctx.close();
}
await browser.close();
if (errs.length) console.log('ERRORS:\n' + errs.join('\n'));
