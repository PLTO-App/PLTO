(function () {
'use strict';
// מנוע צופה גנרי: כל "במה" (stage) מציגה מסגרות חיות של ההדמיה או תמונות סטטיות, זו לצד זו, בקנה מידה אחיד.
const PROTO = JSON.parse(document.getElementById('proto-src').textContent);
const IMGS = JSON.parse(document.getElementById('img-src').textContent);
const DEFS = JSON.parse(document.getElementById('stage-defs').textContent);
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const DIM = { phone: { W: 390, H: 844 }, desktop: { W: 1280, H: 800 } };
const ST = {};   // מצב לכל במה

function scrOf(id) { const d = DEFS[id], s = ST[id]; return d.screens.find(x => x.id === s.screen); }
function devOf(id) { const sc = scrOf(id), s = ST[id]; return sc.devs.includes(s.device) ? s.device : sc.devs[0]; }
function tallOf(id) { const sc = scrOf(id), dev = devOf(id); return sc.tall === true || sc.tall === dev; }
function frameParams(id, slot) { const sc = scrOf(id), dev = devOf(id); return Object.assign({ s: sc.id, m: dev, tall: tallOf(id) }, slot.p || {}); }

function build(id) {
  const d = DEFS[id], root = $(`[data-stage="${id}"]`); if (!root || ST[id].built) return; ST[id].built = true;
  const box = $('.stage-box', root); box.innerHTML = '';
  d.slots.forEach(slot => {
    const col = document.createElement('div'); col.className = 'vcol'; col.dataset.slot = slot.id;
    const fx = x => String(x).replace(/A\+/g, '<bdi dir="ltr">A+</bdi>');
    col.innerHTML = `<div class="vlabel"><b>${fx(slot.label)}</b>${slot.desc ? `<span>${fx(slot.desc)}</span>` : ''}</div><div class="vframe"><div class="vin"></div></div>`;
    box.appendChild(col);
    const fr = { slot, col, h: 0, ready: false, el: null };
    if (slot.kind === 'img') { fr.el = document.createElement('img'); fr.el.alt = slot.label; fr.el.style.display = 'block'; }
    else {
      fr.el = document.createElement('iframe'); fr.el.title = slot.label; fr.el.setAttribute('sandbox', 'allow-scripts'); fr.el.srcdoc = PROTO;
      fr.el.addEventListener('load', () => { fr.ready = true; push(id, fr); });
    }
    $('.vin', col).appendChild(fr.el);
    ST[id].frames.push(fr);
  });
  update(id);
}
function push(id, fr) {
  if (fr.slot.kind === 'img') return;
  if (!fr.ready) return;
  fr.el.contentWindow.postMessage({ plto: 'set', p: frameParams(id, fr.slot) }, '*');
}
function layout(id) {
  const s = ST[id], root = $(`[data-stage="${id}"]`); if (!root || !s.built) return;
  const box = $('.stage-box', root), dev = devOf(id), W = DIM[dev].W, H = DIM[dev].H, tall = tallOf(id);
  const vis = s.frames.filter(f => s.hidden.indexOf(f.slot.id) < 0);
  const gap = 20, avail = box.clientWidth - (vis.length - 1) * gap;
  const scale = Math.max(.2, Math.min(1, avail / Math.max(1, vis.length) / W));
  s.frames.forEach(fr => {
    const show = vis.includes(fr); fr.col.style.display = show ? '' : 'none'; if (!show) return;
    const vin = $('.vin', fr.col), vf = $('.vframe', fr.col);
    let h;
    if (fr.slot.kind === 'img') { const im = fr.slot.img && fr.slot.img[dev]; fr.el.style.display = im ? 'block' : 'none'; if (im && fr.el.dataset.k !== im) { fr.el.dataset.k = im; fr.el.src = IMGS[im]; } h = im ? (fr.el.naturalHeight || fr.h || H) : 120; fr.el.style.width = W + 'px'; }
    else { h = tall ? Math.max(H, fr.h || H) : H; fr.el.style.width = W + 'px'; fr.el.style.height = h + 'px'; }
    vin.style.width = W + 'px'; vin.style.height = h + 'px'; vin.style.transform = `scale(${scale})`;
    vf.style.width = Math.round(W * scale) + 'px'; vf.style.height = Math.round(h * scale) + 'px'; fr.col.style.width = Math.round(W * scale) + 'px';
  });
}
function update(id) {
  const s = ST[id]; if (!s.built) return;
  s.frames.forEach(fr => { if (fr.slot.kind === 'img') { fr.el.onload = () => { fr.h = fr.el.naturalHeight; layout(id); }; } push(id, fr); });
  syncBar(id); layout(id);
}
function syncBar(id) {
  const root = $(`[data-stage="${id}"]`), s = ST[id], sc = scrOf(id), dev = devOf(id);
  $$('[data-act="screen"]', root).forEach(b => b.classList.toggle('on', b.dataset.v === s.screen));
  $$('[data-act="device"]', root).forEach(b => { b.classList.toggle('on', b.dataset.v === dev); b.disabled = !sc.devs.includes(b.dataset.v); });
  $$('[data-act="slot"]', root).forEach(b => b.classList.toggle('on', s.hidden.indexOf(b.dataset.v) < 0));
  $$('[data-act="opt"]', root).forEach(b => b.classList.toggle('on', !!s.opt[b.dataset.v]));
}
function init() {
  Object.keys(DEFS).forEach(id => { ST[id] = { screen: DEFS[id].screens[0].id, device: DEFS[id].device || 'phone', hidden: (DEFS[id].hidden || []).slice(), opt: {}, frames: [], built: false }; });
}
window.addEventListener('message', e => {
  const d = e.data; if (!d || !d.plto) return;
  for (const id in ST) for (const fr of ST[id].frames) if (fr.el && fr.el.contentWindow === e.source) {
    if (d.plto === 'size') { fr.h = d.h; layout(id); }
    if (d.plto === 'ready') { fr.ready = true; push(id, fr); }
  }
});
window.addEventListener('resize', () => Object.keys(ST).forEach(layout));

// ניווט בין לשוניות ותתי-לשוניות
function showTab(tab) {
  $$('nav.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $$('[data-page]').forEach(p => { p.hidden = p.dataset.page !== tab; });
  $$('[data-page="' + tab + '"] [data-stage]').forEach(el => { if (el.offsetParent !== null) { build(el.dataset.stage); layout(el.dataset.stage); } });
  try { history.replaceState(null, '', '#' + tab); } catch (e) {}
  window.scrollTo(0, 0);
}
function showSub(group, sub) {
  $$(`[data-subtab^="${group}:"]`).forEach(b => b.classList.toggle('on', b.dataset.subtab === group + ':' + sub));
  $$(`[data-subpage^="${group}:"]`).forEach(p => { p.hidden = p.dataset.subpage !== group + ':' + sub; });
  $$(`[data-subpage="${group}:${sub}"] [data-stage]`).forEach(el => { if (el.offsetParent !== null) { build(el.dataset.stage); layout(el.dataset.stage); } });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) return showTab(b.dataset.tab);
  if (b.dataset.subtab) { const [g, s] = b.dataset.subtab.split(':'); return showSub(g, s); }
  if (b.dataset.copy) { const el = document.getElementById(b.dataset.copy); const t = el ? el.dataset.text || el.innerText : ''; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { b.textContent = 'הועתק'; }, () => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); b.textContent = 'הועתק'; } catch (_) { b.textContent = 'לא הצלחתי להעתיק'; } ta.remove(); }); return; }
  const id = b.dataset.st; if (!id || !ST[id]) return; const s = ST[id], act = b.dataset.act, v = b.dataset.v;
  if (act === 'screen') { s.screen = v; }
  else if (act === 'device') { s.device = v; }
  else if (act === 'slot') { const i = s.hidden.indexOf(v); if (i >= 0) s.hidden.splice(i, 1); else if (s.frames.length - s.hidden.length > 1) s.hidden.push(v); }
  else if (act === 'only') { s.hidden = DEFS[id].slots.map(x => x.id).filter(x => x !== v); }
  else if (act === 'all') { s.hidden = []; }
  else if (act === 'opt') { s.opt[v] = !s.opt[v]; const o = DEFS[id].opts.find(x => x.id === v); s.frames.forEach(fr => { if (fr.slot.id === o.target) { fr.slot.p = Object.assign({}, fr.slot.p, { [o.key]: s.opt[v] ? o.val : false }); } }); }
  update(id);
});
init();
$$('[data-subtab]').forEach(b => { const [g] = b.dataset.subtab.split(':'); if (!$(`[data-subtab^="${g}:"].on`)) { const first = $(`[data-subtab^="${g}:"]`); if (first) showSub(g, first.dataset.subtab.split(':')[1]); } });
const start = (location.hash || '#sum3').slice(1);
showTab($(`nav.tabs [data-tab="${start}"]`) ? start : 'sum3');
})();
