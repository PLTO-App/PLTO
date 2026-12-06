import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const R = '/tmp/claude-0/s/001092284543/scratchpad/design2/';
const NM = R + 'pkg/node_modules/';
const rd = f => readFileSync(R + f, 'utf-8');
const b64 = f => readFileSync(f).toString('base64');
// --- ספרייט Lucide
const ICONS = rd('src/icons.txt').split(/\s+/).filter(Boolean);
let sprite = '', missing = [];
for (const n of ICONS) {
  const f = NM + 'lucide-static/icons/' + n + '.svg';
  if (!existsSync(f)) { missing.push(n); continue; }
  const svg = readFileSync(f, 'utf-8');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  sprite += `<symbol id="i-${n}" viewBox="0 0 24 24">${inner}</symbol>`;
}
if (missing.length) console.log('MISSING ICONS:', missing.join(' '));
// --- פונטים (מוטמעים, כדי שהקובץ יעבוד גם בלי רשת)
const HE = 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F';
const LA = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
function faces(fam, pkg, weights) {
  let css = '';
  for (const w of weights) for (const [sub, rng] of [['hebrew', HE], ['latin', LA]]) {
    const f = `${NM}@fontsource/${pkg}/files/${pkg}-${sub}-${w}-normal.woff2`;
    css += `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(f)}) format('woff2');unicode-range:${rng}}\n`;
  }
  return css;
}
const fonts = faces('AsstHe', 'assistant', [400, 500, 600, 700, 800]) + faces('RubikHe', 'rubik', [400, 500, 600, 700, 800]) + faces('HeeboHe', 'heebo', [400, 500, 600, 700, 800]);
const assets = { logo: 'data:image/webp;base64,' + b64('/tmp/claude-0/s/001092284543/scratchpad/brand/official-assets/assets_images_studio_plto-logo.webp') };
const js = ['common.js', 'art.js', 'a.js', 'b.js', 'kit.js', 'ap.js', 'main.js'].filter(f => existsSync(R + 'src/' + f)).map(f => rd('src/' + f)).join('\n');
let html = rd('src/proto.template.html');
const put = (k, v) => { html = html.replace(`/*__${k}__*/`, () => v); };
put('FONTS', fonts); put('BASE', rd('src/base.css')); put('A', existsSync(R + 'src/a.css') ? rd('src/a.css') : ''); put('B', existsSync(R + 'src/b.css') ? rd('src/b.css') : '');
put('K', rd('src/kit.css')); put('AP', existsSync(R + 'src/ap.css') ? rd('src/ap.css') : ''); put('SPRITE', sprite); put('DATA', rd('data.json')); put('ASSETS', JSON.stringify(assets)); put('JS', js);
writeFileSync(R + 'proto.html', html);
console.log('proto.html', (html.length / 1024).toFixed(0) + 'KB', 'icons', ICONS.length - missing.length);
