// בונה viewer3.html: צופה סבב 3, קובץ יחיד. הדמיות בלבד, ללא חיבור לאפליקציה.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { R, esc, bdi, ratio, grade, hsl, kb, stageHTML } from './v3-lib.mjs';
const SP = '/tmp/claude-0/s/001092284543/scratchpad/';
const rd = f => readFileSync(R + f, 'utf-8');
const AP = '<bdi dir="ltr">A+</bdi>';
const fixAp = h => h.replace(/>([^<]*)</g, (m, t) => '>' + t.replace(/A\+/g, AP) + '<');
const must = (s, a, b, what) => { if (!s.includes(a)) throw new Error('לא נמצא: ' + what); return s.replace(a, b); };

// ---------- חומרי סבב 2 (נשמרים כפי שהם, למעט תיקון הניסוח לגבי index.html) ----------
const old = rd('viewer.html');
const css2 = old.match(/<style>([\s\S]*?)<\/style>/)[1];
const sprite = old.match(/<svg width="0" height="0" style="position:absolute" aria-hidden="true">([\s\S]*?)<\/svg>/)[1];
const lockup = old.match(/<span class="lk a"><img[^>]*><span>Sales<\/span><\/span>/)[0];
const slice = (a, b) => { const i = old.indexOf(a), j = old.indexOf(b, i); if (i < 0 || j < 0) throw new Error('slice ' + a); return old.slice(i + a.length, j); };
let pIcons = slice('<div data-page="icons" hidden>', '</div>\n<div data-page="brand" hidden>');
let pBrand = slice('<div data-page="brand" hidden>', '</div>\n<div data-page="assets" hidden>');
let pAssets = slice('<div data-page="assets" hidden>', '</div>\n<div data-page="sum" hidden>');
let pSum2 = slice('<div data-page="sum" hidden>', '</div>\n</main>');
pSum2 = must(pSum2, 'לא שיניתי את <bdi dir="ltr">index.html</bdi>, הנתונים או הלוגיקה, ולא בוצעו commit, push או deploy.',
  'העיצובים החדשים לא הוחלו על <bdi dir="ltr">index.html</bdi>. הקובץ עצמו כן שונה בעץ העבודה מסבב 1 (שכבת <bdi dir="ltr">ux2</bdi>, לא ממוזגת), ולא השתנה בסבבים 2 ו-3. הפירוט המדויק בלשונית "index.html וה-patch". לא בוצעו commit, push או deploy.', 'ניסוח סבב 2');
pSum2 = pSum2.replace('<section class="pg">', '<section class="pg"><div class="banner">סיכום סבב 2 נשמר כפי שהיה. ההחלטות העדכניות נמצאות בלשונית "סיכום סבב 3".</div>');

// ---------- נתונים ----------
const IMGS = {};
for (const f of readdirSync(R + 'topics/img')) IMGS[f.replace(/\.webp$/, '')] = 'data:image/webp;base64,' + readFileSync(R + 'topics/img/' + f).toString('base64');
const FM = JSON.parse(rd('fonts-measure.json'));
const TX = JSON.parse(rd('texts-raw.json'));
const proto = readFileSync(R + 'proto.html', 'utf-8');

// ---------- עובדות על ה-patch והריפו, נמשכות בזמן הבנייה ----------
const git = a => execFileSync('git', ['-C', '/home/user/PLTO', ...a], { encoding: 'utf-8' });
const num = git(['diff', 'HEAD', '--numstat']).trim().split('\n').map(l => l.split('\t'));
const hunks = []; { let cur = null; for (const l of git(['diff', 'HEAD', '-U0', '--', 'index.html']).split('\n')) { if (l.startsWith('@@')) { cur = { h: l.replace(/ @@.*/, ''), a: 0, d: 0 }; hunks.push(cur); } else if (cur && l.startsWith('+') && !l.startsWith('+++')) cur.a++; else if (cur && l.startsWith('-') && !l.startsWith('---')) cur.d++; } }
const idxStat = num.find(r => r[2] === 'index.html'), ntStat = num.filter(r => r[2] !== 'index.html');
const blocks = hunks.filter(h => h.d === 0 && h.a >= 20), edits = hunks.filter(h => !(h.d === 0 && h.a >= 20));
const blkTotal = blocks.reduce((t, h) => t + h.a, 0), edAdd = edits.reduce((t, h) => t + h.a, 0), edDel = edits.reduce((t, h) => t + h.d, 0);
const newTest = readFileSync('/home/user/PLTO/scripts/test-ux2.mjs', 'utf-8').split('\n').length - 1;
const patchFile = SP + 'design2/deliver-r3-patch.txt';
const patchHash = existsSync(patchFile) ? readFileSync(patchFile, 'utf-8').trim() : '';
const R1 = 'bd390e167e3ab48867516f8c03725d67edab2dadbfbe0b2e0ef3e4356f14b0db', R2 = '26f0d75ece654960bdc194588b3ac88a5586b1fb3fdbcf08ae44a9b42b3ff7d2';

// ---------- הגדרות הבמות ----------
const SC = (id, label, devs, tall) => ({ id, label, devs, tall: tall === undefined ? true : tall });
const BOTH = ['phone', 'desktop'];
const DEFS = {
  cmp: { device: 'desktop', screens: [SC('today', 'היום', BOTH), SC('funnel', 'משפך', BOTH)],
    slots: [{ id: 'a', label: 'A', desc: 'כפי שנבחר בסבב 2', p: { v: 'a' } }, { id: 'ap', label: 'A+', desc: 'A עם מרכז הפעולות והמשפך המלא', p: { v: 'ap' } }] },
  pal: { device: 'desktop', screens: [SC('today', 'היום', BOTH), SC('funnel', 'משפך', BOTH)],
    slots: [{ id: 'none', label: 'A+ בלי כתום', tab: 'בלי כתום', p: { v: 'ap', o: false } }, { id: 'ora', label: 'A+ עם הכתום המרוסן', tab: 'כתום מרוסן', desc: '#D66329', p: { v: 'ap', o: true } }, { id: 'b', label: 'B כפי שהוצג בסבב 2', tab: 'B, כתום מלא', desc: '#FF6B2C', p: { v: 'b' } }], hidden: ['b'] },
  fnt: { device: 'phone', screens: [SC('today', 'היום', BOTH), SC('funnel', 'משפך', BOTH), SC('settings', 'הגדרות', BOTH), SC('paywall', 'קופה', BOTH), SC('specimen', 'דגימת פונט', BOTH)],
    slots: [{ id: 'asst', label: 'Assistant', p: { v: 'ap', f: 'asst' } }, { id: 'heebo', label: 'Heebo', desc: 'הפונט באפליקציה היום', p: { v: 'ap', f: 'heebo' } }, { id: 'rubik', label: 'Rubik', desc: 'להשוואה בלבד', p: { v: 'ap', f: 'rubik' } }], hidden: ['rubik'] },
  tlook: { device: 'phone', screens: [SC('today', 'היום', BOTH, false)],
    slots: [{ id: 'classic', label: 'עיצוב קודם', desc: 'כך האפליקציה נראית היום בענף הראשי', kind: 'img', img: { phone: 'today-classic-phone', desktop: 'today-classic-desktop' } }, { id: 'ux2', label: 'עיצוב חדש, שכבת ux2', desc: 'עץ העבודה, לא ממוזג', kind: 'img', img: { phone: 'today-new-phone', desktop: 'today-new-desktop' } }] },
  tset: { device: 'phone', screens: [SC('settings', 'הגדרות', BOTH, 'phone')],
    slots: [{ id: 'classic', label: 'קיים, עיצוב קודם', kind: 'img', img: { phone: 'settings-classic-phone-full', desktop: 'settings-classic-desktop' } }, { id: 'ux2', label: 'קיים, שכבת ux2', tab: 'קיים, ux2', kind: 'img', img: { phone: 'settings-new-phone-full', desktop: 'settings-new-desktop' } }, { id: 'prop', label: 'הצעה, A+', tab: 'הצעה', desc: 'הדמיה בלבד', p: { v: 'ap' } }], hidden: ['ux2'] },
  tlock: { device: 'phone', screens: [SC('lock', 'נעילה', BOTH, false)],
    slots: [{ id: 'cur', label: 'קיים', desc: 'זהה בעיצוב הקודם ובשכבת ux2', kind: 'img', img: { phone: 'lock-new-phone', desktop: 'lock-new-desktop' } }, { id: 'prop', label: 'הצעה, A+', desc: 'אפשר ללחוץ על הספרות', p: { v: 'ap' } }] },
  tpay: { device: 'phone', screens: [SC('paywall', 'קופה', BOTH, 'phone')],
    slots: [{ id: 'cur', label: 'קיים', desc: 'אחרי סיום ניסיון. בטלפון עיצוב קודם ובמחשב שכבת ux2, וההבדל ביניהם קטן', kind: 'img', img: { phone: 'paywall-classic-phone-full', desktop: 'paywall-new-desktop-full' } }, { id: 'prop', label: 'הצעה, A+', desc: 'אפשר ללחוץ על "שמרו לי מקום"', p: { v: 'ap' } }] },
  r2s: { device: 'phone', screens: [SC('today', 'היום', BOTH), SC('funnel', 'משפך', BOTH), SC('login', 'כניסה', BOTH), SC('components', 'רכיבי ממשק', ['desktop']), SC('states', 'מצבי מערכת', ['desktop']), SC('identity', 'זהות עיצובית', ['desktop'])],
    slots: [{ id: 'a', label: 'A, רגועה', p: { v: 'a' } }, { id: 'b', label: 'B, מרכז פיקוד', p: { v: 'b' } }] },
};
// טקסט אדום: לוודא שלכל תמונה בהגדרות יש קובץ
for (const d of Object.values(DEFS)) for (const s of d.slots) if (s.img) for (const k of Object.values(s.img)) if (!IMGS[k]) throw new Error('חסרה תמונה ' + k);
DEFS.cmp.opts = [{ id: 'ora', label: 'כתום מרוסן ב-A+', target: 'ap', key: 'o', val: true }];
const ST = id => stageHTML(id, DEFS[id]);

// ---------- עמוד: סיכום סבב 3 ----------
const link = (t, label) => `<button type="button" class="lnk" data-tab="${t}">${label}</button>`;
const pSum3 = `<section class="pg"><h1>סבב עיצוב 3: בחירת השפה העיצבית</h1>
<p class="lead">הכיוון: A כבסיס, עם שני רכיבים מ-B. הכול כאן הדמיה בקובץ נפרד. לא הוחל דבר על האפליקציה, ולא בוצעו commit, push, merge או deploy. תוכנית ההטמעה ההדרגתית לא נכתבה, ותיכתב רק אחרי שהשפה העיצבית תיסגר.</p>
<table class="tbl"><thead><tr><th>מה התבקש</th><th>איפה רואים</th><th>מה נמצא</th></tr></thead><tbody>
<tr><td>A מול A+ באותם מסכים ונתוני דמו</td><td>${link('cmp', 'A מול A+')}</td><td>A+ הוא A עם מרכז הפעולות והמסננים במסך היום ותצוגת כל חמשת שלבי המשפך בדסקטופ. כל השאר זהה ל-A.</td></tr>
<tr><td>פלטה עם כתום מרוסן</td><td>${link('pal', 'פלטה')}</td><td>הכתום ${bdi('#D66329')} במקום ${bdi('#FF6B2C')}. שאר הצבעים של A לא שונו.</td></tr>
<tr><td>Assistant מול Heebo, ועוד Rubik</td><td>${link('fnt', 'פונטים')}</td><td>אותם מסכים בשלושת הפונטים, עם מדידות. ההמלצה: להישאר ב-Heebo.</td></tr>
<tr><td>ארבעת הנושאים הפתוחים מסבב 1</td><td>${link('topics', 'נושאים פתוחים')}</td><td>ברירת מחדל של המראה, הגדרות, נעילה וקופה. קיים מול הצעה, בלי החלה.</td></tr>
<tr><td>הטקסטים לבדיקה</td><td>${link('texts', 'טקסטים')}</td><td>עמוד נפרד, עם סיווג לכל ניסוח וכפתור העתקה.</td></tr>
<tr><td>הסתירה לגבי ${bdi('index.html')}</td><td>${link('patch', 'index.html וה-patch')}</td><td>הקובץ שונה בעץ העבודה, בעבודה של סבב 1. הוא לא שונה בסבבים 2 ו-3. פירוט לפי אזור.</td></tr>
<tr><td>שמירה על העבודה הקיימת</td><td>לשוניות סבב 2</td><td>דבר לא נמחק. סבב 2 נשאר בלשוניות הימניות, חבילות סבב 1 וסבב 2 לא נגעו.</td></tr>
</tbody></table>
<div class="cards c2" style="margin-top:20px">
 <div class="card rec"><h3>המלצות (דעתי, לא עובדות)</h3><ul class="ul">
  <li>לאשר את A+ כבסיס. הוא שומר על השקט של A ומוסיף את שני הרכיבים שביקשת, בלי עיצוב חדש לכל רכיב.</li>
  <li>לאשר כתום מרוסן אחד, בשימוש מועט: ספירות שדורשות תשומת לב. פעולות ראשיות נשארות ירוקות.</li>
  <li>להישאר ב-Heebo. ההבדל מול Assistant הוא בעיקר צפיפות, ואינו מצדיק בדיקה חוזרת של כל המסכים.</li>
  <li>לא להחליט עדיין על ברירת המחדל של המראה. היא תלויה בתוכנית ההטמעה, והיא החלטה נפרדת.</li></ul></div>
 <div class="card"><h3>מה לא נבדק</h3><ul class="ul">
  <li>ההדמיות רצות על נתוני דמו, לא על מסד נתונים חי.</li>
  <li>המסננים והצגת עוד פועלים בהדמיה בלבד. אין שמירה ואין חיבור ללוגיקה.</li>
  <li>צילומי האפליקציה הקיימת נעשו מול Supabase מדומה עם נתוני דמו, ו-Heebo נטען שם מקבצים מקומיים.</li>
  <li>לא נבדקה נגישות במקלדת ובקורא מסך, דפדפנים אחרים או מכשיר אמיתי.</li>
  <li>לא נמדדה קריאות מול משתמשים. ההשוואה בין הפונטים היא מדידה של רוחב וגובה בלבד.</li></ul></div>
</div>
<h2>החלטות שנדרשות ממך</h2>
<ol class="ol">
 <li>לאשר את A+ כבסיס העיצובי (${link('cmp', 'A מול A+')}).</li>
 <li>לאשר את הכתום המרוסן ואת השימושים בו (${link('pal', 'פלטה')}).</li>
 <li>פונט: להישאר ב-Heebo או לעבור ל-Assistant (${link('fnt', 'פונטים')}).</li>
 <li>במשפך בדסקטופ: לוח עם כל השלבים בלבד, או גם תצוגת טבלה לצדו. ההדמיה מציגה לוח בלבד.</li>
 <li>ברירת מחדל של המראה: אחת מארבע האפשרויות (${link('topics', 'נושאים פתוחים')}).</li>
 <li>הגדרות: שדות טכניים בתוך המסך או בחלון נפרד.</li>
 <li>מסך נעילה: אימוץ השינויים הקוסמטיים, והחלטה על שני הניסוחים החדשים.</li>
 <li>קופה: אישור או עריכה של הטענות הקיימות (ביטול בכל עת, אבטחה, 24 שעות, מחיר השקה).</li>
 <li>טקסטים: עריכה סופית שלך (${link('texts', 'טקסטים')}).</li></ol>
<p class="note">אחרי שתסגור את הרשימה אכין תוכנית הטמעה הדרגתית, שלב אחרי שלב, עם בדיקה בין השלבים. עד אז אין החלה.</p>
<h2>הערה על אחסון קוד ה-PIN</h2>
<p class="note">מצאתי אי התאמה בין התיעוד לקוד. ב-${bdi('CLAUDE.md')} כתוב שה-PIN נשמר כ-bcrypt. בקוד נעילת האפליקציה (${bdi('AppLock')}) הקוד נשמר כ-SHA-256 עם קידומת, ב-${bdi('localStorage')} של המכשיר. ה-bcrypt נמצא ב-PIN של לידים משותפים (מיגרציה 040). לא שיניתי דבר, וההצעות כאן לא נוגעות באחסון. כדאי לעדכן את התיעוד או לבדוק אם נדרש שינוי בנפרד.</p></section>`;

// ---------- עמוד: A מול A+ ----------
const pCmp = `<section class="pg wide"><h1>A מול A+</h1>
<p class="lead">אותם מסכים, אותם נתוני דמו (סטודיו של רונית כהן, 12 לידים פתוחים, שווי ₪3.3M). A מימין ו-A+ משמאל. אפשר להסתיר צד ולראות אחד בגודל מלא, ולהדליק את הכתום המרוסן ב-A+.</p>
${ST('cmp')}
<h2>מה שונה ב-A+</h2>
<table class="tbl"><thead><tr><th></th><th>A</th><th>A+</th></tr></thead><tbody>
<tr><th>מסך היום, מרכז הפעולות</th><td>כרטיס "הצעד הבא" ואחריו תור לפי דחיפות, בקבוצות.</td><td>אותו כרטיס, ואחריו מרכז פעולות עם מסננים לפי סוג (הכול, באיחור, להיום, חדשים, תשומת לב, לקוחות). כל שורה עם שיחה, וואטסאפ וסימון כטופל. בטלפון 6 שורות ו"הצגת עוד", במחשב טבלה של 8 שורות.</td></tr>
<tr><th>משפך בדסקטופ</th><td>שלב אחד בכל פעם, פס התקדמות, וטבלה.</td><td>פס משפך וכל חמשת השלבים כעמודות. בחלון צר מ-1180 פיקסלים הלוח נגלל אופקית בתוך המסגרת, והעמוד עצמו לא גולש.</td></tr>
<tr><th>משפך בטלפון</th><td colspan="2">זהה. הבקשה הייתה לתצוגת כל השלבים בדסקטופ בלבד.</td></tr>
<tr><th>שפה עיצובית</th><td colspan="2">זהה: קנבס בהיר, נייבי בשלד ובכרטיס המיקוד, ירוק עמוק לפעולה, קווי מתאר דקים, ללא צללים, פונט Assistant, אייקוני Lucide.</td></tr>
<tr><th>מה נלקח מ-B</th><td colspan="2">רק שני רכיבים: מבנה מרכז הפעולות עם המסננים, ותצוגת כל השלבים. העיצוב שלהם נכתב מחדש בשפה של A, בלי כרטיסי צבע ובלי אריחי אייקון.</td></tr>
</tbody></table>
<div class="cards c2" style="margin-top:16px">
 <div class="card"><h3>שאלה פתוחה</h3><p class="note">במשפך בדסקטופ ההדמיה מציגה לוח בלבד. ב-A יש בדסקטופ טבלה, וטבלה נוחה למיון ולסריקה של הרבה לידים. אפשר להשאיר מתג בין לוח לטבלה. זו החלטה שלך, והיא משפיעה על היקף העבודה.</p></div>
 <div class="card"><h3>מה אומת ומה לא</h3><p class="note">נבדקו בדפדפן: אין שגיאות קונסול, אין גלישה אופקית ב-390, מטרות מגע של 44 פיקסלים ומעלה, ואין אימוג'י, חצים או מקפים ארוכים בטקסט הנראה. המסננים נבדקו בהדמיה בלבד, בלי שמירה.</p></div>
</div></section>`;

// ---------- עמוד: פלטה ----------
const A_COL = [['--canvas', '#F3F5F7', 'רקע המסך'], ['--surface', '#FFFFFF', 'כרטיסים'], ['--ink', '#0F1B2D', 'טקסט ראשי'], ['--ink2', '#2E3B50', 'טקסט משני'], ['--muted', '#556377', 'טקסט עדין'], ['--chrome', '#0B1A33', 'שלד נייבי'], ['--chrome2', '#12284A', 'נייבי בהיר'], ['--act', '#0C7C59', 'פעולה ראשית'], ['--act-ink', '#0A6B4C', 'טקסט ירוק'], ['--mint', '#7DE0B5', 'הדגשה על נייבי'], ['--bad', '#B42318', 'איחור'], ['--warn', '#9A5B00', 'תשומת לב'], ['--info', '#2F4FC9', 'להיום'], ['--ok', '#0A6B4C', 'חדש'], ['--mute', '#4F5D75', 'ניטרלי'], ['--line', '#E3E8EE', 'קו עדין'], ['--line2', '#CBD3DD', 'קו חזק']];
const RAMP = ['#9AA9BC', '#5E9FB5', '#2E9C93', '#0F8A63', '#0A5B44'];
const OR = [['--or', '#D66329', 'מילוי: ספירות ותגיות קטנות', '#0B1A33', '--on-or'], ['--on-or', '#0B1A33', 'טקסט על מילוי כתום', '#D66329', '--or'], ['--or-deep', '#A94E1F', 'טקסט כתום על רקע בהיר', '#FFFFFF', 'לבן'], ['--or-bg', '#FBEADF', 'רקע עדין לתגית', '#A94E1F', '--or-deep'], ['--or-lite', '#F2A47B', 'טקסט כתום על נייבי', '#0B1A33', '--chrome']];
const sw = (n, h, u) => `<div class="sw"><i style="background:${h}"></i><b>${n}</b><span>${bdi(h)}</span><small>${u}</small></div>`;
const PAIRS = [
  ['טקסט ראשי על קנבס', '#0F1B2D', '#F3F5F7'], ['טקסט עדין על קנבס', '#556377', '#F3F5F7'], ['לבן על כפתור ירוק', '#FFFFFF', '#0C7C59'], ['טקסט ירוק על רקע ירוק עדין', '#0A6B4C', '#E3F5EE'],
  ['איחור על רקע אדום עדין', '#B42318', '#FEE9E7'], ['תשומת לב על רקע צהוב עדין', '#9A5B00', '#FFF1D6'], ['להיום על רקע כחול עדין', '#2F4FC9', '#E8EEFF'], ['מנטה על נייבי', '#7DE0B5', '#0B1A33'],
  ['נייבי על מילוי כתום חדש', '#0B1A33', '#D66329'], ['לבן על מילוי כתום חדש', '#FFFFFF', '#D66329'], ['כתום עמוק על לבן', '#A94E1F', '#FFFFFF'], ['כתום עמוק על קנבס', '#A94E1F', '#F3F5F7'], ['כתום עמוק על רקע כתום עדין', '#A94E1F', '#FBEADF'], ['כתום בהיר על נייבי', '#F2A47B', '#0B1A33'], ['כתום בהיר על נייבי בהיר', '#F2A47B', '#12284A'],
  ['כתום סבב 2: נייבי על מילוי', '#0B1A33', '#FF6B2C'], ['כתום סבב 2: לבן על מילוי', '#FFFFFF', '#FF6B2C'],
];
const prow = PAIRS.map(([l, f, b]) => { const r = ratio(f, b), g = grade(r); return `<tr><td>${l}</td><td><span class="dot" style="background:${f}"></span>${bdi(f)}</td><td><span class="dot" style="background:${b}"></span>${bdi(b)}</td><td class="num">${r.toFixed(2)}</td><td><span class="tag ${g[1]}">${g[0]}</span></td></tr>`; }).join('');
const h1 = hsl('#FF6B2C'), h2 = hsl('#D66329');
const pPal = `<section class="pg wide"><h1>פלטה: כתום מרוסן</h1>
<p class="lead">הכתום של סבב 2 היה ${bdi('#FF6B2C')}: רווי לחלוטין (${h1.s}%) ובהיר. ההצעה היא ${bdi('#D66329')} (רוויה ${h2.s}%, בהירות ${h2.l}%). שאר הצבעים של A לא שונו, ולכל טוקן חדש יש צמד שנבדק לניגודיות.</p>
${ST('pal')}
<div class="cards c2" style="margin-top:18px">
 <div class="card"><h3>מה השתנה</h3><table class="tbl mini"><thead><tr><th></th><th>סבב 2</th><th>מוצע</th></tr></thead><tbody>
 <tr><th>מילוי</th><td><span class="dot" style="background:#FF6B2C"></span>${bdi('#FF6B2C')}</td><td><span class="dot" style="background:#D66329"></span>${bdi('#D66329')}</td></tr>
 <tr><th>גוון</th><td class="num">${bdi(h1.h + '°')}</td><td class="num">${bdi(h2.h + '°')}</td></tr>
 <tr><th>רוויה</th><td class="num">${bdi(h1.s + '%')}</td><td class="num">${bdi(h2.s + '%')}</td></tr>
 <tr><th>בהירות</th><td class="num">${bdi(h1.l + '%')}</td><td class="num">${bdi(h2.l + '%')}</td></tr>
 <tr><th>טקסט נייבי על המילוי</th><td class="num">${ratio('#0B1A33', '#FF6B2C').toFixed(2)}</td><td class="num">${ratio('#0B1A33', '#D66329').toFixed(2)}</td></tr>
 <tr><th>טקסט לבן על המילוי</th><td class="num bad">${ratio('#FFFFFF', '#FF6B2C').toFixed(2)}</td><td class="num warn">${ratio('#FFFFFF', '#D66329').toFixed(2)}</td></tr></tbody></table>
 <p class="note">על הכתום תמיד טקסט נייבי, לא לבן. לבן על הכתום החדש מתאים לטקסט גדול בלבד, ולכן לא משתמשים בו.</p></div>
 <div class="card"><h3>כללי שימוש</h3><ul class="ul"><li>הכתום אינו צבע פעולה. פעולות ראשיות נשארות ירוקות (${bdi('#0C7C59')}).</li><li>רק לספירות ולתגיות קטנות שמסמנות מה דורש תשומת לב.</li><li>לא לצבעי שלבי המשפך, שנשארים בסולם הירוק-כחול של A.</li><li>טקסט כתום על רקע בהיר רק בגוון העמוק, לא במילוי.</li></ul>
 <p class="note">מוצגים בהדמיה שני שימושים: מונה בניווט הצדדי (במחשב) ומונה במסנן הפעיל במרכז הפעולות. שימושים נוספים יוגדרו רק אחרי שתאשר את הטוקן.</p></div>
</div>
<h2>הטוקנים החדשים</h2><div class="sws">${OR.map(o => sw(o[0], o[1], o[2])).join('')}</div>
<h2>שאר הצבעים של A, ללא שינוי</h2><div class="sws">${A_COL.map(o => sw(o[0], o[1], o[2])).join('')}</div>
<p class="note">סולם שלבי המשפך, מהשלב הראשון לאחרון:</p><div class="sws ramp">${RAMP.map((c, i) => sw('שלב ' + (i + 1), c, '')).join('')}</div>
<h2>ניגודיות של הצמדים החשובים</h2>
<table class="tbl"><thead><tr><th>צמד</th><th>טקסט או גרפיקה</th><th>רקע</th><th>יחס</th><th>הערכה</th></tr></thead><tbody>${prow}</tbody></table>
<p class="note">החישוב לפי נוסחת WCAG 2.x. 4.5 ומעלה מתאים לטקסט רגיל, 3 ומעלה לטקסט גדול ולגרפיקה. נבדקו הצמדים שמופיעים כאן בלבד, לא כל צמד אפשרי בממשק.</p></section>`;

// ---------- עמוד: פונטים ----------
const FN = { asst: 'Assistant', heebo: 'Heebo', rubik: 'Rubik' };
const wrows = FM.widths.map(w => `<tr><td>${esc(w.label)}</td><td class="num">${bdi(w.size + ', ' + w.w)}</td>${['asst', 'heebo', 'rubik'].map((k, i) => `<td class="num">${w.widths[k].toFixed(1)}${i ? ` <small>${bdi((w.widths[k] / w.widths.asst >= 1 ? '+' : '') + ((w.widths[k] / w.widths.asst - 1) * 100).toFixed(0) + '%')}</small>` : ''}</td>`).join('')}</tr>`).join('');
const avgR = k => FM.widths.reduce((t, w) => t + w.widths[k] / w.widths.asst, 0) / FM.widths.length;
const SN = { 'today:phone': 'היום, טלפון', 'today:desktop': 'היום, מחשב', 'funnel:phone': 'משפך, טלפון', 'funnel:desktop': 'משפך, מחשב', 'settings:phone': 'הגדרות, טלפון', 'paywall:phone': 'קופה, טלפון', 'paywall:desktop': 'קופה, מחשב' };
const prows = Object.entries(FM.pages).map(([k, v]) => `<tr><td>${SN[k]}</td>${['asst', 'heebo', 'rubik'].map(f => `<td class="num">${v[f].h}</td><td class="num">${v[f].extraLines}</td><td class="num${v[f].clipped ? ' warn' : ''}">${v[f].clipped}</td>`).join('')}</tr>`).join('');
const sumF = k => Object.values(FM.pages).reduce((t, v) => t + v[k].extraLines, 0);
const pFnt = `<section class="pg wide"><h1>פונטים: ${bdi('Assistant')}, ${bdi('Heebo')} ו-${bdi('Rubik')}</h1>
<p class="lead">אותם מסכים של A+ בשלושת הפונטים, באותם נתוני דמו. ברירת המחדל מציגה Assistant מול Heebo. Rubik נוסף להשוואה בלבד, ואפשר להדליק אותו בכפתורי התצוגה.</p>
${ST('fnt')}
<h2>מה נמדד</h2>
<p class="note">רוחב מחרוזות מייצגות בפיקסלים, בגודל ובעובי שבהם הן מופיעות בממשק. האחוזים ביחס ל-Assistant.</p>
<table class="tbl"><thead><tr><th>מחרוזת</th><th>גודל, עובי</th><th>Assistant</th><th>Heebo</th><th>Rubik</th></tr></thead><tbody>${wrows}
<tr><th colspan="2">ממוצע רוחב ביחס ל-Assistant</th><td class="num">100%</td><td class="num">${(avgR('heebo') * 100).toFixed(0)}%</td><td class="num">${(avgR('rubik') * 100).toFixed(0)}%</td></tr></tbody></table>
<h2>גובה עמוד, שורות שנשברו ואלמנטים שנחתכו</h2>
<table class="tbl"><thead><tr><th rowspan="2">מסך</th><th colspan="3">Assistant</th><th colspan="3">Heebo</th><th colspan="3">Rubik</th></tr><tr><th>גובה</th><th>שורות נוספות</th><th>נחתכו</th><th>גובה</th><th>שורות נוספות</th><th>נחתכו</th><th>גובה</th><th>שורות נוספות</th><th>נחתכו</th></tr></thead><tbody>${prows}
<tr><th>סך שורות נוספות</th><td></td><td class="num">${sumF('asst')}</td><td></td><td></td><td class="num">${sumF('heebo')}</td><td></td><td></td><td class="num">${sumF('rubik')}</td><td></td></tr></tbody></table>
<p class="note">"נחתכו" הוא אלמנט שהטקסט שלו קטוע בחיתוך או באליפסיס. במשפך בדסקטופ עם Heebo ועם Rubik נחתך שם השכונה בכרטיס "תל אביב, שכונת הצפון". עם Assistant לא נחתך דבר. זה תיקון CSS קטן, ולא סיבה בפני עצמה להחליף פונט.</p>
<div class="cards c3" style="margin-top:16px">
 <div class="card"><h3>משקל קבצים</h3><table class="tbl mini"><thead><tr><th></th><th>3 עוביים</th><th>5 עוביים</th></tr></thead><tbody>${['asst', 'heebo', 'rubik'].map(k => `<tr><th>${FN[k]}</th><td class="num">${bdi(kb(FM.files[k].w3) + ' KB')}</td><td class="num">${bdi(kb(FM.files[k].w5) + ' KB')}</td></tr>`).join('')}</tbody></table><p class="note">woff2, תת-קבוצות עברית ולטינית. האפליקציה טוענת היום את Heebo מ-Google Fonts בשבעה עוביים.</p></div>
 <div class="card"><h3>עלות ההחלפה</h3><ul class="ul"><li>${bdi('index.html')}: 16 אזכורים של Heebo, חלקם מוגדרים ישירות ולא דרך ${bdi('--font')}.</li><li>בשמונה דפי HTML נוספים (דף הנחיתה, החתימה, המנהל ועוד) יש 26 אזכורים משלהם.</li><li>בדף הראשי שני הפונטים נטענים מאותם מקורות שכבר מותרים ב-CSP, ולכן אין שינוי אבטחה. בדפים האחרים לא נבדק.</li><li>כל שבירת שורה תזוז, ולכן נדרשת בדיקה חוזרת של כל המסכים ב-390.</li></ul></div>
 <div class="card rec"><h3>המלצה (דעתי)</h3><p class="note">להישאר ב-Heebo. Heebo רחב בממוצע ב-${((avgR('heebo') - 1) * 100).toFixed(0)}% מ-Assistant, אבל בטלפון זה מתבטא בשורה נוספת אחת בלבד במסך היום (${FM.pages['today:phone'].heebo.extraLines} מול ${FM.pages['today:phone'].asst.extraLines}). הפער הגדול יותר הוא בגובה העמוד במחשב (${FM.pages['today:desktop'].heebo.h} מול ${FM.pages['today:desktop'].asst.h}). Rubik כבד ב-${Math.round((FM.files.rubik.w3 / FM.files.heebo.w3 - 1) * 100)}% מ-Heebo ולא מוסיף ערך. אם בכל זאת תעדיף את האופי של Assistant, אפשר להגביל אותו לשכבת ${bdi('ux2')} בלבד.</p></div>
</div>
<p class="note">לא נמדדה קריאות מול משתמשים. ההשוואה היא רוחב וגובה בלבד, והמראה עצמו עניין של טעם.</p></section>`;

// ---------- עמוד: נושאים פתוחים ----------
const hiddenNote = '';
const LOOKOPT = [
  ['א', 'עיצוב קודם כברירת מחדל, חדש בבחירה', 'אף משתמש לא רואה שינוי עד שמחליטים. מתאים לתקופת בדיקות עם משתמשים קרובים.', 'מעט אנשים יראו את החדש, והמשוב יהיה מועט.', 'שורה אחת בדגל, ללא שינוי בשרת.'],
  ['ב', 'חדש כברירת מחדל, חזרה לקודם בבחירה', 'זה המצב בעץ העבודה היום. הכי פשוט, והמשוב מגיע מכולם.', 'כל המשתמשים רואים שינוי ביום המיזוג, גם מי שבאמצע עבודה.', 'אין צורך בקוד נוסף.'],
  ['ג', 'חדש לעסקים חדשים בלבד, קיימים נשארים בקודם', 'מגן על משתמשים פעילים, והחדשים מכירים רק מערכת אחת.', 'שני מראות פעילים לאורך זמן. נדרש לוודא שתאריך ההרשמה זמין בצד הלקוח לפני שבונים את הכלל.', 'כלל לפי תאריך הרשמה, בלי שינוי בבסיס הנתונים אם השדה זמין.'],
  ['ד', 'כמו אפשרות א, עם הודעה חד-פעמית על המראה החדש', 'מביא את החדש לידי משתמשים בלי לכפות אותו, ונותן להם בחירה.', 'דורש טקסט, ובדיקה שההודעה לא מפריעה לעבודה. טרם נבנה.', 'הודעה אחת ושמירת "ראיתי" במכשיר.'],
];
const pTopics = `<section class="pg wide"><h1>ארבעת הנושאים הפתוחים מסבב 1</h1>
<p class="lead">בכל נושא: המצב הקיים לצד ההצעה, והשאלה שמחכה להחלטה. לא הוחל דבר. התמונות של "קיים" הן צילומי מסך של האפליקציה האמיתית מול נתוני דמו, וההצעות הן הדמיות חיות.</p>
<div class="subtabs" role="tablist"><button type="button" data-subtab="topic:look">ברירת מחדל של המראה</button><button type="button" data-subtab="topic:settings">מסך הגדרות</button><button type="button" data-subtab="topic:lock">מסך נעילה</button><button type="button" data-subtab="topic:pay">קופת תשלום</button></div>

<div data-subpage="topic:look" hidden>
<h2>ברירת המחדל של המראה</h2>
${ST('tlook')}
<div class="cards c2" style="margin-top:16px">
 <div class="card"><h3>מצב קיים (נבדק בקוד)</h3><ul class="ul"><li>בענף הראשי האפליקציה בעיצוב הקודם בלבד.</li><li>בעץ העבודה, שלא מוזג, שכבת ${bdi('ux2')} פעילה כברירת מחדל לכולם, אלא אם נשמר ${bdi('plto_ui=classic')} במכשיר.</li><li>מעבר בין המראות: ${bdi('?ui=classic')} או ${bdi('?ui=new')} בכתובת, או הכרטיס "מראה המערכת" בסוף ההגדרות.</li><li>הבחירה נשמרת ב-${bdi('localStorage')} של המכשיר. היא לא לפי משתמש ולא לפי עסק.</li></ul></div>
 <div class="card rec"><h3>המלצה (דעתי)</h3><p class="note">להתחיל באפשרות א בתקופת הבדיקות, ולעבור לאפשרות ב בהדרגה אחרי שתאשר את התוצאה. כך אפשר לבדוק כל שלב לפני שממשיכים. האפשרות הזו מתאימה לבקשתך להטמעה הדרגתית.</p></div>
</div>
<table class="tbl" style="margin-top:14px"><thead><tr><th>אפשרות</th><th>תיאור</th><th>יתרון</th><th>חיסרון</th><th>היקף שינוי</th></tr></thead><tbody>${LOOKOPT.map(o => `<tr><th>${o[0]}</th><td>${o[1]}</td><td>${o[2]}</td><td>${o[3]}</td><td>${o[4]}</td></tr>`).join('')}</tbody></table>
<p class="note">הודעת ההיכרות באפשרות ד לא נכתבה ולא נבנתה. אם תבחר בה, אציע ניסוח לעריכה שלך.</p></div>

<div data-subpage="topic:settings" hidden>
<h2>מסך הגדרות</h2>
${ST('tset')}
<div class="cards c2" style="margin-top:16px">
 <div class="card"><h3>מצב קיים (נמדד באפליקציה)</h3><ul class="ul"><li>11 קבוצות מתקפלות בטור אחד, ובטלפון המסך ארוך (כ-3,000 פיקסלים כשכולן פתוחות).</li><li>27 אימוג'ים במסך, 22 שונים.</li><li>הכרטיס "מראה המערכת" מתווסף בסוף המסך על ידי שכבת ${bdi('ux2')}.</li><li>שדות טכניים (חיבורי Twilio ו-Make, אשף ההגדרות) יושבים בתוך הקבוצות.</li></ul></div>
 <div class="card"><h3>ההצעה</h3><ul class="ul"><li>10 קבוצות בכרטיסים, כל שורה עם אייקון, שם, משפט הסבר וסטטוס (פעיל, לא הוגדר, כבויה).</li><li>במחשב, ניווט צדדי בין הקבוצות.</li><li>"מראה המערכת" עובר למקום קבוע באמצע הרשימה ולא בסוף.</li><li>ללא אימוג'ים. ההדמיה מציגה את הרשימה בלבד: פתיחת שורה לא מומחשת.</li></ul></div>
</div>
<div class="cards c2" style="margin-top:14px">
 <div class="card warn"><h3>שאלה להחלטה</h3><p class="note">שדות טכניים: להשאיר בתוך המסך כשורות שנפתחות במקום, או להעביר לחלון נפרד. חלון נפרד נקי יותר בטלפון, אבל מוסיף שלב וחלון חדש לכל חיבור.</p></div>
 <div class="card"><h3>סיכון (דעתי)</h3><p class="note">מסך ההגדרות מכיל טפסים וחיבורים שעובדים היום. שינוי המבנה שלו הוא הרחב ביותר מבין הארבעה, ולכן אני ממליץ להכניס אותו אחרון ובקבוצה אחת בכל פעם.</p></div>
</div></div>

<div data-subpage="topic:lock" hidden>
<h2>מסך נעילה</h2>
${ST('tlock')}
<div class="cards c2" style="margin-top:16px">
 <div class="card"><h3>מצב קיים (נבדק בקוד ובצילום)</h3><ul class="ul"><li>אימוג'י של מנעול, והכיתוב PLTO כטקסט CSS ולא כלוגו הרשמי.</li><li>אותיות מתחת לספרות (ABC, DEF ועוד), שלא משרתות ב-PIN.</li><li>הספרה 0 יושבת בעמודה הראשונה ולא במרכז, והכפתור למחיקה לידה.</li><li>הקישור "שכחתי קוד, יציאה" באפור חלש מאוד על הנייבי.</li><li>המסך נראה זהה בעיצוב הקודם ובשכבת ${bdi('ux2')}.</li></ul></div>
 <div class="card"><h3>ההצעה</h3><ul class="ul"><li>הלוגו הרשמי עם Sales, אייקון מנעול בקו אחיד, ללא אימוג'י.</li><li>ספרות בלבד, הספרה 0 במרכז, מחיקה בצידה.</li><li>הקישורים בצבע קריא, בגובה מגע של 44 פיקסלים.</li><li>שני ניסוחים חדשים, ראו את לשונית "טקסטים".</li></ul></div>
</div>
<div class="cards c2" style="margin-top:14px">
 <div class="card"><h3>מה לא משתנה</h3><p class="note">הלוגיקה של הנעילה, האחסון והזמן הקצוב. ההצעה היא מראה בלבד. נעילת ה-PIN היא שכבת נוחות בצד הלקוח ולא גבול הרשאה, כפי שמוגדר בהנחיות הפרויקט.</p></div>
 <div class="card warn"><h3>שאלה להחלטה</h3><p class="note">אימוץ השינויים הקוסמטיים (הסרת האותיות ומרכוז הספרה 0) והניסוח "לא רוצים קוד בכל כניסה?" במקום "לא רוצה קוד בכל כניסה? לחיצה כאן".</p></div>
</div></div>

<div data-subpage="topic:pay" hidden>
<h2>קופת תשלום</h2>
${ST('tpay')}
<div class="cards c2" style="margin-top:16px">
 <div class="card"><h3>מצב קיים (נמדד באפליקציה)</h3><ul class="ul"><li>20 אימוג'ים במסך.</li><li>שלוש חבילות: Solo ₪179, צוות ₪349, סוכנות ₪549, ובכל אחת מחיר שנתי וחיסכון.</li><li>הכפתור "שמרו לי מקום" אוסף עניין בלבד. אין סליקה, בהתאם להחלטה "ערך קודם, חיוב אחר כך".</li><li>הטענות בתחתית: "ביטול בכל עת", "הנתונים שלך מאובטחים", "תמיכה בעברית", "תוך 24 שעות" ו"מחיר השקה, יעלה בהמשך".</li></ul></div>
 <div class="card"><h3>ההצעה</h3><ul class="ul"><li>אותם מחירים, אותן חבילות ואותן תכונות. החבילות העתקתי מהקוד כפי שהן, כשה-AI כבוי.</li><li>ללא אימוג'ים, עם סימון ברור של החבילה הפופולרית.</li><li>לאחר לחיצה, אישור במקום ובלי חזרה למסך הקודם. ההדמיה מציגה את זה, ללא שמירה.</li><li>הכותרת והפסקה נשארות כפי שהן.</li></ul></div>
</div>
<div class="cards c2" style="margin-top:14px">
 <div class="card warn"><h3>טענות קיימות שדורשות אישורך</h3><p class="note">הטענות בתחתית הקופה קיימות היום בקוד ולא נוספו בהצעה. כדאי לוודא שכל אחת נכונה בפועל לפני שמעצבים סביבה: ביטול בכל עת (איך מבטלים, כשאין עדיין סליקה), "מאובטחים", חזרה "תוך 24 שעות", ו"מחיר השקה, יעלה בהמשך" שהוא התחייבות לגבי מחיר עתידי.</p></div>
 <div class="card"><h3>מה לא משתנה</h3><p class="note">אין שינוי בחיוב ובלוגיקה, ואין מחירים בדף הנחיתה. לא נוגעים בסליקה עד שיתקיים התנאי שהגדרת: משתמש אחד עם כשבועיים של פעילות עסקית אמיתית.</p></div>
</div></div>
</section>`;

// ---------- עמוד: טקסטים ----------
const TS = { old: ['קיים באפליקציה', 'ok'], new: ['ניסוח חדש', 'info'], chg: ['שינוי מהקיים', 'warn'], claim: ['טענה קיימת, דורשת אישור', 'bad'] };
const TXT = [
  ['מסך כניסה', 'סבב 2', [
    ['פותחים חשבון ומתחילים לעבוד', 'old', ''], ['המערכת מוכנה, ההרשמה לוקחת פחות מדקה', 'old', ''], ['מערכת המכירות לעסקים', 'old', 'בלי האימוג\'י שליווה אותו'],
    ['ברוכים הבאים', 'chg', 'במקום "ברוכים הבאים ל-PLTO". הלוגו כבר מציג את השם'], ['45 יום ניסיון בחינם, ללא כרטיס אשראי', 'old', 'תואם לכלל ה-45 יום'],
    ['כניסה והרשמה עם Google', 'chg', 'במקום "כניסה / הרשמה עם Google", בלי סלאש'],
    ['ניהול: לידים ולקוחות במקום אחד', 'new', 'אחד משלושת הכרטיסים'], ['תזכורות: כל צעד הבא בזמן', 'new', ''], ['תוצאה: ליווי עד לסגירה', 'new', '']]],
  ['חלונות', 'סבב 2', [
    ['קביעת צעד הבא: היום, מחר, בעוד 3 ימים, בעוד שבוע, שמירה, ביטול', 'old', ''],
    ['הליד והפעילות שלו יימחקו לצמיתות. אי אפשר לשחזר אחרי המחיקה.', 'new', 'בקוד הקיים אין חלון אישור אלא התראת ביטול קצרה אחרי המחיקה. הניסוח נכון רק אם מוסיפים חלון אישור. נדרשת החלטה. הפעילות והמשימות אכן נמחקות יחד עם הליד (מחיקה מדורגת במסד).']]],
  ['מצבי מערכת', 'סבב 2', [
    ['כשליד עובר לשלב, הוא יופיע כאן.', 'new', 'מצב ריק של שלב במשפך'], ['כל המשימות של היום בוצעו.', 'new', ''],
    ['בדקו את החיבור ונסו שוב. מה שהקלדתם נשמר.', 'new', 'הבטחת מוצר: נדרש לוודא שהאפליקציה באמת שומרת את הקלט'],
    ['הצעד הבא נשמר', 'new', ''], ['לא נשמר, אפשר לנסות שוב', 'new', ''], ['הליד הועבר לשלב הצעה', 'new', ''],
    ['אין חיבור לאינטרנט. שינויים לא יישמרו עד שהחיבור יחזור.', 'new', 'הבטחת מוצר: נדרש לוודא'], ['הסשן פג. יש להתחבר מחדש.', 'new', ''], ['העסקה נסגרה', 'new', '']]],
  ['מסך היום ומשפך', 'סבב 3, A+', [
    ['מרכז פעולות', 'new', 'כותרת הרשימה המסוננת'], ['10 נוספים אחרי הצעד הבא', 'new', 'המספר דינמי'], ['לפי דחיפות', 'new', 'מסמן את סדר הרשימה'],
    ['הכול, באיחור, להיום, חדשים, תשומת לב, לקוחות', 'chg', 'קיצור של הכותרות הקיימות: "חדשים בלי מענה", "דורשים תשומת לב", "שמירת קשר עם לקוחות". רק "הכול" חדש'], ['הצגת עוד (4)', 'old', 'כמו הקיים, "הצגת עוד" עם מספר'],
    ['ליד והסיבה לטיפול | סטטוס | שווי', 'new', 'כותרות הטבלה במחשב'], ['תמונת הפילוח: "תמונת המשפך" ו"עובי הפס לפי מספר הלידים בשלב"', 'new', 'כותרת וכיתוב של פס המשפך'],
    ['סינון לפי סוג, עוד פעולות על [שם], שיחה עם [שם], העברה לשלב הבא', 'new', 'תוויות נגישות, לא מוצגות על המסך']]],
  ['הגדרות', 'הצעה', [
    ['החשבון, אבטחה, העסק, חיבורים, מנוי, הצוות, מראה המערכת, עזרה ותמיכה, אחר', 'chg', 'שמות הקבוצות. העיקר מבוסס על הקיים, וחלק אוחדו'],
    ['חיבור דרך Twilio | אופציונלי | לא הוגדר | כבויה', 'chg', 'משפטי הסבר וסטטוסים קצרים לכל שורה'], ['אפשר לעבור בין העיצוב החדש לעיצוב הקודם בכל רגע. הנתונים והפעולות זהים בשניהם.', 'old', 'הטקסט מכרטיס "מראה המערכת" הקיים']]],
  ['נעילה', 'הצעה', [
    ['קוד PIN לכניסה', 'old', ''], ['ארבע ספרות', 'new', 'כיתוב משנה'], ['שכחתי את הקוד, יציאה מהחשבון', 'chg', 'במקום "שכחתי קוד, יציאה", ברור יותר מה קורה'],
    ['לא רוצים קוד בכל כניסה?', 'chg', 'במקום "לא רוצה קוד בכל כניסה? לחיצה כאן". הנוסח בלשון רבים'],
    ['אחרי הזנת הקוד אפשר לבטל את הנעילה בהגדרות, בקבוצת האבטחה.', 'chg', 'במקום "יש להזין את הקוד, ואז לעבור להגדרות לביטול". ההתנהגות בקוד נשארת: אחרי הזנת הקוד עוברים להגדרות']]],
  ['קופה', 'הצעה', [
    ['הניסיון הסתיים, הנתונים שלך בטוחים', 'old', ''], ['הלידים, הנכסים והמשימות שלך שמורים בחינם עוד 25 ימים, בלי כרטיס אשראי. בחירת תוכנית מאפשרת להמשיך לעבוד בלי הפרעה.', 'old', 'בקוד הקיים הפסקה מחולקת לשתי שורות, ויש בה נקודתיים בסוף'],
    ['לחודש', 'chg', 'במקום "/חודש"'], ['שנתי, ₪124 לחודש · חיסכון ₪658', 'chg', 'במקום "שנתי, ₪124/חודש · חיסכון ₪658". אותם סכומים'],
    ['שמרו לי מקום, צוות', 'old', 'כמו הקיים, בלי אימוג\'י'], ['הכי פופולרי', 'old', ''],
    ['ביטול בכל עת', 'claim', 'מחייב אימות איך מבטלים כשאין עדיין סליקה'], ['הנתונים שלך מאובטחים', 'claim', 'טענת אבטחה כללית'], ['תמיכה בעברית', 'old', ''],
    ['בחירת חבילה, ונחזור אליך תוך 24 שעות לסגירת המנוי. הנתונים שמורים.', 'claim', 'התחייבות לזמן תגובה'], ['מחיר השקה, יעלה בהמשך', 'claim', 'התחייבות לגבי מחיר עתידי'], ['חזרה לבית, יציאה', 'old', '']]],
];
const plain = TXT.map(g => g[0] + ' (' + g[1] + ')\n' + g[2].map(r => '- ' + r[0] + ' [' + TS[r[1]][0] + ']' + (r[2] ? ': ' + r[2] : '')).join('\n')).join('\n\n');
const nTxt = TXT.reduce((t, g) => t + g[2].length, 0);
const cnt = k => TXT.reduce((t, g) => t + g[2].filter(r => r[1] === k).length, 0);
const pTexts = `<section class="pg wide"><h1>טקסטים לבדיקה</h1>
<p class="lead">כל הניסוחים החדשים והמשתנים מסבבים 2 ו-3, בנפרד מהעיצוב. הכול טיוטה. אתה העורך הסופי של כל טקסט שפונה למשתמשים. ${nTxt} שורות: ${cnt('old')} קיימות באפליקציה, ${cnt('new')} חדשות, ${cnt('chg')} שהשתנו מהקיים, ו-${cnt('claim')} טענות קיימות שמחכות לאישורך.</p>
<div class="bar"><button type="button" class="act" data-copy="txt-plain">העתקת כל הטקסטים</button><span class="note" style="margin:0">הסיווג נעשה בהשוואה בין הטקסט הנראה בהדמיות לטקסט הנראה באפליקציה האמיתית, ולא לפי זיכרון.</span></div>
<div id="txt-plain" data-text="${esc(plain)}"></div>
${TXT.map(g => `<h2>${g[0]} <small class="rnd">${g[1]}</small></h2><table class="tbl txt"><thead><tr><th>ניסוח</th><th>סיווג</th><th>הערה</th></tr></thead><tbody>${g[2].map(r => `<tr><td class="he">${esc(r[0])}</td><td><span class="tag ${TS[r[1]][1]}">${TS[r[1]][0]}</span></td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table>`).join('')}
<div class="cards c2" style="margin-top:20px"><div class="card"><h3>בדיקת סגנון שבוצעה</h3><p class="note">בטקסט הנראה בהדמיות אין אימוג'י, חצים, מקפים ארוכים, סלאש בין אותיות עבריות וסימני ✓ ו-✕. הסלאש שבטקסט הקיים "/חודש" הוסר בהצעה.</p></div>
<div class="card warn"><h3>מחייב אימות לפני אימוץ</h3><p class="note">"מה שהקלדתם נשמר", "שינויים לא יישמרו עד שהחיבור יחזור" ו"ביטול בכל עת" הם הבטחות מוצר. אם תאמץ אותן, צריך לוודא שהאפליקציה באמת עומדת בהן.</p></div></div></section>`;

// ---------- עמוד: index.html וה-patch ----------
const nm = n => n.replace(/^(\d+)\t(\d+)\t/, '');
const pPatch = `<section class="pg wide"><h1>${bdi('index.html')} וה-patch: מה נכלל בפועל</h1>
<p class="lead">בסבב 2 נכתב שני דברים שנראו סותרים: שלא שיניתי את ${bdi('index.html')}, ושה-patch כולל אלפי שורות. שני המשפטים נכונים. הנה ההבהרה, מחושבת מתוך הריפו בזמן הבנייה.</p>
<div class="cards c2"><div class="card rec"><h3>התשובה בקצרה</h3><ul class="ul"><li>${bdi('index.html')} שונה בפועל בעץ העבודה: ${idxStat[0]} שורות נוספו ו-${idxStat[1]} הוסרו.</li><li>כל השינוי הזה הוא מהסבב הראשון (שכבת העיצוב ${bdi('ux2')}). הוא לא נעשה בסבב השני ובשלישי.</li><li>לפי חותמת הזמן של הקובץ הוא נערך לאחרונה ב-6.12.2026 בשעה 07:51 (UTC), לפני תחילת סבב 2.</li><li>מה ש"לא הוחל" זה העיצובים החדשים של סבבים 2 ו-3, ולא שכבת ${bdi('ux2')} של סבב 1.</li></ul></div>
<div class="card"><h3>ההוכחה</h3><ul class="ul"><li>ה-patch של סבב ראשון וה-patch של סבב שני זהים, פרט לרשומות ביומן ההתאוששות. הסרתי את שורות האינדקס והשוויתי.</li><li>${bdi('sha256')} של סבב ראשון: ${bdi(R1.slice(0, 12) + '…')}</li><li>${bdi('sha256')} של סבב שני: ${bdi(R2.slice(0, 12) + '…')}</li><li>${bdi('sha256')} של סבב שלישי: ${patchHash ? bdi(patchHash.slice(0, 12) + '…') : 'בקובץ SHA256SUMS.txt'}</li></ul></div></div>
<h2>מה ה-patch כולל, לפי קובץ</h2>
<table class="tbl"><thead><tr><th>קובץ</th><th>נוספו</th><th>הוסרו</th><th>מה זה</th></tr></thead><tbody>
<tr><td>${bdi('index.html')}</td><td class="num">${idxStat[0]}</td><td class="num">${idxStat[1]}</td><td>שכבת העיצוב ${bdi('ux2')} של סבב 1, פירוט בטבלה הבאה.</td></tr>
${ntStat.map(r => `<tr><td>${bdi(r[2])}</td><td class="num">${r[0]}</td><td class="num">${r[1]}</td><td>${r[2].includes('smoke') ? 'עדכון בדיקת העשן כך שתכיר בכך שבעיצוב החדש כפתור ההוספה נמצא בניווט התחתון.' : 'רשומות על סבבי העיצוב ביומן ההתאוששות. בסבב 3 נוספה רשומה, ותוקן הניסוח "ולא נגע בריפו" מסבב 2.'}</td></tr>`).join('')}
<tr><td>${bdi('scripts/test-ux2.mjs')}</td><td class="num">${newTest}</td><td class="num">0</td><td>קובץ חדש, בדיקת הדפדפן של שכבת ${bdi('ux2')}. הוא לא במעקב git, ולכן אינו מופיע ב-${bdi('git diff')} רגיל. הוא נכלל ב-patch.</td></tr></tbody></table>
<h2>${bdi('index.html')} לפי אזור</h2>
<table class="tbl"><thead><tr><th>אזור</th><th>שורות</th><th>סוג</th><th>השפעה</th></tr></thead><tbody>
<tr><td>דגל וסקריפט עזר בראש הקובץ</td><td class="num">${blocks[0].a}</td><td>בלוק חדש מסומן ${bdi('UX2:FLAG')}</td><td>מפעיל את ${bdi('html.ux2')} ושומר את הבחירה במכשיר. ללא ${bdi('?ui=classic')} המראה החדש פעיל.</td></tr>
<tr><td>CSS של השכבה</td><td class="num">${blocks[1].a}</td><td>בלוק חדש ${bdi('UX2:CSS')}</td><td>כל הכללים תחת ${bdi('html.ux2')}. בלי הכיתה, הקובץ מתנהג כמו קודם.</td></tr>
<tr><td>ספריית אייקוני SVG</td><td class="num">${blocks[2].a}</td><td>בלוק חדש ${bdi('UX2:SPRITE')}</td><td>סמלים בלבד, אין להם השפעה בלי שימוש.</td></tr>
<tr><td>ניווט ועזרי תצוגה</td><td class="num">${blocks[3].a}</td><td>בלוק חדש ${bdi('UX2:JS')}</td><td>בונה ניווט חדש, ומוסיף כרטיס "מראה המערכת" בהגדרות. הפעולות קוראות לפונקציות הקיימות.</td></tr>
<tr><td>מסך היום ותפריט הפעולות</td><td>${edAdd} נוספו, ${edDel} הוסרו</td><td>עריכה בתוך קוד קיים (${bdi('Today')}, ${bdi('ActionSheet')})</td><td>שינוי בתבניות התצוגה בלבד: אותן קריאות לפונקציות, עם אייקונים והסדר החדש. בעיצוב הקודם האימוג'י והסדר נשמרים. זו הנקודה היחידה שבה קוד קיים שונה.</td></tr>
<tr><th>סך הכול</th><th class="num">${blkTotal + edAdd}</th><th></th><th>${blkTotal} שורות בבלוקים חדשים ו-${edAdd} שורות בעריכות</th></tr></tbody></table>
<div class="cards c2" style="margin-top:16px"><div class="card"><h3>מה לא נכלל</h3><ul class="ul"><li>ההדמיות של סבבים 2 ו-3, הצופים והצילומים. הם נשארים מחוץ לריפו.</li><li>שינוי בלוגיקה, בנתונים, ב-DB, במיגרציות, בהרשאות או ב-Edge Functions.</li><li>commit, push, merge או deploy. הענף מקומי ולא נדחף.</li></ul></div>
<div class="card warn"><h3>איך לחזור לאחור</h3><ul class="ul"><li>בדפדפן: ${bdi('?ui=classic')} מחזיר את המראה הקודם מיד.</li><li>בקוד: ${bdi('git checkout -- index.html scripts/smoke-390.mjs')} ומחיקת ${bdi('scripts/test-ux2.mjs')}, או החלה של ה-patch על ענף נקי רק כשרוצים.</li></ul></div></div>
<p class="note">הניסוח המתוקן הוכנס גם בסיכום סבב 2 שבצופה זה, וביומן ההתאוששות. הקבצים המקוריים של סבב 2 בחבילת ${bdi('deliver-r2')} נשארו כפי שהיו.</p></section>`;

// ---------- הרכבה ----------
const css3 = `
.pg.wide{max-width:1640px}.banner{background:#FFF8E8;border:1px solid #F0D79A;border-radius:12px;padding:10px 14px;margin-bottom:12px;font-size:14px}
nav.tabs{flex-wrap:nowrap}nav.tabs .sep{width:1px;background:#DDE3EA;margin:10px 8px;flex:none}nav.tabs button.old{color:#7A8799}
.stage{margin-top:10px}.stage-box{display:flex;justify-content:center;gap:20px;align-items:flex-start;overflow:hidden;min-height:200px}
button.lnk{color:#0A6B4C;font-weight:700;text-decoration:underline;text-underline-offset:3px;padding:0 2px}
button.act{height:40px;padding:0 18px;border-radius:12px;background:#0C7C59;color:#fff;font-weight:700}
.subtabs{display:flex;gap:6px;flex-wrap:wrap;margin:16px 0 4px}.subtabs button{height:40px;padding:0 16px;border-radius:99px;background:#E3E8EE;font-weight:700;color:#556377}.subtabs button.on{background:#0B1A33;color:#fff}
.tbl.mini th,.tbl.mini td{padding:8px 10px;font-size:13px}.tbl td.num,.tbl th.num{font-variant-numeric:tabular-nums;white-space:nowrap}.tbl td.num.bad{color:#B42318;font-weight:700}.tbl td.num.warn{color:#9A5B00;font-weight:700}
.tbl small{color:#556377}.tbl.txt td.he{font-weight:700;max-width:520px}.rnd{font-size:13px;font-weight:600;color:#556377;margin-inline-start:8px}
.tag.info{background:#E8EEFF;color:#2F4FC9}
bdi[dir=ltr]{white-space:nowrap}.tbl.txt th:nth-child(1){width:44%}.tbl.txt th:nth-child(2){width:190px}
.sws{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.sw{background:#fff;border:1px solid #DDE3EA;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:2px}.sw i{display:block;height:44px;border-radius:8px;border:1px solid rgba(0,0,0,.08);margin-bottom:6px}.sw b{font-size:12.5px;direction:ltr;text-align:start}.sw span{font-size:12.5px;color:#2E3B50}.sw small{font-size:12px;color:#556377;line-height:1.3}.sws.ramp{grid-template-columns:repeat(5,minmax(0,1fr))}
.dot{display:inline-block;width:12px;height:12px;border-radius:4px;margin-inline-end:6px;border:1px solid rgba(0,0,0,.15);vertical-align:-1px}
.stage .bar{margin-bottom:12px}
@media(max-width:1000px){.sws.ramp{grid-template-columns:repeat(2,1fr)}}
`;
const NAV = [['sum3', 'סיכום סבב 3'], ['cmp', 'A מול A+'], ['pal', 'פלטה'], ['fnt', 'פונטים'], ['topics', 'נושאים פתוחים'], ['texts', 'טקסטים'], ['patch', 'index.html וה-patch'], null, ['r2s', 'סבב 2: מסכים', 1], ['icons', 'סבב 2: אייקונים', 1], ['brand', 'סבב 2: מיתוג', 1], ['assets', 'סבב 2: נכסים', 1], ['sum', 'סבב 2: סיכום', 1]];
const pages = {
  sum3: pSum3, cmp: pCmp, pal: pPal, fnt: pFnt, topics: pTopics, texts: pTexts, patch: pPatch,
  r2s: `<section class="pg wide"><h1>סבב 2: מסכים ושתי הוריאציות</h1><p class="lead">נשמר כפי שנמסר בסבב 2. A מימין ו-B משמאל, באותם נתוני דמו.</p>${ST('r2s')}</section>`,
  icons: pIcons, brand: pBrand, assets: pAssets, sum: pSum2,
};
const html = `<!DOCTYPE html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PLTO Sales, סבב עיצוב 3</title><style>${css2}\n${css3}</style></head>
<body><svg width="0" height="0" style="position:absolute" aria-hidden="true">${sprite}</svg>
<header class="top">${lockup}<div><h1>סבב עיצוב 3: בחירת השפה העיצבית</h1><p>הדמיות בלבד. לא הוחל על האפליקציה, ללא commit, push, merge או deploy.</p></div></header>
<nav class="tabs" aria-label="לשוניות">${NAV.map(n => n ? `<button type="button" data-tab="${n[0]}"${n[2] ? ' class="old"' : ''}>${n[1].replace(/A\+/g, AP)}</button>` : '<span class="sep"></span>').join('')}</nav>
<main>${Object.entries(pages).map(([k, v]) => `<div data-page="${k}" hidden>${fixAp(v)}</div>`).join('\n')}</main>
<script type="application/json" id="proto-src">${JSON.stringify(proto).replace(/</g, '\\u003c')}</script>
<script type="application/json" id="img-src">${JSON.stringify(IMGS)}</script>
<script type="application/json" id="stage-defs">${JSON.stringify(DEFS).replace(/</g, '\\u003c')}</script>
<script>${rd('src/viewer3-client.js')}</script>
</body></html>`;
writeFileSync(R + 'viewer3.html', html);
writeFileSync(R + 'texts-for-review-r3.txt', 'טקסטים לבדיקה, סבבים 2 ו-3: טיוטה בלבד. דוד הוא העורך הסופי של כל טקסט שפונה למשתמשים.\nסיווג: קיים באפליקציה, ניסוח חדש, שינוי מהקיים, טענה קיימת שדורשת אישור. הסיווג נעשה בהשוואה לטקסט הנראה באפליקציה האמיתית.\n\n' + plain + '\n');
console.log('viewer3.html', (html.length / 1024).toFixed(0) + 'KB', 'texts', nTxt, 'idx hunks', hunks.length, 'blocks', blkTotal, 'edits', '+' + edAdd + '/-' + edDel);
