(function () {
'use strict';
const { D, esc, ic, lockup, lead, stg, fmtMoney, stageAgg, srcLabel, scoreTone, rowsFlat, openTasks, doneTasks, lum, TYPE_ICON } = PX;
const dShort = D.meta.dateText.split(', ')[1].replace(/ \d{4}$/, '');
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const VAR = v => (v === 'a' ? window.PXA : window.PXB);
const STAGE = v => D.stages.map(s => VAR(v).sc(s.id));
const Gsvg = '<svg class="gg" viewBox="0 0 24 24" aria-hidden="true"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>';
const fld = (label, icon, inner, cls, help) => `<label class="k-f"><span class="k-lbl">${label}</span><div class="k-in ${cls || ''}">${icon ? ic(icon, 'ic-18') : ''}${inner}</div>${help || ''}</label>`;

/* ---------- כניסה ---------- */
function loginCard() {
  return `<div class="k-lcard">
    <h2 class="k-ltitle">ברוכים הבאים</h2>
    <div class="k-trial">${ic('gift', 'ic-18')}<span>45 יום ניסיון בחינם, ללא כרטיס אשראי</span></div>
    <button class="btn btn-lg k-google" type="button">${Gsvg}כניסה והרשמה עם Google</button>
    <div class="k-div"><span>לחלופין, עם אימייל וסיסמה</span></div>
    ${fld('אימייל', 'mail', '<input type="email" placeholder="מה המייל שלך?" dir="ltr" tabindex="-1" autocomplete="off">')}
    ${fld('סיסמה', 'lock', '<input type="password" placeholder="••••••••" tabindex="-1" autocomplete="off"><button class="k-eye" type="button" aria-label="הצגת סיסמה">' + ic('eye', 'ic-18') + '</button>')}
    <a class="k-forgot">שכחתי סיסמה</a>
    <button class="btn btn-pri btn-lg k-cta" type="button">התחלה בחינם</button>
    <p class="k-legal">בהרשמה מסכימים ל<a>תנאי השימוש ומדיניות הפרטיות</a></p>
  </div>`;
}
const VERT = [['house', 'נדל"ן'], ['palette', 'עיצוב ואדריכלות'], ['scale', 'עריכת דין']];
const pills = () => `<div class="k-pills">${VERT.map(x => `<span class="k-pill">${ic(x[0])}${x[1]}</span>`).join('')}<span class="k-pill m">ועוד</span></div>`;
const CAPS_B = [['users', 'ניהול', 'לידים ולקוחות במקום אחד', '#4B8BF5'], ['bell', 'תזכורות', 'כל צעד הבא בזמן', '#F59B23'], ['circle-check', 'תוצאה', 'ליווי עד לסגירה', '#12A56B']];
const CAPS_A = [['users', 'ניהול', 'לידים ולקוחות במקום אחד'], ['bell', 'תזכורות', 'כל צעד הבא בזמן'], ['circle-check', 'תוצאה', 'ליווי עד לסגירה']];
function login(v, m) {
  const art = ART[v.toUpperCase()].hero(m === 'phone' ? 168 : 400);
  const caps = (v === 'a' ? CAPS_A : CAPS_B).map(c => `<div class="k-cap"><span class="ci"${c[3] ? ` style="--c:${c[3]}"` : ''}>${ic(c[0], 'ic-18')}</span><div><b>${c[1]}</b><small>${c[2]}</small></div></div>`).join('');
  const hero = `<section class="k-hero">${lockup('k-lock', m === 'phone' ? 116 : 150)}<span class="k-eyebrow">${ic('target', 'ic-18')}מערכת המכירות לעסקים</span><h1>פותחים חשבון ומתחילים לעבוד</h1><p>המערכת מוכנה, ההרשמה לוקחת פחות מדקה</p>${m === 'desktop' ? `<div class="k-caps">${caps}</div>` : ''}<div class="k-art">${art}</div></section>`;
  if (m === 'phone') return `<div class="app k-login">${hero}${loginCard()}${pills()}</div>`;
  return `<div class="app k-login"><section class="k-formside">${loginCard()}${pills()}</section>${hero}</div>`;
}

/* ---------- עזרי דפי תיעוד ---------- */
const head = (v, t, s) => `<header class="k-dh"><div><h1>${t}</h1><p>${s}</p></div><span class="k-tag">${ic(v === 'a' ? 'sparkles' : 'layout-dashboard', 'ic-16')}וריאציה ${v.toUpperCase()}, ${v === 'a' ? 'רגועה' : 'מרכז פיקוד'}</span></header>`;
const sec = (t, sub, inner) => `<section class="k-sec"><h2>${t}${sub ? `<small>${sub}</small>` : ''}</h2>${inner}</section>`;
const box = (t, inner, cls) => `<div class="k-box ${cls || ''}">${t ? `<h3>${t}</h3>` : ''}${inner}</div>`;

/* ---------- רכיבים ---------- */
function btns(v) {
  const onDark = v === 'a' ? `<button class="btn btn-ondark">${ic('phone')}שיחה</button><button class="btn btn-outdark">${ic('message-circle')}וואטסאפ</button>` : `<button class="btn btn-ondark">${ic('phone')}שיחה</button><button class="btn btn-outdark">${ic('message-circle')}וואטסאפ</button>`;
  return sec('כפתורים', 'גובה 48, מטרת מגע מינימלית 44 בטלפון', `<div class="k-grid k-g2">
    ${box('סוגים', `<div class="k-row"><button class="btn btn-pri">${ic('phone')}שיחה</button><button class="btn btn-sec">${ic('sliders-horizontal')}סינון</button><button class="btn btn-ghost">${ic('clock')}דחייה למחר</button><button class="btn btn-danger">${ic('trash-2')}מחיקה</button></div>`)}
    ${box('מצבים של כפתור ראשי', `<div class="k-row"><button class="btn btn-pri">רגיל</button><button class="btn btn-pri is-hover">מעבר עכבר</button><button class="btn btn-pri is-focus">פוקוס</button><button class="btn btn-pri"><span class="spin">${ic('loader-circle')}</span>שומר</button><button class="btn btn-pri" disabled>לא זמין</button></div>`)}
    ${box('גדלים ואייקון בלבד', `<div class="k-row"><button class="btn btn-pri btn-lg">גדול, 52</button><button class="btn btn-pri">רגיל, 48</button><button class="btn btn-pri btn-sm">קטן, 36 (מחשב)</button><span class="k-ibtn f">${ic('phone')}</span><span class="k-ibtn o">${ic('message-circle')}</span><span class="k-ibtn g">${ic('ellipsis')}</span></div>`)}
    <div class="k-dark"><h3>על רקע כהה</h3><div class="k-row">${onDark}<button class="btn btn-outdark">${ic('clock')}דחייה</button></div></div>
  </div>`);
}
function chips(v) {
  const V = VAR(v);
  const sc = ['score-hot', 'score-warm', 'score-cool', 'score-cold'].map(c => D.leads.find(l => l.scoreClass === c) || { score: 18, scoreClass: 'score-cold' });
  const scoreEl = l => v === 'a' ? `<span class="score g-${scoreTone(l)}">${l.score}</span>` : V.ring(l.score, scoreTone(l), 46, 'b-ring');
  const st = STAGE(v);
  return sec('תגיות, ציונים ושלבים', 'אותה סמנטיקה כמו באפליקציה הקיימת', `<div class="k-grid k-g3">
    ${box('סטטוס', `<div class="k-row"><span class="chip g-bad">${ic('alarm-clock')}באיחור</span><span class="chip g-info">${ic('calendar-check')}להיום</span><span class="chip g-ok">${ic('user-plus')}חדש</span><span class="chip g-warn">${ic('triangle-alert')}תשומת לב</span><span class="chip g-mute">${ic('handshake')}לקוח</span></div>`)}
    ${box('ציון ליד', `<div class="k-row" style="gap:16px">${sc.map(scoreEl).join('')}</div><span class="k-cap2">חם, חמים, פושר, קר. אותם סף ציונים כמו היום.</span>`)}
    ${box('שלבי משפך', `<div style="display:flex;flex-direction:column;gap:8px">${D.stages.map((s, i) => `<div style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600"><i style="width:14px;height:14px;border-radius:4px;background:${st[i]}"></i>${esc(s.name.replace(' ✓', ''))}<b style="margin-inline-start:auto;font-variant-numeric:tabular-nums">${stageAgg(s.id).count}</b></div>`).join('')}</div>`)}
  </div>`);
}
function forms(v) {
  return sec('טפסים', 'גובה שדה 50, תווית מעל, הודעת שגיאה מתחת', `<div class="k-grid k-g3">
    ${box('שדות טקסט', `${fld('שם הליד', '', '<span class="v" style="color:var(--ph)">לדוגמה, משפחת כהן</span>')}${fld('טלפון', 'phone', '<span class="v" dir="ltr" style="justify-content:flex-end">052-123</span>', 'is-focus')}${fld('אימייל', 'mail', '<span class="v" dir="ltr" style="justify-content:flex-end">dana@</span>', 'is-err', `<div class="k-help err">${ic('circle-alert', 'ic-16')}יש להזין כתובת אימייל תקינה</div>`)}${fld('מקור', 'lock', '<span class="v">נוצר אוטומטית</span>', 'is-dis')}`)}
    ${box('בחירה ותאריך', `${fld('שלב', 'layers', '<span class="v">ליד חדש</span>' + ic('chevron-down', 'ic-18'))}${fld('תאריך', 'calendar', '<span class="v">היום, ' + esc(dShort) + '</span>')}${fld('הערה', '', '<span class="v" style="color:var(--ph);align-items:flex-start">מה סוכם בשיחה?</span>', 'k-ta')}<div style="margin-top:12px"><span class="k-lbl">חיפוש</span><div class="k-in">${ic('search', 'ic-18')}<span class="v" style="color:var(--ph)">שם, אזור או טלפון</span></div></div>`)}
    ${box('בקרות', `<div class="k-chk"><span class="k-box-i on">${ic('check')}</span>שליחת תזכורת בבוקר</div><div class="k-chk"><span class="k-box-i"></span>הוספה ליומן</div><div class="k-chk"><span class="k-rad on"></span>שיחה</div><div class="k-chk"><span class="k-rad"></span>וואטסאפ</div><div class="k-chk"><span class="k-sw on"></span>תזכורות פעילות</div><div class="k-chk"><span class="k-sw"></span>סיכום שבועי</div><div style="margin-top:10px"><span class="k-lbl">מתי לחזור</span><div class="k-quick"><span class="k-q on">היום</span><span class="k-q">מחר</span><span class="k-q">בעוד 3 ימים</span><span class="k-q">בעוד שבוע</span></div></div><div style="margin-top:14px"><div class="k-seg"><span class="on">הכול</span><span>פתוחים</span><span>נסגרו</span></div></div>`)}
  </div>`);
}
const MENU = [['external-link', 'פתיחת כרטיס הליד'], ['phone', 'שיחה'], ['message-circle', 'וואטסאפ'], ['refresh-cw', 'שינוי שלב'], ['calendar-plus', 'קביעת צעד הבא'], ['sticky-note', 'הוספת הערה'], ['pencil', 'עריכה'], ['circle-x', 'לא רלוונטי'], ['trash-2', 'מחיקה']];
function menus(v) {
  const V = VAR(v), l = lead(rowsFlat()[0].leadId);
  const items = MENU.map((m, i) => (i === 7 ? '<div class="k-msep"></div>' : '') + `<div class="k-mi${i === 1 ? ' hov' : ''}${i === 8 ? ' bad' : ''}">${ic(m[0])}${m[1]}</div>`).join('');
  const nav = v === 'a'
    ? `<div style="display:flex;flex-direction:column;gap:4px;width:220px"><a class="a-sn on">${ic('calendar-check')}היום<span class="bd">${openTasks().length}</span></a><a class="a-sn">${ic('users')}לקוחות</a><a class="a-sn">${ic('funnel')}משפך</a></div>`
    : `<div style="display:flex;gap:6px;background:#0D1330;padding:12px;border-radius:16px"><a class="b-rn on">${ic('calendar-check', 'ic-24')}<span>היום</span><span class="bd">${openTasks().length}</span></a><a class="b-rn">${ic('users', 'ic-24')}<span>לקוחות</span></a><a class="b-rn">${ic('funnel', 'ic-24')}<span>משפך</span></a></div>`;
  const tabs = v === 'a' ? V.tabs('today', 'a-dtabs') : V.dtabs([['היום', ''], ['משימות', openTasks().length], ['יומן', '']]);
  return sec('תפריטים וניווט', 'המרת אימוג\'ים לאייקוני Lucide בתפריט הפעולות על ליד', `<div class="k-grid k-g3 k-top">
    ${box('תפריט פעולות על ליד', `<div class="k-menu"><div class="k-mh">${esc(l.name)}<b>${esc(stg(l.stage).name.replace(' ✓', ''))}</b></div>${items}</div>`)}
    ${box('ניווט ראשי', nav + '<span class="k-cap2" style="margin-top:12px">פעיל, רגיל ועם מונה</span>')}
    ${box('לשוניות אזור', `<div style="padding-top:2px">${tabs}</div><span class="k-cap2" style="margin-top:14px">לשונית פעילה מסומנת, ללא קו חותך את הדף</span>`)}
  </div>`);
}
function dialogs(v) {
  const l = lead(rowsFlat()[0].leadId);
  return sec('חלונות', 'גיליון תחתון בטלפון, חלון מרכזי לאישור פעולה', `<div class="k-grid k-g2">
    <div class="k-stage"><div class="k-sheet"><div class="k-handle"></div><h3>קביעת צעד הבא</h3><p class="sub">${esc(l.name)}</p>
      <div class="k-quick" style="margin-bottom:12px"><span class="k-q on">היום</span><span class="k-q">מחר</span><span class="k-q">בעוד 3 ימים</span><span class="k-q">בעוד שבוע</span></div>
      <div class="k-seg" style="width:100%;margin-bottom:12px"><span class="on" style="flex:1;justify-content:center">${ic('phone', 'ic-16')}שיחה</span><span style="flex:1;justify-content:center">${ic('message-circle', 'ic-16')}וואטסאפ</span><span style="flex:1;justify-content:center">${ic('users', 'ic-16')}פגישה</span></div>
      <div class="k-in">${ic('calendar', 'ic-18')}<span class="v">היום, ${esc(dShort)}</span></div>
      <button class="btn btn-pri btn-lg" style="width:100%;margin-top:14px">שמירה</button><button class="btn btn-ghost" style="width:100%;margin-top:4px">ביטול</button></div></div>
    <div class="k-stage c"><div class="k-dlg"><span class="ico">${ic('trash-2', 'ic-24')}</span><h3>מחיקת ליד</h3><p>הליד והפעילות שלו יימחקו לצמיתות. אי אפשר לשחזר אחרי המחיקה.</p><div class="acts"><button class="btn btn-sec">ביטול</button><button class="btn btn-danger" style="background:var(--bad);color:#fff">מחיקה</button></div></div></div>
  </div>`);
}
function charts(v) {
  const srcs = {}; D.leads.forEach(l => { srcs[l.source] = (srcs[l.source] || 0) + 1; });
  const list = Object.entries(srcs).sort((a, b) => b[1] - a[1]), mx = list[0][1];
  const cat = v === 'a' ? ['#0C7C59', '#0C7C59', '#0C7C59', '#0C7C59', '#0C7C59'] : ['#4B8BF5', '#7B52E6', '#F59B23', '#12A56B', '#FF6B2C'];
  const st = STAGE(v), open = D.stages.filter(s => !s.terminal), mv = Math.max(...open.map(s => stageAgg(s.id).sum));
  const gs = D.today.groups.filter(g => g.rows.length), tot = gs.reduce((s, g) => s + g.rows.length, 0), R = 54, C = 2 * Math.PI * R;
  const dc = v === 'a' ? { overdue: '#B42318', today: '#2F4FC9', fresh: '#0A6B4C', attention: '#C98A12', clients: '#8A95A8' } : { overdue: '#C0213B', today: '#4B55E0', fresh: '#12A56B', attention: '#F59B23', clients: '#8C96B2' };
  let off = 0; const arcs = gs.map(g => { const len = g.rows.length / tot * C, a = `<circle cx="70" cy="70" r="${R}" stroke="${dc[g.key]}" stroke-dasharray="${(len - 2).toFixed(1)} ${(C - len + 2).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; off += len; return a; }).join('');
  const lbl = { overdue: 'באיחור', today: 'להיום', fresh: 'חדשים', attention: 'תשומת לב', clients: 'לקוחות' };
  return sec('גרפים', 'נתוני הדמו של האפליקציה, ללא נתונים חדשים', `<div class="k-grid k-g3">
    ${box('לידים לפי מקור', `<div class="k-bars">${list.map((x, i) => `<div class="k-br"><span>${esc(srcLabel(x[0]))}</span><div class="tr"><i style="width:${Math.round(x[1] / mx * 100)}%;--bc:${cat[i] || cat[0]}"></i></div><b>${x[1]}</b></div>`).join('')}</div>`)}
    ${box('שווי פתוח לפי שלב', `<div class="k-cols">${open.map((s, i) => { const g = stageAgg(s.id); return `<div class="k-col"><b><bdi>${esc(fmtMoney(g.sum))}</bdi></b><i style="height:${Math.max(6, Math.round(g.sum / mv * 100))}px;--cc:${st[i]}"></i><span>${esc(s.name.replace(' ✓', ''))}</span></div>`; }).join('')}</div>`)}
    ${box('מה דורש טיפול היום', `<div class="k-donut"><div class="dn"><svg viewBox="0 0 140 140" aria-hidden="true">${arcs}</svg><div class="mid"><b>${tot}</b><span>בתור</span></div></div><div class="k-dl">${gs.map(g => `<div><i style="background:${dc[g.key]}"></i>${lbl[g.key]}<b>${g.rows.length}</b></div>`).join('')}</div></div>`)}
  </div>`);
}
function components(v, m) {
  return `<div class="app k-page"><div class="k-doc">${head(v, 'רכיבי ממשק', 'כפתורים, שדות, תגיות, תפריטים, חלונות וגרפים באותה שפה גרפית כמו מסכי היום והמשפך.')}${btns(v)}${chips(v)}${forms(v)}${menus(v)}${dialogs(v)}${charts(v)}</div></div>`;
}

/* ---------- מצבי מערכת ---------- */
function states(v, m) {
  const A = ART[v.toUpperCase()], won = D.leads.find(l => l.won);
  const sk = [1, 2, 3].map(() => `<div class="k-sk"><i class="a"></i><div class="b"><i style="width:60%"></i><i style="width:85%"></i></div></div>`).join('');
  const dn = doneTasks().length, tot = openTasks().length + dn;
  return `<div class="app k-page"><div class="k-doc">${head(v, 'מצבי מערכת', 'ריק, טעינה, שגיאה, הצלחה, ללא חיבור והישגים. איורים רק היכן שיש בהם ערך.')}
  ${sec('מצבים ריקים', 'איור מקורי, משפט אחד ופעולה אחת', `<div class="k-grid k-g3">
    ${box('', `<div class="k-state">${A.emptyStage(150)}<h3>אין לידים בשלב הזה</h3><p>כשליד עובר לשלב, הוא יופיע כאן.</p><button class="btn btn-pri">${ic('plus')}הוספת ליד</button></div>`)}
    ${box('', `<div class="k-state">${A.allclear(150)}<h3>אין עוד מה לטפל היום</h3><p>כל המשימות של היום בוצעו.</p><button class="btn btn-sec">${ic('users')}מעבר ללידים</button></div>`)}
    ${box('', `<div class="k-state"><span class="k-ibtn" style="width:64px;height:64px;border-radius:20px;background:var(--bad-bg);color:var(--bad);margin-bottom:12px">${ic('cloud-off', 'ic-28')}</span><h3>לא הצלחנו לטעון את הנתונים</h3><p>בדקו את החיבור ונסו שוב. מה שהקלדתם נשמר.</p><button class="btn btn-pri">${ic('rotate-cw')}ניסיון חוזר</button></div>`)}
  </div>`)}
  ${sec('טעינה, הודעות וחיבור', '', `<div class="k-grid k-g3">
    ${box('טעינה, שלד', sk)}
    ${box('הודעות', `<div style="display:flex;flex-direction:column;gap:10px"><div class="k-toast"><span class="ti">${ic('check', 'ic-18')}</span>הצעד הבא נשמר</div><div class="k-toast"><span class="ti" style="--tc:#C0213B">${ic('x', 'ic-18')}</span>לא נשמר, אפשר לנסות שוב<a>נסו שוב</a></div><div class="k-toast"><span class="ti" style="--tc:#4B55E0">${ic('info', 'ic-18')}</span>הליד הועבר לשלב הצעה</div></div>`)}
    ${box('חיבור ושגיאות', `<div style="display:flex;flex-direction:column;gap:10px"><div class="k-banner">${ic('wifi-off')}אין חיבור לאינטרנט. שינויים לא יישמרו עד שהחיבור יחזור.</div><div class="k-banner bad">${ic('circle-alert')}הסשן פג. יש להתחבר מחדש.</div><div style="margin-top:6px"><span class="k-lbl">התקדמות משימות היום</span><div class="k-prog"><i style="width:${Math.round(dn / tot * 100)}%"></i></div><span class="k-cap2">${dn} מתוך ${tot} הושלמו</span></div></div>`)}
  </div>`)}
  ${sec('הישגים', 'חגיגה קטנה ומקצועית, רק ברגעים שבהם באמת נסגרה עסקה', `<div class="k-grid k-g2">
    ${box('', `<div class="k-won">${A.won(96)}<div class="t"><b>העסקה נסגרה${won ? ': ' + esc(won.name) : ''}</b><span>${won && won.value ? `<bdi>${esc(won.value)}</bdi> · ` : ''}שלב אחרון במשפך</span><div style="margin-top:12px"><button class="btn btn-sec btn-sm">${ic('external-link')}פתיחת כרטיס הליד</button></div></div></div>`)}
    ${box('', `<div class="k-won"><span class="k-ibtn" style="width:64px;height:64px;border-radius:20px;background:var(--act-bg);color:var(--act-ink)">${ic('trophy', 'ic-28')}</span><div class="t"><b>${D.leads.filter(l => l.won).length} עסקאות נסגרו</b><span>עד עכשיו, מתוך ${D.leads.length} לידים</span><div class="k-prog" style="margin-top:10px;width:220px"><i style="width:${Math.round(D.leads.filter(l => l.won).length / D.leads.length * 100)}%"></i></div></div></div>`)}
  </div>`)}
  </div></div>`;
}

/* ---------- זהות ---------- */
function swatch(name, varn, role, onv) {
  const hex = cssv(varn), fg = onv || '#FFFFFF';
  const c = ratio(fg, hex);
  return `<div class="k-swc"><div class="c" style="background:${hex};color:${fg}"><span>Aa</span><span>${c.toFixed(1)}:1</span></div><div class="m"><b>${name}</b><code>${hex.toUpperCase()}</code><br>${role}</div></div>`;
}
function identity(v, m) {
  const A = ART[v.toUpperCase()], st = STAGE(v);
  const isA = v === 'a';
  const pal = isA
    ? [['שלד, נייבי', '--chrome', 'פס עליון, לוגו, כרטיס מיקוד', '#FFFFFF'], ['נייבי שני', '--chrome2', 'גרדיאנט הכרטיס', '#FFFFFF'], ['קנבס', '--canvas', 'רקע הדף', cssv('--ink')], ['משטח', '--surface', 'כרטיסים ושדות', cssv('--ink')],
       ['דיו', '--ink', 'כותרות וטקסט', '#FFFFFF'], ['דיו משני', '--muted', 'טקסט תומך', '#FFFFFF'], ['פעולה, ירוק', '--act', 'כפתור ראשי ומצב פעיל', '#FFFFFF'], ['מנטה', '--mint', 'הדגשה על נייבי בלבד', '#0B1A33']]
    : [['שלד, נייבי', '--chrome', 'פס עליון, ניווט, לוח משפך', '#FFFFFF'], ['נייבי עמוק', '--chrome3', 'סרגל צד', '#FFFFFF'], ['קנבס', '--canvas', 'רקע הדף', cssv('--ink')], ['משטח', '--surface', 'כרטיסים', cssv('--ink')],
       ['דיו', '--ink', 'כותרות וטקסט', '#FFFFFF'], ['דיו משני', '--muted', 'טקסט תומך', '#FFFFFF'], ['פעולה, כתום', '--act', 'כפתור ראשי, טקסט נייבי', cssv('--ink')], ['אינדיגו', '--indigo', 'מידע ופעולות משניות', '#FFFFFF']];
  const sem = [['איחור', '--bad', '--bad-bg'], ['מידע', '--info', '--info-bg'], ['תקין', '--ok', '--ok-bg'], ['תשומת לב', '--warn', '--warn-bg'], ['ניטרלי', '--mute', '--mute-bg']];
  return `<div class="app k-page"><div class="k-doc">${head(v, 'זהות עיצובית', isA ? 'בהיר ושקט, נייבי רק בשלד ובכרטיס מיקוד אחד, ירוק עמוק כצבע פעולה.' : 'שלד נייבי עמוק סביב קנבס בהיר, כתום כצבע פעולה, כל מודול בצבע משלו.')}
  ${sec('לוגו ושם המוצר', 'הלוגו הרשמי של PLTO קבוע, ואחריו הכיתוב Sales', `<div class="k-grid k-g2">
    ${box('הנחיות', `<div class="k-lock-demo"><div class="k-lock-box">${lockup('', 150)}</div><div class="k-lock-box" style="padding:14px 18px">${lockup('', 96)}</div></div><ul class="k-note" style="margin-top:14px"><li>הקובץ הרשמי בלבד, ללא שרטוט מחדש ובלי שינוי צבע</li><li>הקובץ לבן, ולכן ממוקם רק על נייבי כהה</li><li>רוחב מינימלי 72 פיקסלים, ריווח סביב שווה לגובה האות P</li><li>Sales בכיתוב נפרד, ${isA ? 'אותיות מרווחות בצבע מנטה עם קו מפריד' : 'בגלולה כתומה שקופה'}</li></ul>`)}
    ${box('אסור', `<div class="k-lock-demo"><div class="k-lock-box l">${ic('ban', 'ic-18')}לוגו לבן על רקע בהיר</div></div><ul class="k-note" style="margin-top:14px"><li class="no">לא ליצור גרסה חלופית או מקוצרת של הלוגו</li><li class="no">לא להעתיק את השפה הגרפית של אתר PLTO לתוך המערכת</li><li class="no">לא להציב אימוג'י או אייקון ליד הלוגו</li></ul>`)}
  </div>`)}
  ${sec('פלטת צבעים', 'המספר בכל אריח הוא יחס הניגודיות של הטקסט על הצבע (AA מ-4.5)', `<div class="k-sw-grid">${pal.map(p => swatch(p[0], p[1], p[2], p[3])).join('')}</div>`)}
  ${sec('צבעי מצב', 'טקסט על רקע בהיר של אותו גוון', `<div class="k-sw-grid k-sw5">${sem.map(s => { const fg = cssv(s[1]), bg = cssv(s[2]); return `<div class="k-swc"><div class="c" style="background:${bg};color:${fg}"><span>Aa</span><span>${ratio(fg, bg).toFixed(1)}:1</span></div><div class="m"><b>${s[0]}</b><code>${fg.toUpperCase()}</code></div></div>`; }).join('')}</div>
  <div class="k-box" style="margin-top:14px"><h3>סולם שלבי המשפך, לפי מיקום בשלב</h3><div class="k-row" style="gap:6px">${D.stages.map((s, i) => `<div style="flex:1;min-width:110px"><div style="height:44px;border-radius:10px;background:${st[i]}"></div><span class="k-cap2">${esc(s.name.replace(' ✓', ''))} <code style="font-family:ui-monospace,monospace;direction:ltr;unicode-bidi:isolate">${st[i].toUpperCase()}</code></span></div>`).join('')}</div></div>`)}
  ${sec('טיפוגרפיה', isA ? 'Assistant, כותרות 800' : 'Rubik, כותרות 800', `<div class="k-box"><div class="k-type">
    <span class="l">כותרת מסך, 28/800</span><span style="font-size:28px;font-weight:800;letter-spacing:-.01em">שלום, ${esc(D.meta.agent)}</span>
    <span class="l">כותרת אזור, 18/800</span><span style="font-size:18px;font-weight:800">בהמשך התור</span>
    <span class="l">גוף, 15.5/500</span><span style="font-size:15.5px;font-weight:500">לחזור ללקוח עם הצעה מעודכנת לפני סוף השבוע</span>
    <span class="l">מידע תומך, 13/600</span><span style="font-size:13px;font-weight:600;color:var(--muted)">שיחה אחרונה לפני 3 ימים · אזור המרכז</span>
    <span class="l">מספרים, 32/800</span><span style="font-size:32px;font-weight:800;font-variant-numeric:tabular-nums"><bdi>${esc(D.today.value)}</bdi> · ${D.today.need}</span></div></div>`)}
  ${sec('צורה, עומק וריווח', isA ? 'קווי מתאר דקים במקום צללים' : 'משטחים עם צל שכבתי', `<div class="k-box"><div class="k-tok"><div><i style="border-radius:${cssv('--r1')}"></i>רדיוס ${cssv('--r1')}</div><div><i style="border-radius:${cssv('--r2')}"></i>רדיוס ${cssv('--r2')}</div><div><i style="border-radius:${cssv('--r3')}"></i>רדיוס ${cssv('--r3')}</div><div><i style="border-radius:${cssv('--r3')};${isA ? 'border:1px solid var(--line2)' : 'border:0;box-shadow:var(--sh1)'}"></i>${isA ? 'קו מתאר' : 'עומק 1'}</div>${isA ? '' : `<div><i style="border:0;border-radius:var(--r3);box-shadow:var(--sh2)"></i>עומק 2</div>`}<div><i style="background:var(--canvas);border:0;display:grid;place-items:center;font-weight:700;color:var(--ink2)">8</i>בסיס ריווח 8</div></div></div>`)}
  ${sec('אייקונים', `Lucide, קו ${isA ? '1.5' : '2'}, גדלים 16, 20, 24`, `<div class="k-box"><div class="k-iconrow">${['calendar-check', 'users', 'funnel', 'phone', 'message-circle', 'mail', 'map-pin', 'banknote', 'clock', 'bell', 'star', 'sparkles', 'handshake', 'target'].map((n, i) => `<span class="k-ic${isA ? '' : (i % 3 === 0 ? ' t' : '')}">${ic(n, 'ic-24')}</span>`).join('')}</div><span class="k-cap2" style="margin-top:12px">${isA ? 'אייקון חשוף, ללא מיכל. צבע דיו, ירוק רק למצב פעיל.' : 'אייקון במיכל צבעוני בגוון המודול. כתום רק לפעולה.'}</span></div>`)}
  ${sec('איורים מקוריים', 'בסגנון הוריאציה, וקטוריים, ללא תלות באיורי האתר', `<div class="k-art-g"><figure class="d">${A.hero(220)}<figcaption>כניסה</figcaption></figure><figure>${A.allclear(150)}<figcaption>הכול טופל</figcaption></figure><figure>${A.emptyStage(150)}<figcaption>שלב ריק</figcaption></figure><figure>${A.won(110)}<figcaption>עסקה נסגרה</figcaption></figure></div>`)}
  </div></div>`;
}

Object.assign(window.PXA, { login: m => login('a', m), components: m => components('a', m), states: m => states('a', m), identity: m => identity('a', m) });
Object.assign(window.PXB, { login: m => login('b', m), components: m => components('b', m), states: m => states('b', m), identity: m => identity('b', m) });
})();
