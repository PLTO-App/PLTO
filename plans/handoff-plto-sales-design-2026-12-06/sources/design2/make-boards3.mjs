// לוחות השוואה לסבב 3, כתמונות. כל התמונות הן צילומי מסך של ההדמיות ושל האפליקציה הקיימת מול נתוני דמו.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const R = '/tmp/claude-0/s/001092284543/scratchpad/design2/', S = R + 'b3src/', C = R + 'topics/current/', O = R + 'boards3/';
mkdirSync(O, { recursive: true });
const css = `*{box-sizing:border-box}body{margin:0;background:#E9EDF2;font-family:'Noto Sans Hebrew','Heebo',Arial,sans-serif;direction:rtl;color:#0F1B2D}.b{padding:40px 48px 48px;display:inline-block}.t{font-weight:800;font-size:30px;line-height:1.2;margin:0 0 4px}.s{font-size:16px;line-height:1.5;color:#556377;margin:0 0 26px;max-width:1100px}.row{display:flex;gap:36px;align-items:flex-start}.stack{display:flex;flex-direction:column;gap:36px}.col{display:flex;flex-direction:column;gap:10px}.l{font-weight:800;font-size:18px}.l small{display:block;font-weight:400;font-size:13.5px;color:#556377;margin-top:2px}img{display:block;border-radius:14px;border:1px solid #D5DCE5;background:#fff}.sw{display:flex;gap:10px;margin:0 0 26px}.sw div{width:170px;border-radius:12px;background:#fff;border:1px solid #D5DCE5;overflow:hidden;font-size:13px}.sw i{display:block;height:46px}.sw b,.sw span{display:block;padding:0 10px}.sw b{padding-top:6px;direction:ltr;text-align:start}.sw span{padding-bottom:8px;color:#556377;font-size:12.5px}`;
const need = f => { if (!existsSync(f)) throw new Error('חסר ' + f); return 'file://' + f; };
const im = (f, w) => `<img src="${need(f)}" width="${w}">`;
const col = (l, sub, f, w) => `<div class="col"><div class="l">${l}${sub ? `<small>${sub}</small>` : ''}</div>${im(f, w)}</div>`;
const L = { a: ['A', 'רגועה, כפי שנבחרה בסבב 2'], ap: ['A+', 'A עם מרכז הפעולות והמשפך המלא'] };
const sw = (n, h, u) => `<div><i style="background:${h}"></i><b>${n} ${h}</b><span>${u}</span></div>`;
const boards = [
  ['b3-1-today-phone', 'מסך היום בטלפון: A מול A+', 'אותם נתוני דמו. ההבדל במרכז הפעולות: מסננים לפי סוג ורשימה מסוננת עם "הצגת עוד".', `<div class="row">${col(L.a[0], L.a[1], S + 'a-today-phone-tall.png', 390)}${col(L.ap[0], L.ap[1], S + 'ap-today-phone-tall.png', 390)}</div>`],
  ['b3-2-today-desktop', 'מסך היום במחשב: A מול A+', 'ב-A+ מרכז הפעולות הוא טבלה עם סטטוס, שווי ופעולות בכל שורה.', `<div class="stack">${col(L.a[0], L.a[1], S + 'a-today-desktop-tall.png', 1280)}${col(L.ap[0], L.ap[1], S + 'ap-today-desktop-tall.png', 1280)}</div>`],
  ['b3-3-funnel-desktop', 'משפך במחשב: A מול A+', 'ב-A+ כל חמשת השלבים נראים יחד, עם פס משפך. בטלפון המשפך זהה ל-A.', `<div class="stack">${col(L.a[0], L.a[1], S + 'a-funnel-desktop-tall.png', 1280)}${col(L.ap[0], L.ap[1], S + 'ap-funnel-desktop-tall.png', 1280)}</div>`],
  ['b3-4-palette-orange', 'פלטה: כתום מרוסן', 'הכתום #D66329 במקום #FF6B2C. שאר הצבעים של A לא שונו. בהדמיה: מונה בניווט הצדדי ומונה במסנן הפעיל.', `<div class="sw">${sw('--or', '#D66329', 'מילוי')}${sw('--on-or', '#0B1A33', 'טקסט על מילוי')}${sw('--or-deep', '#A94E1F', 'טקסט על בהיר')}${sw('--or-bg', '#FBEADF', 'רקע עדין')}${sw('--or-lite', '#F2A47B', 'טקסט על נייבי')}</div><div class="stack">${col('A+ בלי כתום', '', S + 'ap-today-desktop.png', 1280)}${col('A+ עם הכתום המרוסן', '', S + 'ap-today-desktop-o1.png', 1280)}</div>`],
  ['b3-5-fonts-phone', 'פונטים במסך היום, טלפון', 'אותו מסך בשלושה פונטים. Heebo הוא הפונט באפליקציה היום. Rubik להשוואה בלבד.', `<div class="row">${col('Assistant', '', S + 'ap-today-phone-fasst-tall.png', 390)}${col('Heebo', 'באפליקציה היום', S + 'ap-today-phone-fheebo-tall.png', 390)}${col('Rubik', 'להשוואה', S + 'ap-today-phone-frubik-tall.png', 390)}</div>`],
  ['b3-6-fonts-funnel', 'פונטים במשפך, מחשב', 'במשפך עם Heebo נחתך שם השכונה בכרטיס "תל אביב, שכונת הצפון". עם Assistant לא.', `<div class="stack">${col('Assistant', '', S + 'ap-funnel-desktop-fasst-tall.png', 1280)}${col('Heebo', 'באפליקציה היום', S + 'ap-funnel-desktop-fheebo-tall.png', 1280)}</div>`],
  ['b3-7-look-default', 'ברירת המחדל של המראה: קיים', 'עיצוב קודם מול שכבת ux2 בעץ העבודה. צילומי מסך של האפליקציה האמיתית מול נתוני דמו.', `<div class="row">${col('עיצוב קודם, טלפון', 'ענף ראשי', C + 'today-classic-phone.png', 390)}${col('שכבת ux2, טלפון', 'עץ עבודה, לא ממוזג', C + 'today-new-phone.png', 390)}<div class="stack">${col('עיצוב קודם, מחשב', '', C + 'today-classic-desktop.png', 640)}${col('שכבת ux2, מחשב', '', C + 'today-new-desktop.png', 640)}</div></div>`],
  ['b3-8-settings', 'מסך הגדרות: קיים מול הצעה', 'קיים: 11 קבוצות מתקפלות ו-27 אימוג\'ים. הצעה: 10 קבוצות בכרטיסים עם סטטוס, ללא אימוג\'ים. ההצעה מציגה רשימה בלבד.', `<div class="row">${col('קיים, עיצוב קודם', 'כל הקבוצות פתוחות', C + 'settings-classic-phone-full.png', 390)}${col('הצעה, A+', 'הדמיה בלבד', S + 'ap-settings-phone-tall.png', 390)}</div>`],
  ['b3-9-lock', 'מסך נעילה: קיים מול הצעה', 'קיים: אימוג\'י, טקסט CSS במקום לוגו, אותיות על הספרות, הספרה 0 לא במרכז. הצעה: מראה בלבד, ללא שינוי בלוגיקה.', `<div class="row">${col('קיים', 'זהה בעיצוב הקודם ובשכבת ux2', C + 'lock-classic-phone.png', 390)}${col('הצעה, A+', '', S + 'ap-lock-phone.png', 390)}</div>`],
  ['b3-10-paywall', 'קופת תשלום: קיים מול הצעה', 'אותם מחירים, חבילות ותכונות. ההצעה ללא אימוג\'ים. הטענות בתחתית קיימות היום בקוד וממתינות לאישורך.', `<div class="row">${col('קיים', 'אחרי סיום ניסיון', C + 'paywall-classic-phone-full.png', 390)}${col('הצעה, A+', '', S + 'ap-paywall-phone-tall.png', 390)}</div>`],
];
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files'] });
for (const [n, t, s, body] of boards) {
  const phone = /phone|settings|lock|paywall|look/.test(n);
  const page = await b.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: phone ? 2 : 1 });
  const f = O + n + '.html'; writeFileSync(f, `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><style>${css}</style><div class="b"><h1 class="t">${t}</h1><p class="s">${s}</p>${body}</div></html>`);
  await page.goto('file://' + f); await page.waitForTimeout(500);
  await page.screenshot({ path: O + n + '.png', fullPage: true }); console.log(n); await page.close();
}
await b.close();
