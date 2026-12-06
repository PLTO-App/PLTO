(function () {
'use strict';
const { D, esc, ic, lead, stg, GM, fmtMoney, daysBetween, rowsFlat, splitWhy, stageAgg, meta, scoreTone, openTasks, doneTasks, lockup, srcLabel, TYPE_ICON, onColor } = PX;
const STB = ['#8C96B2', '#4B8BF5', '#7B52E6', '#F59B23', '#12A56B'];
const sc = id => STB[Math.max(0, D.stages.findIndex(s => s.id === id))];
const NAVD = [['today', 'היום', 'calendar-check'], ['clients', 'לקוחות', 'users'], ['funnel', 'משפך', 'funnel'], ['perf', 'ביצועים', 'chart-column'], ['lib', 'ספרייה', 'book-open'], ['team', 'צוות', 'handshake'], ['more', 'עוד', 'ellipsis']];
const NAVP = [['today', 'היום', 'calendar-check'], ['clients', 'לידים', 'users'], ['add'], ['funnel', 'משפך', 'funnel'], ['more', 'עוד', 'ellipsis']];
const tasksN = openTasks().length;
const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');
const ring = (score, tone, size, cls) => { const r = size === 46 ? 19 : 14, c = 2 * Math.PI * r, h = size / 2; return `<span class="${cls} g-${tone}"><svg viewBox="0 0 ${size} ${size}"><circle class="tr" cx="${h}" cy="${h}" r="${r}"/><circle class="fg" cx="${h}" cy="${h}" r="${r}" stroke-dasharray="${(score / 100 * c).toFixed(1)} ${c.toFixed(1)}"/></svg><span>${score}</span></span>`; };

const topbar = (desk) => `<header class="b-bar">${lockup('b-lock', desk ? 84 : 66)}<div class="b-bar-acts">${desk ? `<button class="btn btn-pri btn-sm" style="height:40px">${ic('plus', 'ic-18')}הוספה חדשה</button>` : ''}<button class="b-ibar" aria-label="התראות">${ic('bell')}<i></i></button><span class="b-avatar">${esc(D.meta.initials)}</span></div></header>`;
const navPhone = active => `<nav class="b-nav" aria-label="ניווט ראשי">${NAVP.map(n => n[0] === 'add' ? `<a class="b-ni" aria-label="הוספה"><span class="b-add">${ic('plus', 'ic-24')}</span></a>` : `<a class="b-ni${n[0] === active ? ' on' : ''}">${ic(n[2], 'ic-24')}<span>${n[1]}</span></a>`).join('')}</nav>`;
const rail = active => `<nav class="b-rail" aria-label="ניווט ראשי">${NAVD.map(n => `<a class="b-rn${n[0] === active ? ' on' : ''}">${ic(n[2], 'ic-24')}<span>${n[1]}</span>${n[0] === 'today' ? `<span class="bd">${tasksN}</span>` : ''}</a>`).join('')}</nav>`;
const phone = (active, inner) => `<div class="app b-app">${topbar(false)}<main class="scroll">${inner}</main>${navPhone(active)}</div>`;
const desk = (active, inner) => `<div class="app b-desk">${topbar(true)}${rail(active)}<main class="main"><div class="b-wrap">${inner}</div></main></div>`;
const dtabs = list => `<div class="b-dtabs">${list.map((t, i) => `<a class="b-dtab${i === 0 ? ' on' : ''}">${t[0]}${t[1] ? `<span class="bd">${t[1]}</span>` : ''}</a>`).join('')}</div>`;

/* ---------- היום ---------- */
const MIXC = { overdue: '#C0213B', today: '#4B55E0', fresh: '#12A56B', attention: '#F59B23', clients: '#8C96B2' };
function mix() {
  const g = D.today.groups.filter(x => x.rows.length);
  return `<div class="b-mix" aria-hidden="true">${g.map(x => `<i style="flex:${x.rows.length};background:${MIXC[x.key]}"></i>`).join('')}</div><div class="b-mixleg">${g.map(x => `<span><i style="background:${MIXC[x.key]}"></i>${x.rows.length} ${x.key === 'overdue' ? 'באיחור' : x.key === 'today' ? 'להיום' : x.key === 'fresh' ? 'חדשים' : x.key === 'attention' ? 'לתשומת לב' : 'לקוחות'}</span>`).join('')}</div>`;
}
const closedN = D.leads.filter(l => l.won).length;
function kpiPhone() {
  return `<div class="b-kpis"><div class="b-tile b-need"><div class="nb">${D.today.need}</div><div><div class="nl">דורשים טיפול היום</div><div class="ns">מתוך ${D.today.open} לידים פתוחים</div></div>${mix()}</div>
  <div class="b-k3"><div class="b-tile g-info"><span class="b-chipic">${ic('users', 'ic-18')}</span><b>${D.today.open}</b><span>לידים פתוחים</span></div>
  <div class="b-tile" style="--gb:var(--act-bg);--gc:var(--act-ink)"><span class="b-chipic">${ic('banknote', 'ic-18')}</span><b><bdi>${esc(D.today.value)}</bdi></b><span>שווי פתוח</span></div>
  <div class="b-tile g-ok"><span class="b-chipic">${ic('circle-check', 'ic-18')}</span><b>${closedN}</b><span>נסגרו</span></div></div></div>`;
}
function kpiDesk() {
  return `<div class="b-dk"><div class="b-tile need"><div class="top"><span class="b-chipic g-bad">${ic('alarm-clock')}</span><div><div class="nb" style="color:var(--bad)">${D.today.need}</div><div class="nl">דורשים טיפול היום</div></div></div><div style="display:grid">${mix()}</div></div>
  <div class="b-tile g-info"><span class="b-chipic">${ic('users')}</span><div><div class="nb">${D.today.open}</div><div class="nl">לידים פתוחים</div></div></div>
  <div class="b-tile" style="--gb:var(--act-bg);--gc:var(--act-ink)"><span class="b-chipic">${ic('banknote')}</span><div><div class="nb"><bdi>${esc(D.today.value)}</bdi></div><div class="nl">שווי פתוח</div></div></div>
  <div class="b-tile g-ok"><span class="b-chipic">${ic('circle-check')}</span><div><div class="nb">${closedN}</div><div class="nl">עסקאות שנסגרו</div></div></div></div>`;
}
const SEG = [['all', 'הכול'], ['overdue', 'באיחור'], ['today', 'להיום'], ['fresh', 'חדשים'], ['attention', 'תשומת לב'], ['clients', 'לקוחות']];
const seg = () => `<div class="b-seg" role="tablist">${SEG.map((s, i) => { const n = s[0] === 'all' ? D.today.need : (D.today.groups.find(g => g.key === s[0]) || { rows: [] }).rows.length; return `<button class="b-sg${i === 0 ? ' on' : ''}" role="tab">${s[1]}<b>${n}</b></button>`; }).join('')}</div>`;
function crow(r, wide) {
  const l = r.lead, w = splitWhy(r), g = GM[r.key];
  const txt = `<div class="b-rt"><b>${esc(l.name)}</b><span>${esc(w.text)}${w.rel ? ` · ${esc(w.rel)}` : ''}</span>${wide ? '' : `<span class="chip g-${g.cls}" style="display:inline-flex;margin-top:6px">${ic(g.icon)}${g.chip}</span>`}</div>`;
  if (wide) {
    return `<div class="b-drow g-${g.cls}"><div class="who"><span class="b-av">${esc(initials(l.name))}</span>${txt}</div>
    <div><span class="chip g-${g.cls}">${ic(g.icon)}${g.chip}</span></div><div class="vl"><bdi>${esc(l.value || '')}</bdi></div>
    <div class="acs"><button class="btn btn-pri">${ic('phone', 'ic-16')}שיחה</button><button class="b-rb wa" aria-label="וואטסאפ">${ic('message-circle', 'ic-18')}</button><button class="b-rb more" aria-label="עוד" style="height:38px">${ic('ellipsis', 'ic-18')}</button></div></div>`;
  }
  return `<div class="b-row g-${g.cls}"><span class="b-av" style="margin-inline-start:12px">${esc(initials(l.name))}</span>${txt}<div class="b-racts"><button class="b-rb call" aria-label="שיחה עם ${esc(l.name)}">${ic('phone', 'ic-20')}</button><button class="b-rb wa" aria-label="וואטסאפ ל${esc(l.name)}">${ic('message-circle', 'ic-20')}</button></div></div>`;
}
function fnPanel() {
  const open = D.stages.filter(s => !s.terminal), mx = Math.max(...open.map(s => stageAgg(s.id).count));
  return `<section class="b-panel"><h3>המשפך<a>לכל השלבים</a></h3><div class="b-fn">${open.map(s => { const g = stageAgg(s.id); return `<div class="b-fr" style="--sc:${sc(s.id)}"><span>${esc(s.name)}</span><div class="bar"><i style="width:${Math.max(14, g.count / mx * 100)}%"></i></div><b>${g.count}</b></div>`; }).join('')}</div></section>`;
}
function tasksCard() {
  const ts = openTasks().slice(0, 4), dn = doneTasks().length, tot = openTasks().length + dn;
  return `<section class="b-card2"><h3>משימות להיום<small>${dn} מתוך ${tot} הושלמו</small></h3><div class="b-prog"><i style="width:${Math.round(dn / tot * 100)}%"></i></div><div style="margin-top:6px">${ts.map(t => `<div class="b-tk${t.d < 0 ? ' late' : ''}"><span class="cb"><i></i></span><div class="tt">${esc(t.title)}<small>${ic(TYPE_ICON[t.type] || 'check', 'ic-16')}${t.d < 0 ? 'באיחור, ' : ''}${esc(t.due)}</small></div></div>`).join('')}</div></section>`;
}
const AI = { stage_change: 'badge-check', call: 'phone', showing: 'map-pin', note: 'sticky-note', whatsapp: 'message-circle', email: 'mail', meeting: 'users' };
function feedCard() {
  return `<section class="b-card2"><h3>פעילות אחרונה</h3><div style="margin-top:8px">${D.activities.slice(0, 4).map(a => `<div class="b-feed"><span class="b-chipic g-mute" style="width:32px;height:32px;border-radius:10px">${ic(AI[a.type] || 'activity', 'ic-16')}</span><div><b>${esc(a.lead || '')}</b><p>${esc(a.text)}</p><small>${esc(a.when)}</small></div></div>`).join('')}</div></section>`;
}
function today(m) {
  const rows = rowsFlat();
  if (m === 'phone') {
    const shown = rows.slice(0, 6);
    return phone('today', `<div class="b-date">${esc(D.meta.dateText)}</div><h1 class="b-h1">שלום, ${esc(D.meta.agent)}</h1>${kpiPhone()}
    <section class="b-console"><div class="b-ch"><h2>מרכז פעולות</h2><span class="chip g-mute">${ic('list-filter')}מיון לפי דחיפות</span></div>${seg()}${shown.map(r => crow(r, false)).join('')}<a class="b-more">הצגת עוד (${rows.length - shown.length})${ic('chevron-down', 'ic-18')}</a></section>
    <div style="margin-top:16px">${fnPanel()}</div><div style="margin-top:16px">${tasksCard()}</div>`);
  }
  return desk('today', `<div class="b-dh"><div><div class="b-date">${esc(D.meta.dateText)}</div><h1 class="b-h1">שלום, ${esc(D.meta.agent)}</h1></div>${dtabs([['היום', ''], ['משימות', tasksN], ['יומן', '']])}</div>${kpiDesk()}
  <div class="b-dcols"><section class="b-console" style="margin-top:0"><div class="b-ch"><h2>מרכז פעולות</h2><span class="chip g-mute">${ic('list-filter')}מיון לפי דחיפות</span></div>${seg()}<div class="b-th" style="padding-inline-start:22px"><span>ליד והסיבה לטיפול</span><span>סטטוס</span><span>שווי</span><span></span></div>${rows.slice(0, 9).map(r => crow(r, true)).join('')}<a class="b-more">הצגת עוד (${rows.length - 9})${ic('chevron-down', 'ic-18')}</a></section>
  <aside class="b-drail">${fnPanel()}${tasksCard()}${feedCard()}</aside></div>`);
}

/* ---------- משפך ---------- */
const chipsFor = l => {
  const c = [];
  if (l.task) c.push(`<span class="chip g-${l.task.d < 0 ? 'bad' : l.task.d === 0 ? 'info' : 'mute'}">${ic(TYPE_ICON[l.task.type] || 'check')}${esc(l.task.due)}</span>`);
  c.push(`<span class="chip g-${l.cold ? 'bad' : 'mute'}">${ic('history')}${esc(l.contact)}</span>`);
  if (l.stale) c.push(`<span class="chip g-warn">${ic('clock')}ממתין</span>`);
  return c.join('');
};
function leadCard(l) {
  return `<article class="b-lead" style="--sc:${sc(l.stage)}"><div class="b-lt">${ring(l.score, scoreTone(l), 46, 'b-ring')}<div class="nm"><b>${esc(l.name)}</b><small>${l.area ? esc(l.area) : ''} · ${esc(srcLabel(l.source))}</small></div><div class="val"><bdi>${esc(l.value || '')}</bdi></div></div>
  <div class="b-chips">${chipsFor(l)}</div>
  <div class="b-lacts"><button class="btn btn-pri">${ic('phone', 'ic-18')}שיחה</button><button class="btn btn-ok">${ic('message-circle', 'ic-18')}וואטסאפ</button><button class="btn btn-ind">${ic('chevron-left', 'ic-18')}שלב הבא</button></div></article>`;
}
function laneCard(l) {
  const chip = l.task ? `<span class="chip g-${l.task.d < 0 ? 'bad' : l.task.d === 0 ? 'info' : 'mute'}">${ic(TYPE_ICON[l.task.type] || 'check')}${esc(l.task.due)}</span>` : `<span class="chip g-${l.cold ? 'bad' : 'mute'}">${ic('history')}${esc(l.contact)}</span>`;
  return `<article class="b-lcard" style="--sc:${sc(l.stage)}"><div class="top"><div style="min-width:0"><b>${esc(l.name)}</b><small>${esc(l.area)}</small></div>${ring(l.score, scoreTone(l), 34, 'mini')}</div><div class="vv"><bdi>${esc(l.budget ? l.value : '')}</bdi></div>${chip}
  <div class="la"><button class="c" aria-label="שיחה">${ic('phone')}</button><button class="w" aria-label="וואטסאפ">${ic('message-circle')}</button><button class="n" aria-label="שלב הבא">${ic('chevron-left')}</button></div></article>`;
}
function funnelSvg() {
  const W = 1000, H = 108, cy = 54, n = D.stages.length, seg = W / n, cnt = D.stages.map(s => stageAgg(s.id).count), mx = Math.max(...cnt);
  const hh = c => 12 + 40 * (c / mx);
  const b = [hh(cnt[0])]; for (let k = 1; k < n; k++) b.push((hh(cnt[k - 1]) + hh(cnt[k])) / 2); b.push(hh(cnt[n - 1]));
  let p = '';
  for (let k = 0; k < n; k++) {
    const xr = W - k * seg - 3, xl = W - (k + 1) * seg + 3;
    p += `<polygon points="${xr},${cy - b[k]} ${xl},${cy - b[k + 1]} ${xl},${cy + b[k + 1]} ${xr},${cy + b[k]}" fill="${STB[k]}"/>`;
  }
  return `<svg class="fx" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${p}</svg>`;
}
function funnel(m) {
  const act = 's1', as = stageAgg(act), st = stg(act);
  const staleN = D.leads.filter(l => l.stale && !l.won).length;
  const sub = `${D.today.open} לידים פתוחים · <bdi>${esc(D.today.value)}</bdi>`;
  const mxc = Math.max(...D.stages.map(s => stageAgg(s.id).count));
  if (m === 'phone') {
    return phone('funnel', `<div class="b-hd"><div><h1 class="b-h1">משפך מכירות</h1><p class="b-sub">${sub}</p></div><div style="display:flex;gap:8px"><button class="b-ibtn" aria-label="סינון">${ic('sliders-horizontal')}</button><button class="b-ibtn" aria-label="עוד">${ic('ellipsis')}</button></div></div>
    <div class="b-search">${ic('search')}חיפוש לפי שם, אזור או טלפון</div>
    <section class="b-panel" style="margin-top:14px;padding:10px 8px">${D.stages.map(s => { const g = stageAgg(s.id); return `<button class="b-fsel${s.id === act ? ' on' : ''}" style="--sc:${sc(s.id)};--oc:${onColor(sc(s.id))}"><span>${esc(s.name.replace(' ✓', ''))}</span><div class="bar"><i style="width:${Math.max(24, g.count / mxc * 100)}%"><bdi>${esc(fmtMoney(g.sum))}</bdi></i></div><b>${g.count}</b></button>`; }).join('')}</section>
    <div class="b-sechd" style="--sc:${sc(act)}"><i></i><h2>${esc(st.name)}</h2><span class="pill">${as.count}</span><span class="v"><bdi>${esc(fmtMoney(as.sum))}</bdi></span></div>
    ${as.leads.map(leadCard).join('')}<a class="b-addrow">${ic('plus')}הוספת ליד</a>`);
  }
  return desk('funnel', `<div class="b-dh"><div><h1 class="b-h1">משפך מכירות</h1><p class="b-sub">${sub}</p></div><div style="display:flex;gap:10px;align-items:center"><div class="b-search" style="margin-top:0;width:290px">${ic('search')}חיפוש לפי שם, אזור או טלפון</div><button class="btn btn-sec">${ic('sliders-horizontal')}סינון</button><button class="btn btn-pri">${ic('plus')}ליד חדש</button></div></div>
  ${dtabs([['משפך', ''], ['עסקאות', '']])}
  <section class="b-strip"><h3>תמונת המשפך<span>גובה הפס לפי מספר הלידים בשלב</span></h3>${funnelSvg()}<div class="b-slab">${D.stages.map(s => { const g = stageAgg(s.id); return `<div><span><i style="background:${sc(s.id)}"></i>${esc(s.name.replace(' ✓', ''))}</span><b>${g.count}</b><small><bdi>${esc(fmtMoney(g.sum))}</bdi></small></div>`; }).join('')}</div></section>
  <div class="b-board">${D.stages.map(s => { const g = stageAgg(s.id); return `<section class="b-lane" style="--sc:${sc(s.id)}"><div class="b-lh"><i></i><h3>${esc(s.name.replace(' ✓', ''))}</h3><span class="pill">${g.count}</span></div>${g.leads.map(laneCard).join('')}<a class="b-ladd">${ic('plus', 'ic-16')}ליד</a></section>`; }).join('')}</div>`);
}
window.PXB = { today, funnel, phone, desk, topbar, navPhone, rail, kpiPhone, crow, fnPanel, leadCard, laneCard, ring, sc, STB, dtabs };
})();
