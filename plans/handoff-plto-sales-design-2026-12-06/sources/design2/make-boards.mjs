import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const S = '/tmp/claude-0/s/001092284543/scratchpad/design2/final-shots/';
const O = '/tmp/claude-0/s/001092284543/scratchpad/design2/boards/'; mkdirSync(O, { recursive: true });
const css = `body{margin:0;background:#E9EDF2;font-family:Arial,sans-serif;direction:rtl}.b{padding:40px 48px 48px;display:inline-block}.t{font:800 30px/1.2 Arial;color:#0F1B2D;margin:0 0 4px}.s{font:400 16px/1.4 Arial;color:#556377;margin:0 0 26px}.row{display:flex;gap:40px;align-items:flex-start}.col{display:flex;flex-direction:column;gap:10px}.l{font:700 17px Arial;color:#0F1B2D}.l small{font-weight:400;color:#556377;margin-inline-start:8px;font-size:14px}img{display:block;border-radius:14px;box-shadow:0 10px 30px rgba(11,26,51,.18);background:#fff}.stack{display:flex;flex-direction:column;gap:36px}`;
const LA = ['רגועה: בהיר, שקט, ירוק עמוק', 'מרכז פיקוד: נייבי, כתום, צבע לכל מודול'];
const lab = i => `<div class="l">וריאציה ${i ? 'B' : 'A'}<small>${LA[i]}</small></div>`;
const img = (f, w) => `<img src="file://${S}${f}" width="${w}">`;
const boards = [
  ['board-1-today-phone', 'מסך היום, טלפון 390', 'הצעד הבא ותור לפי דחיפות לעומת מרכז פעולות עם מסננים', `<div class="row">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-today-phone-tall.png', 390)}</div>`).join('')}</div>`],
  ['board-2-funnel-phone', 'משפך, טלפון 390', 'שלב אחד בכל פעם לעומת כל השלבים והכרטיסים עם פעולות', `<div class="row">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-funnel-phone-tall.png', 390)}</div>`).join('')}</div>`],
  ['board-3-today-desktop', 'מסך היום, מחשב 1280', '', `<div class="stack">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-today-desktop-tall.png', 1280)}</div>`).join('')}</div>`],
  ['board-4-funnel-desktop', 'משפך, מחשב 1280', '', `<div class="stack">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-funnel-desktop-tall.png', 1280)}</div>`).join('')}</div>`],
  ['board-5-login', 'מסך כניסה עם הלוגו הרשמי', 'הלוגו הרשמי על נייבי, אחריו הכיתוב Sales. איור מקורי לכל וריאציה', `<div class="stack"><div class="row">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-login-phone-tall.png', 390)}</div>`).join('')}</div><div class="stack">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-login-desktop.png', 1280)}</div>`).join('')}</div></div>`],
  ['board-6-components', 'רכיבי ממשק', 'כפתורים, תגיות, טפסים, תפריטים, חלונות וגרפים', `<div class="row">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-components-desktop-tall.png', 1280)}</div>`).join('')}</div>`],
  ['board-7-states', 'מצבי מערכת והישגים', 'ריק, טעינה, שגיאה, הודעות והישגים', `<div class="row">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-states-desktop-tall.png', 1280)}</div>`).join('')}</div>`],
  ['board-8-identity', 'זהות עיצובית', 'לוגו, פלטה עם ניגודיות, טיפוגרפיה, צורה, אייקונים ואיורים', `<div class="row">${['a', 'b'].map((v, i) => `<div class="col">${lab(i)}${img(v + '-identity-desktop-tall.png', 1280)}</div>`).join('')}</div>`],
];
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files'] });
for (const [n, t, s, body] of boards) {
  const page = await b.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 1 });
  const f = O + n + '.html'; writeFileSync(f, `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><style>${css}</style><div class="b"><h1 class="t">${t}</h1><p class="s">${s}</p>${body}</div></html>`);
  await page.goto('file://' + f); await page.waitForTimeout(500);
  await page.screenshot({ path: O + n + '.png', fullPage: true }); console.log(n); await page.close();
}
await b.close();
