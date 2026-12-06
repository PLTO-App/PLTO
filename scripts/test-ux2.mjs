// בדיקת העיצוב והניווט החדשים (html.ux2): ניווט במובייל ובדסקטופ, הוספה מהירה, תפריט "עוד", לשוניות אזור,
// מסך היום, חזרה לעיצוב הקודם (?ui=classic ומתג בהגדרות), ברירת המחדל (עיצוב קודם) וההודעה החד פעמית, וניגודיות טקסט במסכים הראשיים.
// רצה על הממשק האמיתי עם Supabase מדומה, ולכן לא נוגעת בנתונים חיים.
// שימוש: node scripts/test-ux2.mjs
import { startHarness } from './lib/harness.mjs';

const fails = [];
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`✓ ${name}`); } else { fails.push(name); console.log(`✗ ${name}${detail ? ': ' + detail : ''}`); }
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// נתוני בדיקה קבועים: שורות בכל קבוצות "היום", בלי תלות בתאריך הריצה
async function seedToday(page) {
  await page.evaluate(() => {
    const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    const first = State.stages.slice().sort((a, b) => a.order - b.order)[0].id;
    const mk = (id, extra) => ({ id, name: 'ליד ' + id, phone: '0501234567', stage: first, source: 'call', budget_max: 250000, tags: [], notes: '', last_contact: null, next_followup: null, created_at: iso(0), ...extra });
    State.tasks = [];
    State.leads = [
      mk('a1', { next_followup: iso(-2), last_contact: iso(-4), created_at: iso(-20) }),
      mk('a2', { next_followup: iso(0), last_contact: iso(-2), created_at: iso(-9) }),
      mk('a3', {}),
    ];
    App.go('dashboard');
  });
  await page.waitForTimeout(350);
}

// כמות גדולה של לידים בכל הקבוצות (איחור, היום, חדשים, תשומת לב, לקוחות), לבדיקת מרכז הפעולות
async function seedMany(page, n) {
  await page.evaluate(n => {
    const iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
    const st = State.stages.slice().sort((a, b) => a.order - b.order);
    const first = st[0].id, won = (st.find(s => isWonStage(s.id)) || st[st.length - 1]).id;
    const mid = st.filter(s => s.id !== first && s.id !== won).map(s => s.id);
    State.tasks = [];
    State.leads = Array.from({ length: n }, (_, i) => {
      const k = i % 20, o = { id: 'L' + i, name: 'ליד ' + i, phone: '0501234567', stage: mid[i % mid.length] || first, source: 'call', budget_max: i % 3 ? 300000 : 0, tags: [], notes: '', created_at: iso(-(i % 40)), last_contact: iso(-(i % 12) - 1), next_followup: iso(3 + (i % 20)) };
      if (k < 2) o.next_followup = iso(-1 - (i % 6));
      else if (k < 4) o.next_followup = iso(0);
      else if (k < 6) { o.stage = first; o.last_contact = null; o.next_followup = null; o.created_at = iso(-(i % 6)); }
      else if (k < 9) { o.next_followup = null; o.created_at = iso(-15 - (i % 20)); }
      else if (k === 9) { o.stage = won; o.next_followup = iso(-(i % 3)); }
      return o;
    });
    App.go('dashboard');
  }, n);
  await page.waitForTimeout(350);
}

const visibleBox = (page, sel) => page.evaluate(s => {
  const e = document.querySelector(s); if (!e) return null;
  const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
  return { shown: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0, w: r.width, h: r.height, l: r.left, r: r.right, t: r.top, b: r.bottom };
}, sel);

const sheetLabels = page => page.evaluate(() => [...document.querySelectorAll('.as-item')].map(b => b.textContent.trim().replace(/\s+/g, ' ')));
const closeSheet = async page => { await page.keyboard.press('Escape'); await page.waitForTimeout(250); };

// ═══ מובייל 390px ═══════════════════════════════════════════════════════
{
  const { page, ctx, errors, close } = await startHarness({ touch: true, viewport: { width: 390, height: 844 }, ui: 'new' });
  const BASE = new URL(page.url()).origin;
  await seedToday(page);

  check('העיצוב החדש פעיל כשנבחר במכשיר (plto_ui=new)', await page.evaluate(() => document.documentElement.classList.contains('ux2')));

  // ניווט תחתון: חמישה פריטים, היעד הנכון, מגע של 44px לפחות
  const bn = await page.evaluate(() => [...document.querySelectorAll('#bottom-nav .bottom-nav-item')].map(e => { const r = e.getBoundingClientRect(); return { s: e.dataset.screen, w: r.width, h: r.height, t: e.textContent.trim() }; }));
  check('בניווט התחתון חמישה פריטים בסדר היום, לקוחות, הוספה, משפך, עוד', eq(bn.map(x => x.s), ['dashboard', 'leads', 'add', 'pipeline', 'more']) && /היום/.test(bn[0].t) && /הוספה/.test(bn[2].t) && /משפך/.test(bn[3].t) && /עוד/.test(bn[4].t), JSON.stringify(bn.map(x => x.t)));
  check('כל פריטי הניווט התחתון לפחות 44px', bn.every(x => x.w >= 44 && x.h >= 44), JSON.stringify(bn.map(x => [Math.round(x.w), Math.round(x.h)])));
  const fab = await visibleBox(page, '#fab-btn');
  check('כפתור ההוספה הצף הישן מוסתר (ההוספה בניווט)', !fab || !fab.shown);

  // כפתורי תמיכה ונגישות: בתוך הפס העליון הדביק, לא מעל התוכן
  const fl = await page.evaluate(() => {
    const tb = document.querySelector('.ux2-topbar').getBoundingClientRect();
    const box = s => { const e = document.querySelector(s); if (!e || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, onTop: !!hit && (hit === e || e.contains(hit)) }; };
    return { tb: { t: tb.top, b: tb.bottom }, sup: box('#support-fab-btn'), a11y: box('#a11y-fab') };
  });
  const inBar = b => !!b && b.t >= fl.tb.t && b.b <= fl.tb.b;
  check('במובייל כפתורי התמיכה והנגישות בתוך הפס העליון', inBar(fl.sup) && inBar(fl.a11y), JSON.stringify(fl));
  check('כפתורי התמיכה והנגישות לפחות 44px, זמינים ללחיצה ולא חופפים זה לזה', fl.sup.w >= 44 && fl.sup.h >= 44 && fl.a11y.w >= 44 && fl.a11y.h >= 44 && fl.sup.onTop && fl.a11y.onTop && (fl.sup.r <= fl.a11y.l || fl.a11y.r <= fl.sup.l), JSON.stringify(fl));
  await page.evaluate(() => { window.scrollTo({ top: 900, behavior: 'instant' }); });
  await page.waitForTimeout(350);
  const stuck = await page.evaluate(() => ({ top: document.querySelector('.ux2-topbar').getBoundingClientRect().top, y: scrollY }));
  check('הפס העליון נשאר דבוק למעלה בגלילה (והכפתורים איתו)', stuck.y > 300 && Math.abs(stuck.top) < 1, JSON.stringify(stuck));
  await page.evaluate(() => { window.__sup = 0; Support.open = () => { window.__sup++; }; });
  await page.click('#support-fab-btn');
  check('לחיצה על כפתור התמיכה בפס העליון קוראת לפתיחת התמיכה הקיימת', await page.evaluate(() => window.__sup === 1));
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(250);

  for (const [item, screen] of [['leads', 'leads'], ['pipeline', 'pipeline'], ['dashboard', 'dashboard']]) {
    await page.click(`#bottom-nav .bottom-nav-item[data-screen="${item}"]`);
    await page.waitForTimeout(250);
    const st = await page.evaluate(i => ({ screen: State.screen, cur: document.querySelector(`#bottom-nav .bottom-nav-item[data-screen="${i}"]`).getAttribute('aria-current') }), item);
    check(`ניווט תחתון: ${item} פותח את ${screen} ומסומן כנוכחי`, st.screen === screen && st.cur === 'page', JSON.stringify(st));
  }

  // לשוניות אזור
  const tabs = await page.evaluate(() => [...document.querySelectorAll('#ux2-tabs .ux2-tab')].map(t => t.textContent.trim().replace(/\d+$/, '')));
  check('במסך היום לשוניות האזור: היום, משימות, יומן', eq(tabs, ['היום', 'משימות', 'יומן']), JSON.stringify(tabs));
  await page.click('#ux2-tabs .ux2-tab[data-go="tasks"]'); await page.waitForTimeout(250);
  check('לשונית משימות פותחת את המשימות ומסומנת', await page.evaluate(() => State.screen === 'tasks' && document.querySelector('#ux2-tabs .ux2-tab.active')?.dataset.go === 'tasks'));
  await page.click('#ux2-tabs .ux2-tab[data-go="calendar"]'); await page.waitForTimeout(250);
  check('לשונית יומן פותחת את היומן', await page.evaluate(() => State.screen === 'calendar'));
  await page.evaluate(() => App.go('dashboard')); await page.waitForTimeout(250);

  // הוספה מהירה: אותן פעולות קיימות
  await page.click('#bottom-nav .bottom-nav-item[data-screen="add"]'); await page.waitForTimeout(350);
  let labels = await sheetLabels(page);
  check('הוספה מהירה מציעה ליד, משימה, תיעוד וייבוא', labels.length >= 4 && labels.some(l => /משימה חדשה/.test(l)) && labels.some(l => /תיעוד שיחה/.test(l)) && labels.some(l => /ייבוא/.test(l)), JSON.stringify(labels));
  const addMin = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.as-item')].map(b => b.getBoundingClientRect().height)));
  check('פריטי ההוספה המהירה לפחות 44px', addMin >= 44, String(addMin));
  await page.locator('.as-item', { hasText: 'משימה חדשה' }).click(); await page.waitForTimeout(350);
  check('"משימה חדשה" פותח את חלון המשימה הקיים', await page.evaluate(() => !document.getElementById('modal-add-task').classList.contains('hidden')));
  await page.evaluate(() => closeModal('modal-add-task'));
  await page.click('#bottom-nav .bottom-nav-item[data-screen="add"]'); await page.waitForTimeout(350);
  await page.locator('.as-item').first().click(); await page.waitForTimeout(350);
  check('הפריט הראשון פותח את חלון הליד הקיים', await page.evaluate(() => !document.getElementById('modal-add-lead').classList.contains('hidden')));
  await page.evaluate(() => closeModal('modal-add-lead'));

  // תפריט "עוד": כל שאר המסכים, בלי תיבת דואר, "הגדרות" פעם אחת
  await page.click('#bottom-nav .bottom-nav-item[data-screen="more"]'); await page.waitForTimeout(350);
  labels = await sheetLabels(page);
  check('תפריט "עוד" מכיל אנליטיקס, מרכז כלים, שיתופי פעולה ושירותי שיווק', ['אנליטיקס', 'מרכז כלים', 'שיתופי פעולה', 'שירותי שיווק'].every(w => labels.some(l => l.includes(w))), JSON.stringify(labels));
  check('בתפריט "עוד" פריט אחד עם "הגדרות" ואין תיבת דואר', labels.filter(l => l.includes('הגדרות')).length === 1 && !labels.some(l => /תיבת דואר/.test(l)));
  await page.locator('.as-item', { hasText: 'אנליטיקס' }).click(); await page.waitForTimeout(350);
  const mo = await page.evaluate(() => ({ screen: State.screen, cur: document.querySelector('#bottom-nav .bottom-nav-item[data-screen="more"]').getAttribute('aria-current') }));
  check('אנליטיקס נפתח מתוך "עוד", ו"עוד" מסומן כנוכחי', mo.screen === 'analytics' && mo.cur === 'page', JSON.stringify(mo));

  // מסך היום
  await seedToday(page);
  const today = await page.evaluate(() => {
    const stats = [...document.querySelectorAll('.ap-ledger .ap-stat')].map(x => ({ cls: x.className, n: x.querySelector('b')?.textContent.trim() }));
    const btns = [...document.querySelectorAll('.ap-row .ap-ib, .ap-focus .ap-btn, .ap-focus .ap-lk, .ap-sg, .ap-more')].map(b => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height }; });
    return {
      stats, rows: document.querySelectorAll('.ap-row').length, btns,
      focus: document.querySelector('.ap-focus h2')?.textContent.trim(),
      seg: [...document.querySelectorAll('.ap-sg')].map(x => x.firstChild.textContent.trim() + ':' + x.querySelector('b').textContent),
    };
  });
  check('ספר הספירות: דורשים טיפול ראשון, ואחריו פתוחים ושווי', today.stats.length === 3 && today.stats[0].cls.includes('need') && today.stats[0].n === '3', JSON.stringify(today.stats));
  check('הצעד הבא: הליד הדחוף ביותר (באיחור) מוצג בכרטיס המיקוד', today.focus === 'ליד a1', today.focus);
  check('מרכז הפעולות: שישה מסננים עם ספירה, ושתי שורות אחרי הצעד הבא', eq(today.seg, ['הכול:2', 'באיחור:0', 'להיום:1', 'חדשים:1', 'תשומת לב:0', 'לקוחות:0']) && today.rows === 2, JSON.stringify(today));
  check('בכרטיס הצעד הבא, בשורות ובמסננים כל יעד לחיצה לפחות 44px', today.btns.length > 8 && today.btns.every(b => b.w >= 44 && b.h >= 44), JSON.stringify(today.btns.filter(b => b.w < 44 || b.h < 44)));
  await page.click('.ap-sg:nth-child(3)'); await page.waitForTimeout(150);
  const filt = await page.evaluate(() => ({ rows: document.querySelectorAll('.ap-row').length, on: document.querySelector('.ap-sg.on')?.firstChild.textContent.trim(), pressed: document.querySelector('.ap-sg.on')?.getAttribute('aria-pressed'), name: document.querySelector('.ap-row .ap-txt b')?.textContent, focused: document.activeElement?.classList.contains('ap-sg') }));
  check('מסנן "להיום" מציג שורה אחת, מסומן, והמיקוד נשאר על המסנן', filt.rows === 1 && filt.on === 'להיום' && filt.pressed === 'true' && filt.name === 'ליד a2' && filt.focused, JSON.stringify(filt));
  const orange = await page.evaluate(() => { const c = e => e && getComputedStyle(e).backgroundColor; return { count: c(document.querySelector('.ap-sg.on b')), tab: c(document.querySelector('#ux2-tabs .ux2-tab-n')), cta: c(document.querySelector('.ap-ib.call')) }; });
  check('כתום רק במונה המסנן הפעיל. הלשונית והפעולה הראשית לא כתומות', orange.count === 'rgb(214, 99, 41)' && orange.tab !== 'rgb(214, 99, 41)' && orange.cta === 'rgb(12, 124, 89)', JSON.stringify(orange));
  // כמות גדולה: תקרה של שש שורות בטלפון, "הצגת עוד" מגלה את השאר, והמסנן מתאפס לספירה הנכונה
  await seedMany(page, 400);
  await page.evaluate(() => { Today._f = 'all'; Today._extra = 0; Today.render(); });
  const big = await page.evaluate(() => ({ rows: document.querySelectorAll('.ap-row').length, more: document.querySelector('.ap-more')?.textContent.trim(), h: document.documentElement.scrollHeight, over: document.documentElement.scrollWidth - innerWidth }));
  check('400 לידים: בטלפון מוצגות שש שורות ויש "הצגת עוד", בלי גלישה אופקית', big.rows === 6 && /^הצגת עוד \(\d+\)/.test(big.more) && big.over <= 0, JSON.stringify(big));
  await page.click('.ap-center .ap-more'); await page.waitForTimeout(200);
  const step = await page.evaluate(() => ({ rows: document.querySelectorAll('.ap-center .ap-row').length, more: document.querySelector('.ap-center .ap-more')?.textContent.trim(), focusIdx: [...document.querySelectorAll('.ap-center .ap-row')].findIndex(r => r.contains(document.activeElement)) }));
  check('הצגת עוד מגלה 20 שורות בכל לחיצה והמיקוד עובר לשורה הראשונה החדשה', step.rows === 26 && /^הצגת עוד/.test(step.more) && step.focusIdx === 6, JSON.stringify(step));
  for (let i = 0; i < 12 && await page.$('.ap-center .ap-more'); i++) { await page.click('.ap-center .ap-more'); await page.waitForTimeout(60); }
  const all = await page.evaluate(() => ({ rows: document.querySelectorAll('.ap-center .ap-row').length, more: !!document.querySelector('.ap-center .ap-more'), total: document.querySelector('.ap-sg b')?.textContent }));
  check('אחרי לחיצות חוזרות מוצגות כל השורות וכפתור "הצגת עוד" נעלם', all.more === false && String(all.rows) === all.total, JSON.stringify(all));
  await seedToday(page);

  // אין גלישה אופקית במסכים הראשיים
  const overflow = [];
  for (const s of ['dashboard', 'leads', 'pipeline', 'tasks', 'calendar', 'analytics', 'settings', 'tools']) {
    await page.evaluate(x => App.go(x), s); await page.waitForTimeout(300);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) overflow.push(s);
  }
  check('אין גלישה אופקית ב-390px במסכים הראשיים', overflow.length === 0, overflow.join(', '));

  // ניגודיות טקסט (WCAG AA) במסכים הראשיים
  const audit = () => {
    const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
    const blend = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
    const bgOf = el => {
      const stack = [];
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== 'none') return null;
        const c = parse(cs.backgroundColor);
        if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; }
      }
      let base = { r: 255, g: 255, b: 255, a: 1 };
      for (let i = stack.length - 1; i >= 0; i--) base = blend(stack[i], base);
      return base;
    };
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue.trim(); if (!t) continue;
      const el = n.parentElement; if (!el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity < .5 || cs.display === 'none' || parseFloat(cs.fontSize) < 6) continue;
      if (el.closest('.hidden,[hidden],[disabled],.settings-arrow,.level-icon')) continue;
      if (!/[\p{L}\p{N}]/u.test(t.replace(/\p{Extended_Pictographic}/gu, ''))) continue; // אימוג'י בלבד
      const fg = parse(cs.color); const bg = bgOf(el); if (!fg || !bg) continue;
      const f = fg.a < 1 ? blend(fg, bg) : fg;
      const L1 = lum(f), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
      const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
      if (ratio < need) out.push(`${(typeof el.className === 'string' && el.className.split(' ')[0]) || el.tagName} "${t.slice(0, 18)}" ${ratio.toFixed(2)}`);
    }
    return out;
  };
  const low = [];
  for (const s of ['dashboard', 'leads', 'pipeline', 'tasks', 'analytics', 'settings']) {
    await page.evaluate(x => App.go(x), s); await page.waitForTimeout(350);
    (await page.evaluate(audit)).forEach(x => low.push(s + ': ' + x));
  }
  check('ניגודיות טקסט AA במסכים הראשיים', low.length === 0, low.slice(0, 6).join(' | '));

  // מתג המראה בהגדרות ונתיב החזרה לעיצוב הקודם
  await page.evaluate(() => App.go('settings')); await page.waitForTimeout(350);
  check('במסך בלי אזור (הגדרות) פס הלשוניות לא תופס מקום', await page.evaluate(() => { const t = document.getElementById('ux2-tabs'); return !t || t.getBoundingClientRect().height === 0; }));
  const look = await page.evaluate(() => {
    const c = document.querySelector('#settings-body .ux2-look'); if (!c) return null;
    return { btns: [...c.querySelectorAll('button')].map(b => ({ ui: b.dataset.ui, pressed: b.getAttribute('aria-pressed'), h: b.getBoundingClientRect().height })), isSection: c.classList.contains('settings-section') };
  });
  check('בהגדרות יש מתג מראה עם עיצוב חדש (פעיל) ועיצוב קודם, ובגובה 44px לפחות', !!look && look.btns.length === 2 && look.btns[0].ui === 'new' && look.btns[0].pressed === 'true' && look.btns[1].pressed === 'false' && look.btns.every(b => b.h >= 44) && !look.isSection, JSON.stringify(look));

  // הניווט של המתג טוען את הכתובת עם ?ui=classic, והדף נטען בלי העיצוב החדש
  await ctx.route(u => u.href.startsWith(BASE + '/?'), async r => {
    const res = await r.fetch();
    const body = (await res.text()).replace(/\s+integrity="[^"]*"/g, '').replace(/\s+crossorigin="[^"]*"/g, '');
    await r.fulfill({ response: res, body });
  });
  await Promise.all([page.waitForURL(/ui=classic/), page.locator('#settings-body .ux2-look button[data-ui="classic"]').click()]);
  await page.waitForFunction(() => typeof App !== 'undefined' && typeof App.loginDemo === 'function', null, { timeout: 15000 });
  check('מעבר לעיצוב הקודם: הדף נטען בלי html.ux2 והבחירה נשמרת', await page.evaluate(() => !document.documentElement.classList.contains('ux2') && localStorage.getItem('plto_ui') === 'classic'));
  await page.evaluate(() => { App.loginDemo(); State.isDemo = false; });
  await page.waitForSelector('#app-shell:not(.hidden)'); await page.waitForTimeout(500);
  // בדמו, שחזור ?s=settings אחרי רענון מציג חלון הרשמה (הגדרות חסומות בדמו). סוגרים אותו כמו משתמש
  await page.evaluate(() => DemoLock.hide());
  const classic = await page.evaluate(() => {
    const vis = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
    return { fab: vis('#fab-btn'), tabs: vis('#ux2-tabs'), ux2nav: !!document.getElementById('ux2-nav'), items: document.querySelectorAll('#bottom-nav .bottom-nav-item').length, addItem: !!document.querySelector('#bottom-nav [data-screen="add"]') };
  });
  check('בעיצוב הקודם חוזרים הכפתור הצף והניווט המקורי, בלי לשוניות ובלי ניווט חדש', classic.fab && !classic.tabs && !classic.ux2nav && !classic.addItem, JSON.stringify(classic));
  await page.evaluate(() => App.go('settings')); await page.waitForTimeout(350);
  check('גם בעיצוב הקודם בהגדרות יש מתג שמחזיר לעיצוב החדש', await page.evaluate(() => { const b = document.querySelector('#settings-body .ux2-look button[data-ui="new"]'); return !!b && b.getAttribute('aria-pressed') === 'false'; }));
  await Promise.all([page.waitForURL(/ui=new/), page.locator('#settings-body .ux2-look button[data-ui="new"]').click()]);
  await page.waitForFunction(() => typeof App !== 'undefined', null, { timeout: 15000 });
  check('חזרה לעיצוב החדש מהמתג', await page.evaluate(() => document.documentElement.classList.contains('ux2') && localStorage.getItem('plto_ui') === 'new'));

  check('מובייל: אין שגיאות JS', errors.length === 0, errors.join(' | '));
  await close();
}

// ═══ דסקטופ 1280px ══════════════════════════════════════════════════════
{
  const { page, errors, close } = await startHarness({ viewport: { width: 1280, height: 800 }, ui: 'new' });
  await seedToday(page);

  const sb = await visibleBox(page, '#sidebar');
  check('בדסקטופ סרגל הצד מוצג', !!sb && sb.shown && sb.w >= 200);
  const bnb = await visibleBox(page, '#bottom-nav');
  check('בדסקטופ הניווט התחתון מוסתר', !bnb || !bnb.shown);
  const areas = await page.evaluate(() => [...document.querySelectorAll('#ux2-nav .ux2-ni')].map(b => b.querySelector('.ux2-lbl').textContent.trim()));
  check('בסרגל שישה אזורים ו"עוד"', eq(areas, ['היום', 'לקוחות', 'משפך', 'ביצועים', 'ספרייה', 'צוות ושותפים', 'עוד']), JSON.stringify(areas));
  check('בסרגל כפתור "הוספה חדשה"', await page.evaluate(() => /הוספה חדשה/.test(document.querySelector('.ux2-sb-add')?.textContent || '')));
  check('בסרגל אין תיבת דואר', await page.evaluate(() => !/תיבת דואר/.test(document.getElementById('sidebar').innerText)));
  const sbf = await page.evaluate(() => {
    const b = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, shown: r.width > 0 && getComputedStyle(e).display !== 'none' }; };
    const fixedVisible = ['#support-fab-btn', '#a11y-fab'].filter(s => { const e = document.querySelector(s); return e && getComputedStyle(e).display !== 'none'; });
    return { sup: b('.ux2-sb-support'), a11y: b('#sidebar-a11y-btn'), fixedVisible };
  });
  check('בדסקטופ תמיכה ונגישות בשורה בתחתית הסרגל (לפחות 44px), בלי כפתורים צפים מעל התוכן', !!sbf.sup && sbf.sup.shown && sbf.sup.h >= 44 && !!sbf.a11y && sbf.a11y.shown && sbf.a11y.h >= 44 && sbf.fixedVisible.length === 0, JSON.stringify(sbf));
  await page.evaluate(() => { window.__sup = 0; Support.open = () => { window.__sup++; }; });
  await page.click('.ux2-sb-support');
  check('בדסקטופ לחיצה על "תמיכה" בסרגל קוראת לפתיחת התמיכה הקיימת', await page.evaluate(() => window.__sup === 1));

  for (const [area, screen] of [['clients', 'leads'], ['funnel', 'pipeline'], ['perf', 'analytics'], ['library', 'tools'], ['team', 'partners'], ['today', 'dashboard']]) {
    await page.click(`#ux2-nav .ux2-ni[data-area="${area}"]`); await page.waitForTimeout(250);
    const st = await page.evaluate(a => ({ screen: State.screen, cur: document.querySelector(`#ux2-nav .ux2-ni[data-area="${a}"]`).getAttribute('aria-current') }), area);
    check(`סרגל: ${area} פותח את ${screen} ומסומן כנוכחי`, st.screen === screen && st.cur === 'page', JSON.stringify(st));
  }

  await page.click('.ux2-sb-add'); await page.waitForTimeout(350);
  let labels = await sheetLabels(page);
  const panel = await visibleBox(page, '.as-panel');
  check('בדסקטופ ההוספה החדשה נפתחת כתפריט בתוך המסך עם ארבע פעולות לפחות', labels.length >= 4 && labels.some(l => /משימה חדשה/.test(l)) && !!panel && panel.l >= 0 && panel.r <= 1280 && panel.t >= 0 && panel.b <= 800, JSON.stringify([labels, panel]));
  await closeSheet(page);

  await page.click('#ux2-nav .ux2-ni[data-area="more"]'); await page.waitForTimeout(350);
  labels = await sheetLabels(page);
  const pop = await visibleBox(page, '.as-panel');
  check('"עוד" נפתח כתפריט בתוך המסך עם משימות והגדרות', labels.some(l => l.includes('משימות')) && labels.some(l => l.includes('הגדרות')) && !!pop && pop.l >= 0 && pop.r <= 1280 && pop.t >= 0 && pop.b <= 800, JSON.stringify([labels.length, pop]));
  await closeSheet(page);

  await page.click('.sidebar-footer [data-screen="settings"]'); await page.waitForTimeout(300);
  const set = await page.evaluate(() => ({ screen: State.screen, more: document.querySelector('#ux2-nav .ux2-ni[data-area="more"]').classList.contains('active'), foot: document.querySelector('.sidebar-footer [data-screen="settings"]').classList.contains('active') }));
  check('הגדרות מהסרגל: המסך נפתח, ו"עוד" לא מסומן בנוסף', set.screen === 'settings' && !set.more && set.foot, JSON.stringify(set));

  // מסך היום בדסקטופ: ספר הספירות בשורה אחת, כרטיס הצעד הבא, ובלי גלישה אופקית
  await seedToday(page);
  const hero = await page.evaluate(() => {
    const st = [...document.querySelectorAll('.ap-ledger .ap-stat')].map(x => x.getBoundingClientRect());
    return { oneRow: st.length === 3 && st.every(r => Math.abs(r.top - st[0].top) < 2), focus: !!document.querySelector('.ap-focus'), overflow: document.documentElement.scrollWidth - innerWidth };
  });
  check('בדסקטופ ספר הספירות בשורה אחת, יש כרטיס הצעד הבא ואין גלישה אופקית', hero.oneRow && hero.focus && hero.overflow <= 0, JSON.stringify(hero));
  const logo = await page.evaluate(() => { const i = document.querySelector('#sidebar .ux2-lockup img'); return { ok: !!i && i.complete && i.naturalWidth > 0, text: document.querySelector('#sidebar .lk-sales')?.textContent }; });
  check('בסרגל הצד הלוגו הרשמי נטען, עם "Sales"', logo.ok && logo.text === 'Sales', JSON.stringify(logo));

  check('דסקטופ: אין שגיאות JS', errors.length === 0, errors.join(' | '));
  await close();
}

// ═══ ברירת מחדל והודעה חד פעמית ═══════════════════════════════════════════
{
  const reload = async (page, url) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => { try { return typeof App.loginDemo === 'function'; } catch (_e) { return false; } }, null, { timeout: 15000 });
    await page.evaluate(() => { App.loginDemo(); State.isDemo = false; });
    await page.waitForSelector('#app-shell:not(.hidden)');
    await page.waitForTimeout(500);
  };
  const state = page => page.evaluate(() => ({ ux2: document.documentElement.classList.contains('ux2'), offer: document.querySelectorAll('.ux2-offer').length, ui: localStorage.getItem('plto_ui'), seen: localStorage.getItem('plto_ui_offer') }));

  // מכשיר חדש: העיצוב הקודם, והצעה אחת
  let { page, errors, close } = await startHarness({ touch: true, viewport: { width: 390, height: 844 } });
  const url = page.url().split('?')[0];
  const s0 = await state(page);
  check('מכשיר חדש: העיצוב הקודם הוא ברירת המחדל (בלי html.ux2) ומוצגת הודעה אחת', !s0.ux2 && s0.offer === 1 && s0.ui === null && s0.seen === '1', JSON.stringify(s0));
  const ob = await page.evaluate(() => [...document.querySelectorAll('.ux2-offer button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), w: r.width, h: r.height }; }));
  check('בהודעה שני כפתורים, לפחות 44px', ob.length === 2 && ob.every(b => b.h >= 44 && b.w >= 44), JSON.stringify(ob));
  await page.click('.ux2-offer-no'); await page.waitForTimeout(100);
  check('"לא עכשיו" סוגר את ההודעה ולא בוחר עיצוב', (await state(page)).offer === 0 && (await state(page)).ui === null);
  await reload(page, url);
  const s1 = await state(page);
  check('אחרי סגירה ורענון: עדיין העיצוב הקודם וההודעה לא חוזרת', !s1.ux2 && s1.offer === 0, JSON.stringify(s1));
  check('בעיצוב הקודם אין שגיאות JS בהצגת ההודעה', errors.length === 0, errors.join(' | '));
  await close();

  // התעלמות מההודעה: גם בלי סגירה היא מוצגת פעם אחת בלבד
  ({ page, errors, close } = await startHarness({ touch: true, viewport: { width: 390, height: 844 } }));
  const u2 = page.url().split('?')[0];
  const t0 = await state(page);
  await reload(page, u2);
  const t1 = await state(page);
  check('הודעה שלא נסגרה לא חוזרת ברענון (חד פעמית)', t0.offer === 1 && t1.offer === 0 && !t1.ux2, JSON.stringify([t0, t1]));
  await close();

  // בחירה: העיצוב החדש נשמר, ההודעה לא חוזרת, וחזרה לקודם אפשרית
  ({ page, errors, close } = await startHarness({ touch: true, viewport: { width: 390, height: 844 } }));
  const u3 = page.url().split('?')[0];
  await Promise.all([page.waitForURL(/ui=new/), page.click('.ux2-offer-go')]);
  await page.waitForLoadState('domcontentloaded');
  const c0 = await state(page);
  check('"לנסות את העיצוב החדש" מפעיל את העיצוב החדש ושומר את הבחירה במכשיר', c0.ux2 && c0.ui === 'new', JSON.stringify(c0));
  await reload(page, u3);
  const c1 = await state(page);
  check('אחרי בחירה: העיצוב החדש נשאר בכניסה הבאה וההודעה לא חוזרת', c1.ux2 && c1.offer === 0, JSON.stringify(c1));
  await page.evaluate(() => App.go('settings')); await page.waitForTimeout(300);
  check('אפשר לחזור לעיצוב הקודם מההגדרות', await page.evaluate(() => !!document.querySelector('.ux2-look button[data-ui="classic"]')));
  await close();

  // מי שבחר עיצוב קודם: לא מוצעת לו הודעה
  ({ page, errors, close } = await startHarness({ touch: true, viewport: { width: 390, height: 844 }, ui: 'classic' }));
  const k0 = await state(page);
  check('מי שבחר מראש עיצוב קודם: אין הודעה', !k0.ux2 && k0.offer === 0, JSON.stringify(k0));
  await close();
}

// ═══ תיקוני הסגירה: כרטיס ההישגים, כפילות מדדים, לידים חמים וניסוח "הזמנת חבר" ═════
{
  const probe = async ui => {
    const { page, errors, close } = await startHarness({ viewport: { width: 1280, height: 900 }, ui });
    await seedToday(page);
    await page.evaluate(() => { Dashboard.render(); });
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const shown = e => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
      const kpi = [...document.querySelectorAll('#kpi-row .kpi-card')].map(e => ({ k: e.dataset.kpi, shown: shown(e) }));
      const gam = document.getElementById('gamify-widget');
      const PICTO = /\p{Extended_Pictographic}/u;
      const gamText = gam ? [...gam.querySelectorAll('*')].filter(e => shown(e)).map(e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')).join('') : '';
      const lbl = [...document.querySelectorAll('.dash-growth-stat-lbl')].map(e => e.textContent.trim());
      const sup = document.querySelector('.ux2-sb-support');
      return {
        kpi, gamShown: shown(gam), gamPicto: PICTO.test(gamText), gamIcons: gam ? gam.querySelectorAll('.ux-gi svg').length : 0,
        hot: shown(document.getElementById('dash-hot-leads')) || shown(document.getElementById('dash-hot-header')),
        lbl, sup: sup ? sup.textContent.trim() : null,
      };
    });
    await close();
    return { r, errors };
  };

  const nw = await probe('new');
  const byKey = k => nw.r.kpi.find(x => x.k === k);
  check('עיצוב חדש: כרטיסי "לידים חדשים" ו"עסקאות שנסגרו" מוצגים', !!byKey('new') && byKey('new').shown && !!byKey('closed') && byKey('closed').shown, JSON.stringify(nw.r.kpi));
  check('עיצוב חדש: "עסקאות פעילות" ו"שווי צינור" מוסתרים כי הם חוזרים על ספר הספירות', !!byKey('active') && !byKey('active').shown && !!byKey('value') && !byKey('value').shown, JSON.stringify(nw.r.kpi));
  if (nw.r.gamShown) check('עיצוב חדש: בכרטיס ההישגים אין אימוג\'י, יש אייקונים אחידים', !nw.r.gamPicto && nw.r.gamIcons > 0, JSON.stringify({ picto: nw.r.gamPicto, icons: nw.r.gamIcons }));
  else check('עיצוב חדש: כרטיס ההישגים לא מוצג במצב הבדיקה (לא נבדק)', true);
  check('עיצוב חדש: אזור הלידים החמים מוסתר כשה-AI כבוי', !nw.r.hot, JSON.stringify(nw.r));
  check('עיצוב חדש: הסרגל מציג "תמיכה"', nw.r.sup === 'תמיכה', String(nw.r.sup));
  check('עיצוב חדש: בכרטיס ההזמנה כתוב "הזמנת חבר" ולא "הפנה עכשיו"', nw.r.lbl.length > 0 && nw.r.lbl.every(t => t !== 'הפנה עכשיו') && nw.r.lbl.includes('הזמנת חבר'), JSON.stringify(nw.r.lbl));
  check('עיצוב חדש: אין שגיאות JS בתיקוני הסגירה', nw.errors.length === 0, nw.errors.join(' | '));

  const cl = await probe('classic');
  check('עיצוב קודם: ארבעת כרטיסי המדדים נשארים מוצגים', cl.r.kpi.length === 4 && cl.r.kpi.every(x => x.shown), JSON.stringify(cl.r.kpi));
  if (cl.r.gamShown) check('עיצוב קודם: כרטיס ההישגים משאיר את האימוג\'י', cl.r.gamPicto && cl.r.gamIcons === 0, JSON.stringify({ picto: cl.r.gamPicto, icons: cl.r.gamIcons }));
  check('עיצוב קודם: גם שם הכפתור בכרטיס ההזמנה "הזמנת חבר"', cl.r.lbl.every(t => t !== 'הפנה עכשיו'), JSON.stringify(cl.r.lbl));
  check('עיצוב קודם: אין שגיאות JS', cl.errors.length === 0, cl.errors.join(' | '));
}

console.log(`\n${passed} עברו, ${fails.length} נכשלו`);
process.exit(fails.length ? 1 : 0);
