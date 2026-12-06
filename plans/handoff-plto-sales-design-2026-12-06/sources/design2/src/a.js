(function () {
'use strict';
const { D, esc, ic, lead, stg, GM, fmtMoney, daysBetween, rowsFlat, splitWhy, stageAgg, meta, scoreTone, openTasks, doneTasks, lockup, srcLabel, TYPE_ICON, TYPE_LABEL } = PX;
const RAMP = ['#9AA9BC', '#5E9FB5', '#2E9C93', '#0F8A63', '#0A5B44'];
const sc = id => RAMP[Math.max(0, D.stages.findIndex(s => s.id === id))];
const NAVD = [['today', 'היום', 'calendar-check'], ['clients', 'לקוחות', 'users'], ['funnel', 'משפך', 'funnel'], ['perf', 'ביצועים', 'chart-column'], ['lib', 'ספרייה', 'book-open'], ['team', 'צוות ושותפים', 'handshake']];
const NAVP = [['today', 'היום', 'calendar-check'], ['clients', 'לידים', 'users'], ['add'], ['funnel', 'משפך', 'funnel'], ['more', 'עוד', 'ellipsis']];
const tasksN = openTasks().length;

const tabsFor = active => (active === 'funnel' ? [['funnel', 'משפך', ''], ['pipeline', 'עסקאות', '']] : [['today', 'היום', ''], ['tasks', 'משימות', tasksN], ['cal', 'יומן', '']]);
const tabs = (active, cls) => `<nav class="a-tabs ${cls || ''}" aria-label="אזור">${tabsFor(active).map((t, i) => `<a class="a-tab${i === 0 ? ' on' : ''}">${t[1]}${t[2] ? `<span class="bd">${t[2]}</span>` : ''}</a>`).join('')}</nav>`;
const topbar = () => `<header class="a-bar">${lockup('a-lock', 64)}<button class="a-avatar" aria-label="פרופיל">${esc(D.meta.initials)}</button></header>`;
const navPhone = active => `<nav class="a-nav" aria-label="ניווט ראשי">${NAVP.map(n => n[0] === 'add' ? `<a class="a-ni" aria-label="הוספה"><span class="a-add">${ic('plus', 'ic-24')}</span></a>` : `<a class="a-ni${n[0] === active ? ' on' : ''}">${ic(n[2], 'ic-24')}<span>${n[1]}</span></a>`).join('')}</nav>`;
function sidebar(active) {
  return `<aside class="a-side"><div class="a-brandcell">${lockup('a-lock', 84)}</div>
  <div class="a-sidebody"><button class="btn btn-pri" style="margin-bottom:12px">${ic('plus')}הוספה חדשה</button>
  ${NAVD.map(n => `<a class="a-sn${n[0] === active ? ' on' : ''}">${ic(n[2])}${n[1]}${n[0] === 'today' ? `<span class="bd">${tasksN}</span>` : ''}</a>`).join('')}
  <a class="a-sn">${ic('ellipsis')}עוד</a></div>
  <div class="a-sidefoot"><a class="a-sn">${ic('sliders-horizontal')}הגדרות</a><a class="a-sn">${ic('accessibility')}נגישות</a>
  <div class="a-user"><span class="av">${esc(D.meta.initials)}</span><div><b>${esc(D.meta.agentFull)}</b><small>${esc(D.meta.role)}</small></div></div></div></aside>`;
}
const phone = (active, inner) => `<div class="app a-app">${topbar()}${tabs(active)}<main class="scroll">${inner}</main>${navPhone(active)}</div>`;
const desk = (active, inner) => `<div class="app a-app a-desk">${sidebar(active)}<main class="main"><div class="a-wrap">${inner}</div></main></div>`;

/* ---------- היום ---------- */
const ledger = () => `<div class="a-ledger"><div class="a-stat need"><b>${D.today.need}</b><span>דורשים טיפול</span></div><div class="a-stat"><b>${D.today.open}</b><span>לידים פתוחים</span></div><div class="a-stat"><b><bdi>${esc(D.today.value)}</bdi></b><span>שווי פתוח</span></div></div>`;
function focusCard(r, total, wide) {
  const l = r.lead, w = splitWhy(r), late = r.key === 'overdue' ? daysBetween(D.meta.iso, r.due) : 0;
  return `<article class="a-focus">
    <div class="a-fx-top"><span class="a-eyebrow">${ic('target', 'ic-18')}הצעד הבא, 1 מתוך ${total}</span>${late ? `<span class="a-late">${ic('alarm-clock', 'ic-16')}באיחור ${late === 1 ? 'של יום' : 'של ' + late + ' ימים'}</span>` : `<span class="a-late" style="color:#BFE9D4;background:rgba(125,224,181,.14)">${GM[r.key].chip}</span>`}</div>
    <h2>${esc(l.name)}</h2><p class="a-why">${esc(w.text)}</p>
    <div class="a-fmeta"><span>${ic('banknote', 'ic-16')}<bdi>${esc(l.value || '-')}</bdi></span><span>${ic('map-pin', 'ic-16')}${esc(l.area)}</span><span>${ic('layers', 'ic-16')}${esc(stg(l.stage).name)}</span></div>
    ${l.notes ? `<div class="a-note">${ic('sticky-note', 'ic-16')}<p>${esc(l.notes)}</p></div>` : ''}
    <div class="a-facts"><button class="btn btn-mint">${ic('phone')}שיחה</button><button class="btn btn-dark">${ic('message-circle')}וואטסאפ</button></div>
    <div class="a-fsec"><a class="a-lk">${ic('check', 'ic-18')}סימון כטופל</a><a class="a-lk">${ic('clock', 'ic-18')}דחייה למחר</a><a class="a-lk" aria-label="עוד" style="margin-inline-start:auto">${ic('ellipsis', 'ic-18')}</a></div>
  </article>`;
}
function row(r) {
  const l = r.lead, w = splitWhy(r);
  return `<li class="a-row"><div class="a-txt"><b>${esc(l.name)}</b><span>${esc(w.text)}${w.rel ? `<span class="rel" style="display:inline">· ${esc(w.rel)}</span>` : ''}</span></div>
  <div class="a-mid"><span class="st"><i style="background:${sc(l.stage)}"></i>${esc(stg(l.stage).name.replace(' ✓', ''))}</span><span class="vl"><bdi>${esc(l.value || '')}</bdi></span></div>
  <div class="a-acts"><button class="a-ib call" aria-label="שיחה עם ${esc(l.name)}">${ic('phone')}</button><button class="a-ib" aria-label="וואטסאפ ל${esc(l.name)}">${ic('message-circle')}</button><button class="a-ib" aria-label="עוד פעולות">${ic('ellipsis')}</button></div></li>`;
}
function groupsHtml(rows, skip) {
  return D.today.groups.map(g => {
    const rs = rows.filter(r => r.key === g.key && r.leadId !== skip);
    if (!rs.length) return '';
    return `<section class="a-group g-${GM[g.key].cls}"><header class="a-gh"><i class="dot"></i><h3>${g.title}</h3><span class="cnt">${rs.length}</span></header><ul class="a-list">${rs.map(row).join('')}</ul></section>`;
  }).join('');
}
function funnelMini() {
  const open = D.stages.filter(s => !s.terminal);
  return `<section class="a-card"><h3>המשפך<a>לכל השלבים</a></h3><div class="a-stack" aria-hidden="true">${open.map(s => `<i style="flex:${stageAgg(s.id).count};background:${sc(s.id)}"></i>`).join('')}</div>
  <div class="a-leg">${open.map(s => `<div><i style="background:${sc(s.id)}"></i>${esc(s.name)}<b>${stageAgg(s.id).count}</b></div>`).join('')}</div></section>`;
}
function tasksCard() {
  const ts = openTasks().slice(0, 4);
  return `<section class="a-card"><h3>משימות להיום<a>${tasksN} פתוחות</a></h3><div style="margin-top:6px">${ts.map(t => `<div class="a-task${t.d < 0 ? ' late' : ''}"><span class="a-chk"><i></i></span><div class="tt">${esc(t.title)}<small>${ic(TYPE_ICON[t.type] || 'check', 'ic-16')}${t.d < 0 ? 'באיחור, ' : ''}${esc(t.due)}</small></div></div>`).join('')}</div></section>`;
}
const AI = { stage_change: 'badge-check', call: 'phone', showing: 'map-pin', note: 'sticky-note', whatsapp: 'message-circle', email: 'mail', meeting: 'users' };
function activityCard() {
  return `<section class="a-card"><h3>פעילות אחרונה</h3><div style="margin-top:8px">${D.activities.slice(0, 4).map(a => `<div class="a-act"><span class="ai">${ic(AI[a.type] || 'activity', 'ic-16')}</span><div><b>${esc(a.lead || '')}</b><p>${esc(a.text)}</p><small>${esc(a.when)}</small></div></div>`).join('')}</div></section>`;
}
function today(m) {
  const rows = rowsFlat(), f = rows[0];
  if (m === 'phone') {
    return phone('today', `<div class="a-date">${esc(D.meta.dateText)}</div><h1 class="a-h1">שלום, ${esc(D.meta.agent)}</h1>${ledger()}${focusCard(f, rows.length)}<h2 class="a-h2" style="margin-bottom:0">בהמשך התור</h2>${groupsHtml(rows, f.leadId)}<div style="margin-top:22px">${funnelMini()}</div><div style="margin-top:16px">${tasksCard()}</div>`);
  }
  return desk('today', `<div class="a-phead"><div><div class="a-date">${esc(D.meta.dateText)}</div><h1 class="a-h1">שלום, ${esc(D.meta.agent)}</h1></div>${ledger()}</div>${tabs('today', 'a-dtabs')}
  <div class="a-cols" style="margin-top:20px"><div>${focusCard(f, rows.length)}<h2 class="a-h2" style="margin-bottom:0">בהמשך התור</h2>${groupsHtml(rows, f.leadId)}</div><aside class="a-rail">${funnelMini()}${tasksCard()}${activityCard()}</aside></div>`);
}

/* ---------- משפך ---------- */
function leadRow(l) {
  const chips = [];
  if (l.task) chips.push(`<span class="chip g-${l.task.d < 0 ? 'bad' : l.task.d === 0 ? 'info' : 'mute'}">${ic(TYPE_ICON[l.task.type] || 'check')}${esc(l.task.due)}</span>`);
  chips.push(`<span class="chip g-${l.cold ? 'bad' : 'mute'}">${ic('history')}${esc(l.contact)}</span>`);
  if (l.stale) chips.push(`<span class="chip g-warn">${ic('clock')}ממתין</span>`);
  return `<li class="a-lead"><span class="score g-${scoreTone(l)}">${l.score}</span><div class="a-txt"><b>${esc(l.name)}</b><span class="m">${meta(l)}</span><div class="a-chips">${chips.join('')}</div></div>
  <div class="a-acts"><button class="a-ib" aria-label="וואטסאפ ל${esc(l.name)}">${ic('message-circle')}</button><button class="a-ib" aria-label="פעולות על ${esc(l.name)}">${ic('ellipsis')}</button></div></li>`;
}
function funnel(m) {
  const act = 's1', as = stageAgg(act), st = stg(act);
  const open = D.stages.filter(s => !s.terminal);
  const sub = `${D.today.open} לידים פתוחים · <bdi>${esc(D.today.value)}</bdi>`;
  if (m === 'phone') {
    return phone('funnel', `<div class="a-head2"><div><h1 class="a-h1">משפך</h1><p class="a-sub">${sub}</p></div><div style="display:flex;gap:8px"><button class="a-ibtn" aria-label="סינון">${ic('sliders-horizontal')}</button><button class="a-ibtn" aria-label="עוד">${ic('ellipsis')}</button></div></div>
    <div class="a-search">${ic('search')}חיפוש לפי שם, אזור או טלפון</div>
    <div class="a-steps" role="tablist">${D.stages.map(s => `<button class="a-step${s.id === act ? ' on' : ''}" style="--sc:${sc(s.id)}" role="tab"><div class="bar"><i></i></div><b>${stageAgg(s.id).count}</b><span>${esc(s.name.replace(' ✓', ''))}</span></button>`).join('')}</div>
    <div class="a-stagehead"><h2>${esc(st.name)}</h2><span>${as.count} לידים · <bdi>${esc(fmtMoney(as.sum))}</bdi></span></div>
    <ul class="a-list">${as.leads.map(leadRow).join('')}</ul><a class="a-addrow">${ic('plus')}הוספת ליד</a>`);
  }
  const rows = as.leads.map(l => `<div class="a-tr"><span class="score g-${scoreTone(l)}">${l.score}</span><div class="nm"><b>${esc(l.name)}</b><small>${esc(l.area)} · ${esc(srcLabel(l.source))}</small></div><div class="c2"><bdi>${esc(l.budget)}</bdi></div><div class="c3${l.cold ? ' cold' : ''}">${esc(l.contact)}</div>
    <div>${l.task ? `<span class="chip g-${l.task.d < 0 ? 'bad' : l.task.d === 0 ? 'info' : 'mute'}">${ic(TYPE_ICON[l.task.type] || 'check')}${esc(l.task.title.length > 26 ? l.task.title.slice(0, 26) + '…' : l.task.title)}</span>` : '<span class="chip">בלי צעד הבא</span>'}</div>
    <div class="ac"><button class="a-ib call" aria-label="שיחה">${ic('phone')}</button><button class="a-ib" aria-label="וואטסאפ">${ic('message-circle')}</button><button class="a-ib" aria-label="עוד">${ic('ellipsis')}</button></div></div>`).join('');
  return desk('funnel', `<div class="a-dhead"><div><h1 class="a-h1">משפך</h1><p class="a-sub">${sub}</p></div><div style="display:flex;gap:10px;align-items:center"><div class="a-search">${ic('search')}חיפוש לפי שם, אזור או טלפון</div><button class="btn btn-sec">${ic('sliders-horizontal')}סינון</button><button class="btn btn-pri">${ic('plus')}ליד חדש</button></div></div>
  ${tabs('funnel', 'a-dtabs')}
  <div class="a-dstages">${D.stages.map(s => { const g = stageAgg(s.id); return `<button class="a-dst${s.id === act ? ' on' : ''}" style="--sc:${sc(s.id)}"><small>${esc(s.name.replace(' ✓', ''))}</small><b>${g.count}</b><span><bdi>${esc(fmtMoney(g.sum))}</bdi></span></button>`; }).join('')}</div>
  <div class="a-table"><div class="a-th"><span>ציון</span><span>ליד</span><span>תקציב</span><span>קשר אחרון</span><span>הצעד הבא</span><span></span></div>${rows}<a class="a-tfoot">${ic('plus')}הוספת ליד לשלב ${esc(st.name)}</a></div>`);
}

window.PXA = { today, funnel, phone, desk, tabs, topbar, navPhone, sidebar, ledger, row, leadRow, sc, RAMP, funnelMini, tasksCard, focusCard, activityCard };
})();
