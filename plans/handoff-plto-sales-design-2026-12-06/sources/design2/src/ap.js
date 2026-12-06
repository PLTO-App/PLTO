// A+ : וריאציה A עם מרכז הפעולות והמסננים (מסך היום) ועם כל שלבי המשפך בדסקטופ. מבוסס על רכיבי A ועל אותם נתוני דמו.
(function () {
'use strict';
const { D, esc, ic, stg, GM, fmtMoney, rowsFlat, splitWhy, stageAgg, scoreTone, openTasks, srcLabel, TYPE_ICON } = PX;
const A = window.PXA, sc = A.sc, RAMP = A.RAMP;
const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');
const SEG = [['all', 'הכול'], ['overdue', 'באיחור'], ['today', 'להיום'], ['fresh', 'חדשים'], ['attention', 'תשומת לב'], ['clients', 'לקוחות']];
const LIM = { phone: 6, desktop: 8 };
const st = { filter: 'all', more: false };

/* ---------- מרכז הפעולות ---------- */
const queue = () => rowsFlat().slice(1);                       // הליד הראשון מוצג בכרטיס המיקוד ולכן לא נספר ברשימה
const countOf = (rest, k) => k === 'all' ? rest.length : rest.filter(r => r.key === k).length;
function seg(rest) {
  return `<div class="ap-seg" role="tablist" aria-label="סינון לפי סוג">${SEG.map(s => `<button type="button" class="ap-sg${st.filter === s[0] ? ' on' : ''}" role="tab" aria-selected="${st.filter === s[0]}" data-f="${s[0]}">${s[1]}<b>${countOf(rest, s[0])}</b></button>`).join('')}</div>`;
}
function pRow(r) {
  const l = r.lead, w = splitWhy(r), g = GM[r.key];
  return `<li class="ap-row g-${g.cls}"><div class="ap-txt"><b>${esc(l.name)}</b><span class="why">${esc(w.text)}${w.rel ? `<span class="rel"> · ${esc(w.rel)}</span>` : ''}</span>
  <div class="ap-meta"><span class="chip g-${g.cls}">${ic(g.icon)}${g.chip}</span>${l.value ? `<span class="ap-val"><bdi>${esc(l.value)}</bdi></span>` : ''}</div></div>
  <div class="ap-acts"><button type="button" class="a-ib call" aria-label="שיחה עם ${esc(l.name)}">${ic('phone')}</button><button type="button" class="a-ib" aria-label="וואטסאפ ל${esc(l.name)}">${ic('message-circle')}</button><button type="button" class="a-ib" aria-label="עוד פעולות על ${esc(l.name)}">${ic('ellipsis')}</button></div></li>`;
}
function dRow(r) {
  const l = r.lead, w = splitWhy(r), g = GM[r.key];
  return `<div class="ap-dr g-${g.cls}"><div class="who"><span class="ap-av" aria-hidden="true">${esc(initials(l.name))}</span><div class="ap-txt"><b>${esc(l.name)}</b><span class="why">${esc(w.text)}${w.rel ? `<span class="rel"> · ${esc(w.rel)}</span>` : ''}</span></div></div>
  <div><span class="chip g-${g.cls}">${ic(g.icon)}${g.chip}</span></div><div class="vl"><bdi>${esc(l.value || '')}</bdi></div>
  <div class="ap-acts"><button type="button" class="a-ib call" aria-label="שיחה עם ${esc(l.name)}">${ic('phone')}</button><button type="button" class="a-ib" aria-label="וואטסאפ ל${esc(l.name)}">${ic('message-circle')}</button><button type="button" class="a-ib" aria-label="עוד פעולות על ${esc(l.name)}">${ic('ellipsis')}</button></div></div>`;
}
function center(m) {
  const rest = queue(), all = st.filter === 'all' ? rest : rest.filter(r => r.key === st.filter);
  const lim = LIM[m], shown = st.more ? all : all.slice(0, lim), left = all.length - shown.length;
  const head = `<header class="ap-ch"><div><h2>מרכז פעולות</h2><p>${rest.length} נוספים אחרי הצעד הבא</p></div><button type="button" class="ap-sort" aria-haspopup="menu">${ic('list-filter')}לפי דחיפות</button></header>${seg(rest)}`;
  const more = left > 0 ? `<button type="button" class="ap-more" data-more="1">הצגת עוד (${left})${ic('chevron-down', 'ic-18')}</button>` : '';
  if (!all.length) return `<section class="ap-center" aria-label="מרכז פעולות">${head}<div class="ap-list"><p class="ap-empty">אין כאן עוד מה לטפל</p></div></section>`;
  if (m === 'phone') return `<section class="ap-center" aria-label="מרכז פעולות">${head}<ul class="ap-list">${shown.map(pRow).join('')}</ul>${more}</section>`;
  return `<section class="ap-center" aria-label="מרכז פעולות">${head}<div class="ap-table"><div class="ap-th"><span>ליד והסיבה לטיפול</span><span>סטטוס</span><span style="text-align:end">שווי</span><span></span></div>${shown.map(dRow).join('')}${left > 0 ? `<button type="button" class="ap-tfoot" data-more="1">הצגת עוד (${left})${ic('chevron-down', 'ic-18')}</button>` : ''}</div></section>`;
}
function today(m) {
  const rows = rowsFlat(), f = rows[0];
  if (m === 'phone') {
    return A.phone('today', `<div class="a-date">${esc(D.meta.dateText)}</div><h1 class="a-h1">שלום, ${esc(D.meta.agent)}</h1>${A.ledger()}${A.focusCard(f, rows.length)}${center('phone')}<div style="margin-top:22px">${A.funnelMini()}</div><div style="margin-top:16px">${A.tasksCard()}</div>`);
  }
  return A.desk('today', `<div class="a-phead"><div><div class="a-date">${esc(D.meta.dateText)}</div><h1 class="a-h1">שלום, ${esc(D.meta.agent)}</h1></div>${A.ledger()}</div>${A.tabs('today', 'a-dtabs')}
  <div class="a-cols" style="margin-top:20px"><div>${A.focusCard(f, rows.length)}${center('desktop')}</div><aside class="a-rail">${A.funnelMini()}${A.tasksCard()}${A.activityCard()}</aside></div>`);
}

/* ---------- משפך: כל השלבים בדסקטופ ---------- */
function strip() {
  const W = 1000, H = 76, cy = H / 2, n = D.stages.length, g = 10.3, lw = (W - (n - 1) * g) / n;
  const cnt = D.stages.map(s => stageAgg(s.id).count), mx = Math.max(...cnt), hh = c => 8 + 30 * (c / mx);
  let p = '';
  for (let k = 0; k < n; k++) {
    const hr = k === 0 ? hh(cnt[0]) : (hh(cnt[k - 1]) + hh(cnt[k])) / 2, hl = k === n - 1 ? hh(cnt[k]) : (hh(cnt[k]) + hh(cnt[k + 1])) / 2;
    const xr = W - k * (lw + g), xl = xr - lw;
    p += `<polygon points="${xr.toFixed(1)},${(cy - hr).toFixed(1)} ${xl.toFixed(1)},${(cy - hl).toFixed(1)} ${xl.toFixed(1)},${(cy + hl).toFixed(1)} ${xr.toFixed(1)},${(cy + hr).toFixed(1)}" fill="${RAMP[k]}"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${p}</svg>`;
}
function laneCard(l) {
  const tone = l.task ? (l.task.d < 0 ? 'bad' : l.task.d === 0 ? 'info' : 'mute') : (l.cold ? 'bad' : 'mute');
  const chip = l.task ? `<span class="chip g-${tone}">${ic(TYPE_ICON[l.task.type] || 'check')}${esc(l.task.due)}</span>` : `<span class="chip g-${tone}">${ic('history')}${esc(l.contact)}</span>`;
  return `<article class="ap-lc"><div class="top"><div><b>${esc(l.name)}</b><small>${esc(l.area)}</small></div><span class="score g-${scoreTone(l)}">${l.score}</span></div>
  <div class="vv"><bdi>${esc(l.value || '')}</bdi></div>${chip}
  <div class="la"><button type="button" class="c" aria-label="שיחה עם ${esc(l.name)}">${ic('phone')}</button><button type="button" aria-label="וואטסאפ ל${esc(l.name)}">${ic('message-circle')}</button><button type="button" aria-label="העברה לשלב הבא">${ic('chevron-left')}</button></div></article>`;
}
function funnel(m) {
  if (m === 'phone') return A.funnel('phone');                 // בטלפון נשאר A כמו שהוא
  const sub = `${D.today.open} לידים פתוחים · <bdi>${esc(D.today.value)}</bdi>`;
  const lanes = D.stages.map((s, k) => {
    const g = stageAgg(s.id);
    return `<section class="ap-lane" style="--sc:${RAMP[k]}" aria-label="${esc(s.name.replace(' ✓', ''))}"><header class="ap-lh"><div class="t"><h3>${esc(s.name.replace(' ✓', ''))}</h3><span class="n">${g.count}</span></div><span class="sum"><bdi>${esc(fmtMoney(g.sum))}</bdi></span></header>${g.leads.map(laneCard).join('')}<a class="ap-ladd">${ic('plus', 'ic-16')}הוספת ליד</a></section>`;
  }).join('');
  return `<div class="app a-app a-desk">${A.sidebar('funnel')}<main class="main"><div class="a-wrap wide">
  <div class="a-dhead"><div><h1 class="a-h1">משפך</h1><p class="a-sub">${sub}</p></div><div style="display:flex;gap:10px;align-items:center"><div class="a-search">${ic('search')}חיפוש לפי שם, אזור או טלפון</div><button type="button" class="btn btn-sec">${ic('sliders-horizontal')}סינון</button><button type="button" class="btn btn-pri">${ic('plus')}ליד חדש</button></div></div>
  ${A.tabs('funnel', 'a-dtabs')}
  <div class="ap-fwrap"><div class="ap-finner"><section class="ap-strip"><h3>תמונת המשפך<span>עובי הפס לפי מספר הלידים בשלב</span></h3>${strip()}</section>
  <div class="ap-board">${lanes}</div></div></div></div></main></div>`;
}

/* ---------- דגימת פונט (להשוואת פונטים בלבד) ---------- */
function specimen(m) {
  const tr = [['תמר לוי', '78', '₪250K'], ['מיכל רוזן', '64', '₪1.2M'], ['משפחת כץ', '91', '₪900K']];
  return `<div class="sp"><div class="a-date">${esc(D.meta.dateText)}</div><h1 class="a-h1">שלום, ${esc(D.meta.agent)}</h1>
  <div class="sp-grid">
  <div class="sp-card"><h3>כותרת</h3><div class="big">הצעד הבא, 1 מתוך 11</div></div>
  <div class="sp-card"><h3>מספרים</h3><div class="sp-nums"><span>11</span><span>12</span><span><bdi>₪3.3M</bdi></span><span>0501234567</span><span>95%</span></div></div>
  <div class="sp-card"><h3>גוף טקסט</h3><p>דירה חדשה ברחוב בן יהודה, קיבלה מפתחות לפני חודש. רוצה סגנון סקנדינבי עם גוונים חמים. חשוב שיהיה פרקטי, שני ילדים קטנים.</p><p class="s">ניסיון שלישי למיכל רוזן, ערב: לפני 3 ימים</p></div>
  <div class="sp-card"><h3>משקלים</h3><div class="sp-w"><span style="font-weight:400">400 · מערכת מכירות לעסקים</span><span style="font-weight:500">500 · מערכת מכירות לעסקים</span><span style="font-weight:600">600 · מערכת מכירות לעסקים</span><span style="font-weight:700">700 · מערכת מכירות לעסקים</span><span style="font-weight:800">800 · מערכת מכירות לעסקים</span></div></div>
  <div class="sp-card"><h3>תגיות וכפתורים</h3><div class="sp-row"><span class="chip g-bad">${ic('alarm-clock')}באיחור</span><span class="chip g-info">${ic('calendar-check')}להיום</span><span class="chip g-ok">${ic('user-plus')}חדש</span><span class="chip g-warn">${ic('triangle-alert')}תשומת לב</span></div><div class="sp-row"><button class="btn btn-pri">${ic('phone')}שיחה</button><button class="btn btn-sec">סימון כטופל</button></div></div>
  <div class="sp-card"><h3>שורות נתונים</h3>${tr.map(x => `<div class="sp-tr"><b>${x[0]}</b><span>${x[1]}</span><span><bdi>${x[2]}</bdi></span></div>`).join('')}<p class="s">Sales · PLTO · CRM · WhatsApp</p></div>
  </div></div>`;
}

/* ---------- הצעות לנושאים הפתוחים מסבב 1: הגדרות, נעילה, קופה. הדמיה בלבד. התוכן לקוח ממסכים אמיתיים בקוד הקיים ---------- */
const tile = n => `<span class="st-ic">${ic(n)}</span>`;
const stRow = (icon, label, sub, tail) => `<a class="st-row${tail === 'danger' ? ' danger' : ''}">${tile(icon)}<div class="st-tx"><b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${Array.isArray(tail) ? `<span class="chip g-${tail[0]}">${esc(tail[1])}</span>` : tail === 'danger' ? '' : ic('chevron-left', 'st-chev')}</a>`;
const ST = [
  ['account', 'החשבון', [['user', 'פרטים אישיים', `${D.meta.agentFull}, ronit@studio-ronit.co.il`, 'c'], ['key-round', 'שינוי סיסמה', 'שליחת אימייל לאיפוס סיסמה', 'c']]],
  ['security', 'אבטחה', [['lock-keyhole', 'נעילת PIN', 'מגן על פרטי הלקוחות אם הטלפון נשאר פתוח או עובר יד', ['mute', 'כבויה']]]],
  ['business', 'העסק', [['building-2', D.meta.tenant, '', ['info', 'Pro']], ['target', 'תחום העסק', 'עיצוב פנים ואדריכלות', 'c']]],
  ['connections', 'חיבורים', [['message-circle', 'WhatsApp עסקי', 'חיבור דרך Twilio', ['warn', 'לא הוגדר']], ['plug', 'Webhook של Make', 'אופציונלי', ['mute', 'לא מחובר']], ['calendar', 'Google Calendar', 'הוספה מהירה ליומן מכל פגישה ומשימה', ['ok', 'פעיל']], ['bot', 'AI, Claude', 'פעיל ומאובטח בצד השרת', ['ok', 'פעיל']]]],
  ['billing', 'מנוי', [['credit-card', 'ניהול מנוי', 'ביטול, שינוי תוכנית, קבלות', 'c'], ['file-text', 'תנאי שימוש ופרטיות', '', 'c']]],
  ['team', 'הצוות', [['users', 'ניהול סוכנים במערכת', 'הזמנת סוכנים, מושבים בשימוש', 'c']]],
  ['look', 'מראה המערכת', null],
  ['help', 'עזרה ותמיכה', [['headphones', 'שליחת פנייה לתמיכה', '', 'c'], ['mail', 'יצירת קשר במייל', 'info@plto.app', 'c'], ['lightbulb', 'הצעת רעיון לשיפור', '', 'c']]],
  ['other', 'אחר', [['wand-sparkles', 'הצגת אשף ההגדרות מחדש', '', 'c'], ['accessibility', 'נגישות והצהרת נגישות', '', 'c'], ['log-out', 'יציאה מהמערכת', '', 'danger']]],
];
const lookCard = () => `<div class="st-look"><p>אפשר לעבור בין העיצוב החדש לעיצוב הקודם בכל רגע. הנתונים והפעולות זהים בשניהם.</p><div class="st-seg" role="group" aria-label="מראה המערכת"><button type="button" class="on" aria-pressed="true">עיצוב חדש</button><button type="button" aria-pressed="false">עיצוב קודם</button></div></div>`;
const stGroup = g => `<section class="st-g" id="st-${g[0]}"><h2>${g[1]}</h2><div class="st-card">${g[2] ? g[2].map(r => stRow(r[0], r[1], r[2], r[3] === 'c' ? 'c' : r[3])).join('') : lookCard()}</div></section>`;
function settings(m) {
  const profile = `<div class="st-prof"><span class="st-av">${esc(D.meta.initials)}</span><div class="st-tx"><b>${esc(D.meta.agentFull)}</b><span>${esc(D.meta.role)}</span></div><span class="chip g-info">Pro</span></div>`;
  if (m === 'phone') return `<div class="app a-app">${A.topbar()}<main class="scroll"><h1 class="a-h1">הגדרות</h1>${profile}${ST.map(stGroup).join('')}</main>${A.navPhone('more')}</div>`;
  const nav = `<nav class="st-nav" aria-label="קבוצות הגדרות">${ST.map((g, i) => `<a class="${g[0] === 'look' ? 'on' : ''}">${g[1]}</a>`).join('')}</nav>`;
  return A.desk('x', `<h1 class="a-h1">הגדרות</h1><div class="st-cols"><div>${profile}${ST.map(stGroup).join('')}</div>${nav}</div>`).replace(/<a class="a-sn">(<svg[^>]*><use href="#i-sliders-horizontal"\/><\/svg>)הגדרות/, '<a class="a-sn on">$1הגדרות');
}
const lk = { pin: 0, hint: false };
function lock(m) {
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" class="lk-key" data-k="${n}" aria-label="${n}">${n}</button>`).join('');
  return `<div class="lk-screen"><div class="lk-col">
  <div class="lk-brand">${PX.lockup('a-lock', 96)}</div>
  <div class="lk-badge">${ic('lock-keyhole', 'ic-28')}</div>
  <h1>קוד PIN לכניסה</h1><p class="lk-sub">ארבע ספרות</p>
  <div class="lk-dots" role="img" aria-label="${lk.pin} מתוך 4 ספרות">${[0, 1, 2, 3].map(i => `<i class="${i < lk.pin ? 'f' : ''}"></i>`).join('')}</div>
  <div class="lk-pad">${keys}<span></span><button type="button" class="lk-key" data-k="0" aria-label="0">0</button><button type="button" class="lk-key lk-del" data-k="del" aria-label="מחיקת ספרה">${ic('delete', 'ic-24')}</button></div>
  <div class="lk-foot"><button type="button" class="lk-lnk">שכחתי את הקוד, יציאה מהחשבון</button><button type="button" class="lk-lnk acc" data-hint="1" aria-expanded="${lk.hint}">לא רוצים קוד בכל כניסה?</button>${lk.hint ? `<p class="lk-hint">אחרי הזנת הקוד אפשר לבטל את הנעילה בהגדרות, בקבוצת האבטחה.</p>` : ''}</div>
  </div></div>`;
}
// החבילות כפי שהן בקוד הקיים (Billing.PLANS, כשה-AI כבוי). אין שינוי במחירים ובתוכן.
const PLANS = [
  { n: 'Solo', price: '₪179', lim: '1 סוכן · 200 לידים', ann: 124, sav: 658, f: ['סוכן 1 בלבד', 'עד 200 לידים פעילים', 'לוח Kanban + פייפליין', 'תזכורות WhatsApp', 'אפליקציה מובייל'] },
  { n: 'צוות', price: '₪349', lim: '3 סוכנים כלולים · עד 7', ann: 249, sav: 1198, feat: true, f: ['3 סוכנים כלולים, עד 7 בתוספת תשלום', 'עד 1,000 לידים פעילים', 'לוח Kanban + פייפליין', 'תזכורות WhatsApp', 'אפליקציה מובייל'] },
  { n: 'סוכנות', price: '₪549', lim: '10 סוכנים כלולים · עד 25', ann: 399, sav: 1798, f: ['10 סוכנים כלולים, עד 25 בתוספת תשלום', 'לידים ללא הגבלה', 'לוח Kanban + פייפליין', 'תזכורות WhatsApp', 'אפליקציה מובייל'] },
];
const pw = { sent: '' };
function paywall(m) {
  const cards = PLANS.map(p => `<article class="pw-plan${p.feat ? ' feat' : ''}">${p.feat ? `<span class="pw-badge">${ic('star', 'ic-16')}הכי פופולרי</span>` : ''}
    <div class="pw-ph"><h2>${p.n}</h2><span class="chip g-mute">${ic('users')}${p.lim}</span></div>
    <div class="pw-price"><b>${p.price}</b><span>לחודש</span></div><p class="pw-ann">שנתי, ₪${p.ann} לחודש · חיסכון ₪${p.sav.toLocaleString('en-US')}</p>
    <ul class="pw-f">${p.f.map(x => `<li>${ic('check', 'ic-18')}${esc(x)}</li>`).join('')}</ul>
    <button type="button" class="btn ${p.feat ? 'btn-pri' : 'btn-sec'} pw-cta" data-plan="${p.n}"${pw.sent ? ' disabled' : ''}>שמרו לי מקום, ${p.n}</button><p class="pw-launch">מחיר השקה, יעלה בהמשך</p></article>`).join('');
  const note = pw.sent ? `<div class="pw-sent" role="status">${ic('circle-check', 'ic-24')}<p>קיבלנו את הבקשה לחבילת ${esc(pw.sent)}. ניצור איתך קשר תוך 24 שעות לסגירת המנוי, והנתונים שמורים.</p></div>` : `<p class="pw-note">בחירת חבילה, ונחזור אליך תוך 24 שעות לסגירת המנוי. הנתונים שמורים.</p>`;
  return `<div class="app a-app pw-app"><header class="a-bar">${PX.lockup('a-lock', m === 'phone' ? 64 : 84)}<span></span></header><main class="scroll pw-main"><div class="pw-wrap">
  <div class="pw-hero"><span class="pw-ic">${ic('shield-check', 'ic-28')}</span><h1>הניסיון הסתיים, הנתונים שלך בטוחים</h1><p>הלידים, הנכסים והמשימות שלך שמורים בחינם עוד 25 ימים, בלי כרטיס אשראי. בחירת תוכנית מאפשרת להמשיך לעבוד בלי הפרעה.</p></div>
  <div class="pw-plans">${cards}</div>
  <div class="pw-trust"><span>${ic('shield-check', 'ic-18')}ביטול בכל עת</span><span>${ic('lock')}הנתונים שלך מאובטחים</span><span>${ic('headphones', 'ic-18')}תמיכה בעברית</span></div>${note}
  <div class="pw-acts"><button type="button" class="btn btn-sec">חזרה לבית</button><button type="button" class="btn btn-ghost">יציאה</button></div></div></main></div>`;
}

// אינטראקציה בהדמיה בלבד: מסננים והצגת עוד. אין שמירה ואין נתונים אמיתיים.
function rerender() {
  const sx = window.scrollX, sy = window.scrollY, pos = ['.scroll', '.main'].map(s => { const e = document.querySelector(s); return e ? e.scrollTop : 0; });
  window.__render(window.__lastP);
  ['.scroll', '.main'].forEach((s, i) => { const e = document.querySelector(s); if (e) e.scrollTop = pos[i]; });
  window.scrollTo(sx, sy);
  const on = document.querySelector('.ap-sg.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  try { parent.postMessage({ plto: 'size', h: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) }, '*'); } catch (e) {}
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-f]'), mo = e.target.closest('[data-more]'), k = e.target.closest('[data-k]'), h = e.target.closest('[data-hint]'), pl = e.target.closest('[data-plan]');
  if (f) { st.filter = f.dataset.f; st.more = false; rerender(); } else if (mo) { st.more = true; rerender(); }
  else if (k) { lk.pin = k.dataset.k === 'del' ? Math.max(0, lk.pin - 1) : Math.min(4, lk.pin + 1); rerender(); }
  else if (h) { lk.hint = !lk.hint; rerender(); }
  else if (pl && !pl.disabled) { pw.sent = pl.dataset.plan; rerender(); }
});
window.PXAP = { today, funnel, specimen, settings, lock, paywall, center, strip, laneCard, seg, pRow, dRow, state: st, lk, pw };
})();
