(function () {
'use strict';
function params() {
  const q = new URLSearchParams(location.search);
  const o = { v: q.get('v') || 'a', s: q.get('s') || 'today', m: q.get('m') || 'phone', tall: q.get('tall') === '1', f: q.get('f') || '', o: q.get('o') === '1' };
  return Object.assign(o, window.__PARAMS__ || {});
}
function render(p) {
  const root = document.getElementById('root');
  const html = document.documentElement;
  window.__lastP = p;
  html.className = (p.v === 'ap' ? 'v-a plus' : 'v-' + p.v) + ' m-' + p.m + (p.tall ? ' tall' : '') + (p.f ? ' f-' + p.f : '') + (p.o ? ' ora' : '');
  const V = p.v === 'b' ? window.PXB : p.v === 'ap' ? window.PXAP : window.PXA;
  const fn = (V && V[p.s]) || (p.v === 'ap' && window.PXA[p.s]);
  root.innerHTML = fn ? fn(p.m) : '<p style="padding:20px">אין מסך: ' + p.s + '</p>';
  report();
}
function report() {
  const h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  try { parent.postMessage({ plto: 'size', h }, '*'); } catch (e) {}
}
window.addEventListener('message', e => { const d = e.data; if (d && d.plto === 'set') { if (window.PXAP) { PXAP.state.filter = 'all'; PXAP.state.more = false; PXAP.lk.pin = 0; PXAP.lk.hint = false; PXAP.pw.sent = ''; } render(Object.assign(params(), d.p)); } });
window.__render = render;
render(params());
try { parent.postMessage({ plto: 'ready' }, '*'); } catch (e) {}
})();
