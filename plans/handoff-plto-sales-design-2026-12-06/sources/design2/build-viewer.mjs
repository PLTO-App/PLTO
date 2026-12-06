// בונה viewer.html: קובץ יחיד עם הפרוטוטייפ, עמודי האייקונים, המיתוג והנכסים, והסיכום
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const R = '/tmp/claude-0/s/001092284543/scratchpad/design2/';
const NM = R + 'pkg/node_modules/';
const rd = f => readFileSync(R + f, 'utf-8');
const b64 = f => readFileSync(f).toString('base64');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// --- ספרייט
const ICONS = rd('src/icons.txt').split(/\s+/).filter(Boolean);
let sprite = '';
for (const n of ICONS) {
  const f = NM + 'lucide-static/icons/' + n + '.svg';
  if (!existsSync(f)) continue;
  const inner = readFileSync(f, 'utf-8').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  sprite += `<symbol id="i-${n}" viewBox="0 0 24 24">${inner}</symbol>`;
}
const ic = (n, c) => `<svg class="ic${c ? ' ' + c : ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
// --- פונטים לצ'רום של הצופה
const HE = 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F';
const LA = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
let fonts = '';
for (const w of [400, 600, 800]) for (const [sub, rng] of [['hebrew', HE], ['latin', LA]])
  fonts += `@font-face{font-family:'VwHe';font-style:normal;font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(`${NM}@fontsource/assistant/files/assistant-${sub}-${w}-normal.woff2`)}) format('woff2');unicode-range:${rng}}\n`;
// --- איורים
const win = {}; new Function('window', rd('src/art.js'))(win);
const ART = win.ART;
// --- נתוני מיפוי אימוג'ים (ספירה אמיתית מתוך index.html)
const src = readFileSync('/home/user/PLTO/index.html', 'utf-8').replace(/️/g, '');
const MAP = [['✅', 'circle-check', 'אישור, הצלחה'], ['📋', 'clipboard-list', 'רשימה, כרטיס'], ['✨', 'sparkles', 'AI והדגשה'], ['🏠', 'house', 'נדל"ן'], ['💬', 'message-circle', 'הודעה, וואטסאפ'], ['🎯', 'target', 'יעד'], ['✓', 'check', 'סימון'], ['🚀', 'rocket', 'התחלה'], ['🔗', 'link', 'קישור'], ['✕', 'x', 'סגירה'], ['📞', 'phone', 'שיחה'], ['🔒', 'lock', 'נעילה, הרשאה'], ['🤝', 'handshake', 'שותפים, לקוח'], ['⚡', 'zap', 'פעולה מהירה'], ['🎁', 'gift', 'ניסיון חינם'], ['💡', 'lightbulb', 'טיפ'], ['💰', 'banknote', 'שווי, תקציב'], ['🔄', 'refresh-cw', 'שינוי שלב'], ['📅', 'calendar', 'תאריך, יומן'], ['🎨', 'palette', 'עיצוב'], ['🎉', 'party-popper', 'חגיגה, רק בעסקה שנסגרה'], ['📊', 'chart-column', 'ביצועים'], ['⭐', 'star', 'דירוג, מועדף'], ['⚠', 'triangle-alert', 'אזהרה'], ['⚖', 'scale', 'עריכת דין'], ['👥', 'users', 'לקוחות, צוות'], ['📧', 'mail', 'מייל'], ['🏆', 'trophy', 'הישג'], ['⏳', 'hourglass', 'ממתין'], ['📄', 'file-text', 'מסמך'], ['✏', 'pencil', 'עריכה'], ['📤', 'upload', 'העלאה, ייבוא'], ['📍', 'map-pin', 'מיקום'], ['🔔', 'bell', 'תזכורת'], ['📝', 'notebook-pen', 'הערה'], ['➕', 'plus', 'הוספה'], ['🤖', 'bot', 'AI'], ['🗑', 'trash-2', 'מחיקה'], ['✦', 'sparkle', 'קישוט'], ['⏰', 'alarm-clock', 'איחור'], ['❄', 'snowflake', 'ליד קר'], ['📲', 'smartphone', 'נייד'], ['🔍', 'search', 'חיפוש'], ['🔥', 'flame', 'ליד חם'], ['🚫', 'ban', 'חסימה, לא רלוונטי'], ['📢', 'megaphone', 'שיווק'], ['👤', 'user', 'משתמש'], ['🔑', 'key-round', 'סיסמה, גישה'], ['📬', 'inbox', 'תיבה'], ['🧮', 'calculator', 'מחשבון'], ['📈', 'trending-up', 'מגמה'], ['⚙', 'settings', 'הגדרות'], ['🚧', 'construction', 'בבנייה'], ['💾', 'save', 'שמירה'], ['❌', 'circle-x', 'ביטול, שגיאה']];
const NOICON = [['👋', 'ברכה'], ['🙂', 'טון'], ['😊', 'טון'], ['🙏', 'טון']];
const cnt = e => src.split(e).length - 1;
const rows = MAP.map(m => ({ e: m[0], n: m[1], note: m[2], c: cnt(m[0]) })).sort((a, b) => b.c - a.c);
const mapped = rows.reduce((s, r) => s + r.c, 0);
const noIcon = NOICON.map(x => ({ e: x[0], note: x[1], c: cnt(x[0]) }));
const usedIcons = ICONS.filter(n => existsSync(NM + 'lucide-static/icons/' + n + '.svg'));
const BASE_HASH = readFileSync('/home/user/PLTO/index.html').length;

const pagesIcons = `
<section class="pg"><h1>מערכת אייקונים אחידה</h1><p class="lead">כל האימוג'ים והסמלים המעורבים בממשק מוחלפים באייקוני Lucide, באותו קו, אותם גדלים ואותו צבע לפי הטקסט. אייקון אחד לכל משמעות.</p>
<div class="cards c3">
 <div class="card"><h3>מפרט</h3><ul class="ul"><li>ספרייה: Lucide גרסה <bdi dir="ltr">1.88.0</bdi>, רישיון <bdi dir="ltr">ISC</bdi>, מותר להתאים ולערוך</li><li>עובי קו: 1.5 בוריאציה A, 2 בוריאציה B</li><li>גדלים: 16 בתגיות, 18 בכפתורים, 20 ברירת מחדל, 24 בניווט, 28 במצבים</li><li>צבע: צבע הטקסט הסובב, בלי צבע קבוע</li></ul></div>
 <div class="card"><h3>כללים</h3><ul class="ul"><li>אייקון אחד לכל משמעות, בכל המסכים</li><li>אין אימוג'י ואין סימן טקסטואלי כמו ✓ או ✕ בתוך הממשק</li><li>כפתור עם אייקון בלבד חייב שם נגיש ושטח מגע של 44 פיקסלים</li><li>אייקון קישוטי מסומן כמוסתר מקוראי מסך</li></ul></div>
 <div class="card"><h3>החלפה לאייקונים שלך</h3><ul class="ul"><li>כל האייקונים מוגדרים במקום אחד, כסמל SVG עם מזהה שמתחיל ב-<bdi dir="ltr">i-</bdi></li><li>קובץ חדש בגריד 24 על 24, קווים בלבד, בלי מילוי</li><li>שמות חדשים עם הקידומת <bdi dir="ltr">plto-</bdi>, בהתאם לכללי השמות של הפרויקט</li><li>החלפת קובץ אחד מעדכנת את כל המסכים</li></ul></div>
</div>
<h2>מיפוי אימוג'ים בקוד הקיים</h2>
<p class="note">נספרו מופעים בקובץ <bdi dir="ltr">index.html</bdi>. הספירה כוללת גם טקסטים בתוך קוד, הודעות ותבניות, ולכן היא אומדן של היקף העבודה ולא ספירת מסכים. נמצאו 152 אימוג'ים וסמלים שונים ו-1,485 מופעים. ${rows.length} הנפוצים שבהם, ${mapped.toLocaleString('he-IL')} מופעים, ממופים כאן.</p>
<div class="map">${rows.map(r => `<div class="mrow"><span class="em" aria-hidden="true">${r.e}</span><span class="mc">${r.c}</span><span class="mi">${ic(r.n, 'ic-24')}</span><span class="mn"><b>${r.n}</b><small>${esc(r.note)}</small></span></div>`).join('')}</div>
<div class="cards c2" style="margin-top:20px">
 <div class="card"><h3>ללא החלפה, פשוט להסיר</h3><div class="row">${noIcon.map(x => `<span class="chipx"><span aria-hidden="true">${x.e}</span>${x.c} מופעים, ${x.note}</span>`).join('')}</div><p class="note">ברכות וטון חברי עובדים בלי אייקון. השפה צריכה לשאת את הטון.</p></div>
 <div class="card warn"><h3>חשוב: הודעות שנשלחות ללקוחות</h3><p class="note">תבניות וואטסאפ ומייל והודעות שנוצרות ב-AI נשלחות כטקסט, ואי אפשר לשלוח בהן SVG. אימוג'ים בתוכן כזה הם החלטה של בעל המערכת ולא של שכבת העיצוב, ולכן לא נוגעים בהם בהחלפה.</p></div>
</div>
<h2>האייקונים שמופיעים בהדמיות (${usedIcons.length})</h2>
<div class="inv">${usedIcons.map(n => `<div>${ic(n, 'ic-24')}<small>${n}</small></div>`).join('')}</div></section>`;

const logoURI = 'data:image/webp;base64,' + b64('/tmp/claude-0/s/001092284543/scratchpad/brand/official-assets/assets_images_studio_plto-logo.webp');
const iconURI = 'data:image/png;base64,' + b64('/home/user/PLTO/icons/icon-192.png');
const lk = (w, cls) => `<span class="lk ${cls || ''}"><img src="${logoURI}" alt="PLTO" width="${w}" height="${Math.round(w * 150 / 392)}"><span>Sales</span></span>`;
const pagesBrand = `
<section class="pg"><h1>מיתוג: PLTO נשאר קבוע</h1><p class="lead">הלוגו הרשמי נשאר כמו שהוא, ואחריו הכיתוב Sales. שם המוצר משתנה לפי המערכת (<bdi dir="ltr">PLTO Sales, PLTO Real Estate, PLTO Delivery</bdi>), והשפה העיצבית של כל מערכת עצמאית ולא מועתקת מהאתר.</p>
<h2>ביקורת על הנכסים הקיימים</h2>
<div class="cards c4">
 <div class="card"><div class="stagebox dark"><img src="${logoURI}" alt="הלוגו הרשמי של PLTO" width="190" height="73"></div><h3>הלוגו הרשמי</h3><p class="note">קובץ webp של האתר: כיתוב לבן וחץ זהב, 392 על 150. תקין לשימוש על נייבי כהה. אינו בשימוש במסך הכניסה היום.</p><span class="tag ok">להשתמש</span></div>
 <div class="card"><div class="stagebox dark"><span class="cssmark">PLTO</span></div><h3>הכיתוב במסך הכניסה היום</h3><p class="note">טקסט CSS בפונט <bdi dir="ltr">Helvetica Neue</bdi>, עובי 700, גודל 58, ריווח שלילי. קירוב של הלוגו ולא הקובץ הרשמי.</p><span class="tag bad">להחליף בלוגו הרשמי</span></div>
 <div class="card"><div class="stagebox light"><img src="${iconURI}" alt="אייקון האפליקציה הנוכחי" width="96" height="96" style="border-radius:22px"></div><h3>אייקון האפליקציה</h3><p class="note"><bdi dir="ltr">icons/icon-192.png</bdi>: אות P עם בניינים ובית, סימן נדל"ן ישן. לא תואם ללוגו הרשמי של PLTO Sales.</p><span class="tag warn">החלטה נדרשת</span></div>
 <div class="card"><div class="stagebox light"><svg width="84" height="84" viewBox="0 0 64 64" aria-label="סמל האתר"><rect width="64" height="64" rx="14" fill="#182235"/><path d="M22 47V17h12.5c6.6 0 10.5 3.6 10.5 9.4S41.1 36 34.5 36H29v11z M29 30h5c2.6 0 4-1.3 4-3.6S36.6 23 34 23h-5z" fill="#F3F0E8"/><circle cx="47" cy="45" r="4" fill="#D49A5A"/></svg></div><h3>סמל האתר (favicon)</h3><p class="note">אות P על אריח כהה עם נקודה נחושת, שייך לשפת האתר. לא מועבר למערכת.</p><span class="tag mute">לא להעתיק</span></div>
</div>
<h2>הנעילה של הלוגו והכיתוב</h2>
<div class="cards c2">
 <div class="card"><h3>וריאציה A</h3><div class="stagebox dark wide">${lk(150, 'a')}</div><ul class="ul"><li>Sales באותיות לטיניות מרווחות, בצבע מנטה, עם קו מפריד דק</li></ul></div>
 <div class="card"><h3>וריאציה B</h3><div class="stagebox dark wide">${lk(150, 'b')}</div><ul class="ul"><li>Sales בגלולה כתומה שקופה</li></ul></div>
</div>
<div class="cards c2" style="margin-top:16px">
 <div class="card"><h3>כללים</h3><ul class="ul"><li>הקובץ הרשמי בלבד, בלי שרטוט מחדש ובלי שינוי צבע</li><li>הקובץ לבן, ולכן הלוגו מוצב רק על נייבי כהה</li><li>רוחב מינימלי 72 פיקסלים, ריווח סביב שווה לגובה האות P</li><li>הכיתוב Sales נפרד מהלוגו וניתן להחלפה לפי המערכת</li></ul></div>
 <div class="card warn"><h3>דרוש מהבעלים</h3><ul class="ul"><li>גרסת SVG של הלוגו. הקובץ הקיים רסטרי ברוחב 392, וטוב עד כ-190 פיקסלים בחדות מלאה במסכי רטינה</li><li>גרסה כהה של הלוגו, לשימוש על רקע בהיר, אם רוצים להציג אותו מחוץ לפס הנייבי</li><li>החלטה על אייקון האפליקציה והאייקון בלשונית הדפדפן</li></ul></div>
</div>
<h2>מה לא מועתק מהאתר</h2>
<div class="cards c3"><div class="card"><h3>פלטת צבעים</h3><p class="note">רקע קרם, נחושת וכהה חם. ל-PLTO Sales פלטה עצמאית.</p></div><div class="card"><h3>טיפוגרפיה</h3><p class="note">פונט הכותרות של האתר. במערכת נבחן פונט בעל קריאות גבוהה בנתונים ובמספרים.</p></div><div class="card"><h3>איורים</h3><p class="note">האריחים והאיורים של האתר. האיורים כאן מקוריים, ואת האייקונים החדשים תביא אתה.</p></div></div></section>`;

const A = ART.A, B = ART.B;
const place = [
 ['מסך כניסה', 'איור פתיחה בצד או מתחת לכותרת. בטלפון קטן ולא דוחף את הטופס מתחת לקפל', 'SVG, בטלפון 170 על 100, במחשב 400 על 240', A.hero(170), B.hero(170), 'dark'],
 ['מצב ריק בשלב או ברשימה', 'איור קטן, משפט אחד וכפתור אחד. מחליף "אין נתונים"', 'SVG, 150 על 112', A.emptyStage(110), B.emptyStage(110), ''],
 ['הכול טופל להיום', 'מסך היום כשאין משימות פתוחות. רגע של סיפוק, לא קישוט קבוע', 'SVG, 150 על 112', A.allclear(110), B.allclear(110), ''],
 ['עסקה נסגרה והישגים', 'מופיע פעם אחת ברגע סגירה אמיתי. לא על כל משימה ולא בתוך כרטיסי עבודה', 'SVG, 96 על 96', A.won(96), B.won(96), ''],
];
const pagesAssets = `
<section class="pg"><h1>נכסים ויזואליים: איפה כן ואיפה לא</h1><p class="lead">איורים ותמונות רק במקומות שבהם הם עוזרים להבין מצב או נותנים רגע של סיפוק. כל איור מקורי, וקטורי ובשפה של הוריאציה. אין תמונות סטוק.</p>
<h2>איפה לשלב</h2>
<div class="placet">${place.map(p => `<div class="prow"><div class="pn"><b>${p[0]}</b><p>${p[1]}</p><small>${p[2]}</small></div><div class="pa"><div class="pbox ${p[5]}">${p[3]}<small>A</small></div><div class="pbox ${p[5]}">${p[4]}<small>B</small></div></div></div>`).join('')}</div>
<div class="cards c3" style="margin-top:20px">
 <div class="card"><h3>מקומות נוספים עם ערך</h3><ul class="ul"><li>ברוכים הבאים אחרי ההרשמה, איור אחד</li><li>סוף תקופת הניסיון, איור שמסביר שהנתונים נשמרים</li><li>אין חיבור ושגיאת שרת, אייקון גדול ללא איור</li></ul></div>
 <div class="card no"><h3>איפה לא</h3><ul class="ul"><li>מסך היום, המשפך, טבלאות וכרטיסי ליד</li><li>חלונות, טפסים והודעות קצרות</li><li>כל מקום שמוצגים בו נתוני לקוח, ובוודאי לא איור שנוצר על ידי AI מתוך פרטי ליד</li></ul></div>
 <div class="card"><h3>כללי איור</h3><ul class="ul"><li>צבעי המערכת בלבד, לכל היותר שלושה גוונים</li><li>עובי קו כמו באייקונים, בלי טקסט בתוך האיור</li><li>עד 6KB לאיור, וקטורי ללא רסטר</li><li>טקסט חלופי אמיתי לכל איור משמעותי</li></ul></div>
</div>
<h2>האייקונים החדשים שתביא</h2>
<div class="cards c2"><div class="card"><ul class="ul"><li>SVG על גריד 24 על 24, קווים בלבד, ללא מילוי, בצבע currentColor</li><li>עובי קו אחיד בכל הסט, ומומלץ 1.5 או 2 לפי הכיוון שייבחר</li><li>אני מחבר אותם כסמלים נוספים לצד Lucide, ללא שינוי במסכים הקיימים</li></ul></div><div class="card"><ul class="ul"><li>עד שהאייקונים מגיעים, כל המסכים משתמשים ב-Lucide כברירת מחדל</li><li>כשהקובץ מגיע, מחליפים אייקון אחד אחד לפי טבלת המיפוי, בלי לגעת בלוגיקה</li></ul></div></div></section>`;

const cmp = [
 ['שפת צבעים', 'קנבס בהיר, נייבי רק בשלד ובכרטיס מיקוד אחד, ירוק עמוק לפעולה', 'שלד נייבי עמוק סביב קנבס בהיר, כתום לפעולה, צבע לכל מודול'],
 ['היררכיה', 'כותרת גדולה, מספרים בולטים, קווי מתאר דקים, אין צל', 'כרטיסים עם עומק, אריחי אייקון צבעוניים, מספר ענק ל"דורשים טיפול"'],
 ['מסך היום', 'כרטיס "הצעד הבא" אחד, ואחריו תור לפי דחיפות', 'שורת מדדים, ומרכז פעולות עם מסננים לכל סוג, כל שורה עם שיחה ווואטסאפ'],
 ['משפך', 'שלב אחד בכל פעם, פס התקדמות וטבלה בדסקטופ', 'כל השלבים נראים, פס משפך וכל שלב כעמודה בדסקטופ'],
 ['אייקונים', 'Lucide, קו 1.5, חשוף', 'Lucide, קו 2, בתוך מיכל צבעוני'],
 ['אופי', 'שקט, מקצועי, מוכוון ריכוז', 'פיקוד, אנרגטי, קל לסרוק מצבים'],
 ['סיכון', 'פחות מובחן מרחוק, תלוי באיכות הטיפוגרפיה', 'עומס צבע ומעט חוזר למשחקיות אם לא מחמירים'],
];
const pagesSum = `
<section class="pg"><h1>סיכום והחלטות</h1><p class="lead">שתי וריאציות למסך היום ולמסך המשפך, כניסה, רכיבים, מצבי מערכת וזהות. הכול הדמיה במקום נפרד. לא שיניתי את <bdi dir="ltr">index.html</bdi>, הנתונים או הלוגיקה, ולא בוצעו commit, push או deploy.</p>
<table class="tbl"><thead><tr><th></th><th>A, רגועה</th><th>B, מרכז פיקוד</th></tr></thead><tbody>${cmp.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
<div class="cards c2" style="margin-top:20px">
 <div class="card rec"><h3>המלצה (דעתי, לא עובדה)</h3><p class="note">A כבסיס. היא הכי רחוקה מתבנית CRM כללית, הכי שקטה למי שעובד איתה שעות, והכי רחוקה ממשחק. אני ממליץ לשאול מ-B שני דברים: מסננים בסגנון מרכז הפעולות במסך היום, וסרגל המשפך עם כל השלבים בדסקטופ. B חזקה יותר כמרכז בקרה, אבל דורשת משמעת בשימוש בצבע.</p></div>
 <div class="card"><h3>מה לא נבדק</h3><ul class="ul"><li>ההדמיות רצות על נתוני הדמו, לא על מסד נתונים חי</li><li>הפונטים <bdi dir="ltr">Assistant</bdi> ו-<bdi dir="ltr">Rubik</bdi> מוטמעים בהדמיה בלבד. האפליקציה משתמשת ב-<bdi dir="ltr">Heebo</bdi></li><li>לא נבדקה נגישות במקלדת ובקורא מסך, רק ניגודיות, מטרות מגע וגלישה</li></ul></div>
</div>
<h2>החלטות שנדרשות ממך</h2>
<ol class="ol"><li>איזו וריאציה כבסיס: A, B או A עם רכיבים מ-B</li><li>צבעי השלבים: לפי פלטת הזהות החדשה, או לפי הצבעים שכל עסק מגדיר היום</li><li>פונט: Assistant, Rubik, או להישאר ב-Heebo</li><li>מתי מגיעים האייקונים והלוגו בקובץ SVG, ואיזה אייקון לאפליקציה</li><li>טקסטים: כל הניסוחים בהדמיות הם טיוטה בלבד, ואתה העורך הסופי</li><li>החלטות פתוחות מהסבב הקודם: המראה הברירת מחדל, ועיצוב מחדש של מסכי ההגדרה, הנעילה וקופת התשלום</li></ol>
<p class="note">אחרי ההחלטה אציג תוכנית להחלה הדרגית על שאר המערכת, ולא אתחיל בה לפני אישור.</p></section>`;

const css = `
${fonts}
*{box-sizing:border-box}html,body{margin:0}body{font-family:'VwHe',system-ui,'Segoe UI',sans-serif;background:#F2F4F7;color:#0F1B2D;font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased}
.ic{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;flex:none}.ic-24{width:24px;height:24px}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
header.top{background:#0B1A33;color:#fff;padding:16px 28px;display:flex;align-items:center;gap:20px;flex-wrap:wrap}
header.top h1{font-size:20px;margin:0;font-weight:800}header.top p{margin:0;font-size:13.5px;color:#B9C6DC}
.lk{display:inline-flex;align-items:center;direction:ltr}.lk img{display:block}.lk span{margin-inline-start:10px;font-size:12px;font-weight:700;line-height:1}
.lk.a span{padding-inline-start:10px;border-inline-start:1px solid rgba(255,255,255,.22);letter-spacing:.16em;text-transform:uppercase;color:#7DE0B5}
.lk.b span{padding:4px 10px;border-radius:99px;background:rgba(255,107,44,.18);color:#FFA27A;font-size:12px;letter-spacing:0}
nav.tabs{display:flex;gap:4px;padding:0 24px;background:#fff;border-bottom:1px solid #DDE3EA;overflow-x:auto}
nav.tabs button{height:50px;padding:0 16px;font-weight:700;font-size:14.5px;color:#556377;position:relative;white-space:nowrap}
nav.tabs button.on{color:#0F1B2D}nav.tabs button.on::after{content:"";position:absolute;inset-inline:12px;bottom:-1px;height:3px;border-radius:3px 3px 0 0;background:#0C7C59}
main{padding:22px 28px 60px;max-width:1700px;margin:0 auto}
.bar{display:flex;flex-wrap:wrap;gap:12px 22px;align-items:center;margin-bottom:18px}
.grp{display:inline-flex;gap:2px;padding:3px;background:#E3E8EE;border-radius:12px}
.grp button{height:36px;padding:0 14px;border-radius:9px;font-weight:700;font-size:13.5px;color:#556377}
.grp button.on{background:#fff;color:#0F1B2D;box-shadow:0 1px 3px rgba(11,26,51,.18)}.grp button:disabled{opacity:.4;cursor:default}
#stage{display:flex;justify-content:center;gap:20px;align-items:flex-start;overflow:hidden}
.vcol{flex:none}.vlabel{display:flex;align-items:baseline;gap:10px;margin-bottom:8px;flex-wrap:wrap}.vlabel b{font-size:15px}.vlabel span{font-size:12.5px;color:#556377}
.vframe{overflow:hidden;border-radius:14px;box-shadow:0 8px 28px rgba(11,26,51,.14);background:#fff;border:1px solid #D5DCE5}
.vin{transform-origin:top right}.vin iframe{border:0;display:block;background:#fff}
.pg{max-width:1180px;margin:0 auto}.pg h1{font-size:28px;margin:6px 0 6px;font-weight:800}.pg h2{font-size:19px;margin:30px 0 12px;font-weight:800}.lead{font-size:16px;color:#2E3B50;max-width:820px;margin:0 0 6px}
.cards{display:grid;gap:14px;margin-top:12px}.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
.card{background:#fff;border:1px solid #DDE3EA;border-radius:16px;padding:18px}.card h3{margin:0 0 8px;font-size:15.5px;font-weight:800}
.card.warn{background:#FFF8E8;border-color:#F0D79A}.card.no{background:#FFF1F0;border-color:#F3C4BF}.card.rec{background:#E9F6F0;border-color:#A8DCC3}
.ul{margin:0;padding:0;list-style:none;font-size:14px;color:#2E3B50}.ul li{padding-inline-start:16px;position:relative;margin-top:7px}.ul li::before{content:"";position:absolute;inset-inline-start:0;top:.62em;width:6px;height:6px;border-radius:2px;background:#0C7C59}
.ol{font-size:15px;color:#2E3B50;padding-inline-start:22px}.ol li{margin-top:8px}
.note{font-size:13.5px;color:#556377;margin:8px 0 0}
.map{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.mrow{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #DDE3EA;border-radius:12px;padding:8px 12px;min-height:58px}
.em{font-size:22px;width:30px;text-align:center}.mc{min-width:30px;font-size:12px;font-weight:700;color:#556377;text-align:center;background:#EEF1F5;border-radius:8px;padding:2px 4px}.mi{color:#0C7C59}.mn b{display:block;font-size:13px;direction:ltr;text-align:start}.mn small{display:block;font-size:12px;color:#556377;line-height:1.25}
.row{display:flex;flex-wrap:wrap;gap:8px}.chipx{display:inline-flex;gap:8px;align-items:center;background:#EEF1F5;border-radius:10px;padding:6px 10px;font-size:13px}
.inv{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}.inv div{background:#fff;border:1px solid #DDE3EA;border-radius:12px;padding:12px 6px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;color:#0F1B2D}.inv small{font-size:11px;color:#556377;direction:ltr;text-align:center;overflow-wrap:anywhere}
.stagebox{height:120px;border-radius:12px;display:grid;place-items:center;margin-bottom:12px}.stagebox.dark{background:linear-gradient(155deg,#12284A,#0B1A33)}.stagebox.light{background:#F2F4F7;border:1px solid #DDE3EA}.stagebox.wide{height:96px}
.cssmark{font-family:'Helvetica Neue',Arial,sans-serif;font-weight:700;font-size:58px;line-height:1;color:rgba(255,255,255,.95);letter-spacing:-3.5px;direction:ltr}
.tag{display:inline-block;margin-top:10px;padding:3px 10px;border-radius:99px;font-size:12.5px;font-weight:700}.tag.ok{background:#E3F5EE;color:#0A6B4C}.tag.bad{background:#FEE9E7;color:#B42318}.tag.warn{background:#FFF1D6;color:#9A5B00}.tag.mute{background:#ECEFF3;color:#4F5D75}
.placet{display:flex;flex-direction:column;gap:12px}.prow{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:16px;background:#fff;border:1px solid #DDE3EA;border-radius:16px;padding:16px}
.pn b{font-size:16px}.pn p{margin:4px 0 6px;font-size:14px;color:#2E3B50}.pn small{color:#556377;font-size:12.5px}
.pa{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pbox{border-radius:12px;background:#F2F4F7;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:10px;min-height:150px;overflow:hidden}.pbox.dark{background:linear-gradient(155deg,#12284A,#0B1A33)}.pbox small{font-size:11.5px;font-weight:700;color:#556377}.pbox.dark small{color:#9FB2D0}.pbox svg{max-width:100%;height:auto}
.tbl{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #DDE3EA;border-radius:16px;overflow:hidden;margin-top:14px}.tbl th,.tbl td{padding:12px 16px;text-align:start;font-size:14px;border-top:1px solid #E7EBF0;vertical-align:top}.tbl thead th{background:#F7F9FB;border-top:0;font-size:13.5px}.tbl tbody th{width:130px;color:#556377;font-weight:700}
@media(max-width:1000px){.c3,.c4,.c2{grid-template-columns:1fr}.map{grid-template-columns:repeat(2,minmax(0,1fr))}.prow{grid-template-columns:1fr}}
`;

const clientJs = rd('src/viewer-client.js');
const proto = readFileSync(R + 'proto.html', 'utf-8');
const protoJson = JSON.stringify(proto).replace(/</g, '\\u003c');
const html = `<!DOCTYPE html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PLTO Sales, סבב עיצוב 2</title><style>${css}</style></head>
<body><svg width="0" height="0" style="position:absolute" aria-hidden="true">${sprite}</svg>
<header class="top">${lk(120, 'a')}<div><h1>סבב עיצוב 2: זהות חדשה ל-PLTO Sales</h1><p>הדמיות בלבד. לא הוחל על האפליקציה, ללא שינוי בנתונים או בלוגיקה.</p></div></header>
<nav class="tabs"><button data-tab="screens">מסכים ושתי הוריאציות</button><button data-tab="icons">מערכת אייקונים</button><button data-tab="brand">מיתוג</button><button data-tab="assets">נכסים ויזואליים</button><button data-tab="sum">סיכום והחלטות</button></nav>
<main>
<div data-page="screens"><div class="bar"><div class="grp" role="group" aria-label="מסך">${[['today', 'היום'], ['funnel', 'משפך'], ['login', 'כניסה'], ['components', 'רכיבי ממשק'], ['states', 'מצבי מערכת'], ['identity', 'זהות עיצובית']].map(s => `<button data-screen="${s[0]}">${s[1]}</button>`).join('')}</div>
<div class="grp" role="group" aria-label="מכשיר"><button data-device="phone">טלפון 390</button><button data-device="desktop">מחשב 1280</button></div>
<div class="grp" role="group" aria-label="תצוגה"><button data-view="both">שתיהן</button><button data-view="a">A</button><button data-view="b">B</button></div></div>
<div id="stage"></div></div>
<div data-page="icons" hidden>${pagesIcons}</div>
<div data-page="brand" hidden>${pagesBrand}</div>
<div data-page="assets" hidden>${pagesAssets}</div>
<div data-page="sum" hidden>${pagesSum}</div>
</main>
<script type="application/json" id="proto-src">${protoJson}</script>
<script>${clientJs}</script>
</body></html>`;
writeFileSync(R + 'viewer.html', html);
console.log('viewer.html', (html.length / 1024).toFixed(0) + 'KB', 'emoji rows', rows.length, 'mapped', mapped, 'icons', usedIcons.length, 'index.html bytes', BASE_HASH);
