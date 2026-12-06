// עזרים משותפים לבניית צופה סבב 3
import { readFileSync } from 'node:fs';
export const R = '/tmp/claude-0/s/001092284543/scratchpad/design2/';
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const bdi = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const lum = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
export const ratio = (a, b) => { let x = lum(a), y = lum(b); if (x < y) [x, y] = [y, x]; return (x + 0.05) / (y + 0.05); };
export const grade = r => r >= 4.5 ? ['AA', 'ok'] : r >= 3 ? ['טקסט גדול בלבד', 'warn'] : ['נכשל', 'bad'];
export const hsl = h => { h = h.replace('#', ''); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; const d = mx - mn; const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let hh = 0; if (d) { if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; } hh = Math.round((hh * 60 + 360) % 360); return { h: hh, s: Math.round(s * 100), l: Math.round(l * 100) }; };
export const kb = n => (n / 1024).toFixed(1).replace('.', ',');

// בונה סרגל וקופסה לבמה (stage) אחת
export function stageHTML(id, def) {
  const grp = (label, inner) => `<div class="grp" role="group" aria-label="${label}">${inner}</div>`;
  const b = (act, v, t) => `<button type="button" data-st="${id}" data-act="${act}" data-v="${v}">${t}</button>`;
  const screens = def.screens.length > 1 ? grp('מסך', def.screens.map(s => b('screen', s.id, s.label)).join('')) : '';
  const devs = grp('מכשיר', b('device', 'phone', 'טלפון 390') + b('device', 'desktop', 'מחשב 1280'));
  const slots = def.slots.length > 1 ? grp('תצוגה', def.slots.map(s => b('slot', s.id, s.tab || s.label)).join('')) : '';
  const opts = (def.opts || []).length ? grp('אפשרויות', def.opts.map(o => b('opt', o.id, o.label)).join('')) : '';
  return `<div class="stage" data-stage="${id}"><div class="bar">${screens}${devs}${slots}${opts}</div><div class="stage-box"></div></div>`;
}
export const fileSize = f => readFileSync(R + f).length;
