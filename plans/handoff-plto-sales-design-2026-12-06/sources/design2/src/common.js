(function () {
'use strict';
const D = window.__DATA__, AS = window.__ASSETS__ || {};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c) => `<svg class="ic${c ? ' ' + c : ''}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
const SRC = { instagram: 'אינסטגרם', referral: 'הפניה', facebook: 'פייסבוק', madlan: 'מדלן', website: 'אתר' };
const TYPE_ICON = { call: 'phone', whatsapp: 'message-circle', email: 'mail', showing: 'map-pin', meeting: 'users' };
const TYPE_LABEL = { call: 'שיחה', whatsapp: 'וואטסאפ', email: 'מייל', showing: 'ביקור', meeting: 'פגישה' };
const lead = id => D.leads.find(l => l.id === id);
const stg = id => D.stages.find(s => s.id === id);
// ססמנטיקה זהה לקיימת באפליקציה (CHIPS): באיחור=bad, להיום=info, חדש=ok, תשומת לב=warn, לקוח=mute
const GM = { overdue: { cls: 'bad', icon: 'alarm-clock', chip: 'באיחור' }, today: { cls: 'info', icon: 'calendar-check', chip: 'להיום' }, fresh: { cls: 'ok', icon: 'user-plus', chip: 'חדש' }, attention: { cls: 'warn', icon: 'triangle-alert', chip: 'תשומת לב' }, clients: { cls: 'mute', icon: 'handshake', chip: 'לקוח' } };
const daysBetween = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const fmtMoney = n => !n ? '-' : n >= 1e6 ? `₪${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `₪${Math.round(n / 1e3)}K` : `₪${n}`;
function lum(hex) { const h = hex.replace('#', ''); const c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
const onColor = hex => { const l = lum(hex), w = 1.05 / (l + .05), d = (l + .05) / (lum('#0F172A') + .05); return w >= d ? '#FFFFFF' : '#0F172A'; };
function rowsFlat() {
  const out = [];
  for (const g of D.today.groups) for (const r of g.rows) out.push({ ...r, key: g.key, title: g.title, lead: lead(r.leadId) });
  return out;
}
// בפורמט הקיים באפליקציה לשורות באיחור: "<כותרת המשימה>: <תאריך יחסי>". ברינדור אמיתי שני החלקים כבר נפרדים.
function splitWhy(r) {
  if (r.key !== 'overdue') return { text: r.why, rel: '' };
  const i = r.why.lastIndexOf(': ');
  return i > 0 ? { text: r.why.slice(0, i), rel: r.why.slice(i + 2) } : { text: r.why, rel: '' };
}
function stageAgg(sid) {
  const ls = D.leads.filter(l => l.stage === sid);
  return { leads: ls, count: ls.length, sum: ls.reduce((s, l) => s + (l.valueMax || 0), 0) };
}
const srcLabel = s => SRC[s] || s;
const meta = l => [l.budget ? `<bdi>${esc(l.budget)}</bdi>` : '', l.area ? esc(l.area) : ''].filter(Boolean).join(' · ');
const scoreTone = l => ({ 'score-hot': 'ok', 'score-warm': 'warn', 'score-cool': 'mute', 'score-cold': 'bad' }[l.scoreClass] || 'mute');
const openTasks = () => D.tasks.filter(t => !t.done && t.d <= 0).sort((a, b) => a.d - b.d);
const doneTasks = () => D.tasks.filter(t => t.done && t.d <= 0);
// לוגו PLTO הקבוע (הקובץ הרשמי, בלי שינוי) + שם המוצר "Sales" כטקסט נפרד. הלוגו לבן ולכן מוצב רק על רקע כהה.
const LOGO_H = w => Math.round(w * 150 / 392);
const lockup = (cls, w) => `<span class="lockup ${cls || ''}"><img class="official-logo" src="${AS.logo}" alt="PLTO" width="${w}" height="${LOGO_H(w)}"><span class="lk-sales">Sales</span></span>`;
window.PX = { D, AS, esc, ic, SRC, TYPE_ICON, TYPE_LABEL, lead, stg, GM, daysBetween, fmtMoney, lum, onColor, rowsFlat, splitWhy, stageAgg, srcLabel, meta, scoreTone, openTasks, doneTasks, lockup };
})();
