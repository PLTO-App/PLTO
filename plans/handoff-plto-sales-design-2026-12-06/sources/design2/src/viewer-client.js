(function () {
'use strict';
const PROTO = JSON.parse(document.getElementById('proto-src').textContent);
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const SCREENS = [['today', 'היום', true], ['funnel', 'משפך', true], ['login', 'כניסה', true], ['components', 'רכיבי ממשק', false], ['states', 'מצבי מערכת', false], ['identity', 'זהות עיצובית', false]];
const S = { tab: 'screens', screen: 'today', device: 'phone', view: 'both' };
const frames = {};
function frameEl(v) {
  const wrap = document.createElement('div'); wrap.className = 'vcol';
  wrap.innerHTML = `<div class="vlabel"><b>וריאציה ${v.toUpperCase()}</b><span>${v === 'a' ? 'רגועה: בהיר, שקט, ירוק עמוק' : 'מרכז פיקוד: נייבי, כתום, צבע לכל מודול'}</span></div><div class="vframe"><div class="vin"><iframe title="וריאציה ${v.toUpperCase()}" sandbox="allow-scripts"></iframe></div></div>`;
  const f = $('iframe', wrap);
  f.srcdoc = PROTO;
  frames[v] = { wrap, f, ready: false, h: 0 };
  f.addEventListener('load', () => { frames[v].ready = true; push(v); });
  return wrap;
}
function cfg() {
  const sc = SCREENS.find(s => s[0] === S.screen);
  const dev = sc[2] ? S.device : 'desktop';
  const tall = !sc[2] || (S.screen === 'login' && dev === 'phone');
  return { dev, tall, W: dev === 'phone' ? 390 : 1280, H: dev === 'phone' ? 844 : 800 };
}
function push(v) {
  const fr = frames[v]; if (!fr || !fr.ready) return;
  const c = cfg();
  fr.f.contentWindow.postMessage({ plto: 'set', p: { v, s: S.screen, m: c.dev, tall: c.tall } }, '*');
  layout();
}
function layout() {
  const c = cfg(), stage = $('#stage'); if (!stage) return;
  const vs = S.view === 'both' ? ['a', 'b'] : [S.view];
  const gap = 20, avail = stage.clientWidth - (vs.length - 1) * gap;
  const scale = Math.min(1, avail / vs.length / c.W);
  for (const v of ['a', 'b']) {
    const fr = frames[v]; if (!fr) continue;
    fr.wrap.style.display = vs.includes(v) ? '' : 'none';
    const h = c.tall ? Math.max(c.H, fr.h || c.H) : c.H;
    const vf = $('.vframe', fr.wrap), vin = $('.vin', fr.wrap);
    vin.style.width = c.W + 'px'; vin.style.height = h + 'px'; vin.style.transform = `scale(${scale})`;
    fr.f.style.width = c.W + 'px'; fr.f.style.height = h + 'px';
    vf.style.width = Math.round(c.W * scale) + 'px'; vf.style.height = Math.round(h * scale) + 'px';
    fr.wrap.style.width = Math.round(c.W * scale) + 'px';
  }
}
window.addEventListener('message', e => {
  const d = e.data; if (!d || !d.plto) return;
  for (const v in frames) if (frames[v].f.contentWindow === e.source) { if (d.plto === 'size') { frames[v].h = d.h; layout(); } if (d.plto === 'ready') { frames[v].ready = true; push(v); } }
});
window.addEventListener('resize', layout);
function buildStage() {
  const st = $('#stage'); st.innerHTML = '';
  for (const v of ['a', 'b']) st.appendChild(frameEl(v));
}
function syncUi() {
  $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
  $$('[data-page]').forEach(p => { p.hidden = p.dataset.page !== S.tab; });
  $$('[data-screen]').forEach(b => b.classList.toggle('on', b.dataset.screen === S.screen));
  $$('[data-device]').forEach(b => { const sc = SCREENS.find(s => s[0] === S.screen); b.classList.toggle('on', b.dataset.device === (sc[2] ? S.device : 'desktop')); b.disabled = !sc[2] && b.dataset.device === 'phone'; });
  $$('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === S.view));
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { S.tab = b.dataset.tab; syncUi(); if (S.tab === 'screens') layout(); }
  else if (b.dataset.screen) { S.screen = b.dataset.screen; syncUi(); push('a'); push('b'); }
  else if (b.dataset.device) { S.device = b.dataset.device; syncUi(); push('a'); push('b'); }
  else if (b.dataset.view) { S.view = b.dataset.view; syncUi(); layout(); }
});
buildStage(); syncUi();
})();
