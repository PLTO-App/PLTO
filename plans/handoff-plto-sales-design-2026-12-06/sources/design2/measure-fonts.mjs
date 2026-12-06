import { writeFileSync, statSync } from 'node:fs';
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const FONTS = [['asst', 'AsstHe', 'assistant', 'Assistant'], ['heebo', 'HeeboHe', 'heebo', 'Heebo'], ['rubik', 'RubikHe', 'rubik', 'Rubik']];
const STR = [
  ['תווית: דורשים טיפול', 'דורשים טיפול', 12.5, 600], ['תגית: הצעד הבא, 1 מתוך 11', 'הצעד הבא, 1 מתוך 11', 12.5, 700],
  ['כפתור: שמרו לי מקום, צוות', 'שמרו לי מקום, צוות', 15, 700], ['שורת סיבה: follow-up', 'להתקשר לתמר לוי, follow-up אחרי שליחת mood board', 13, 400],
  ['כותרת ראשית 28', 'מערכת מכירות לעסקים', 28, 800], ['כותרת קופה 26', 'הניסיון הסתיים, הנתונים שלך בטוחים', 26, 800],
  ['שם ליד 15.5', 'פרופ׳ ישי זיו ומשפחת כהן', 15.5, 700], ['שם שלב 14.5', 'ביקור מדידה', 14.5, 800],
  ['מספר גדול: ₪3.3M', '₪3.3M', 26, 800], ['טלפון', '0501234567', 14.5, 700], ['ספרות: 11 12 95%', '11 12 95%', 26, 800],
];
const res = { widths: [], pages: {}, files: {} };
// 1. רוחב מחרוזות
const pg = await (await b.newContext({ viewport: { width: 400, height: 600 } })).newPage();
await pg.goto('file:///tmp/claude-0/s/001092284543/scratchpad/design2/proto.html?v=ap&s=specimen&m=phone');
await pg.waitForTimeout(300);
for (const [label, text, size, w] of STR) {
  const row = { label, text, size, w, widths: {} };
  for (const [k, fam] of FONTS) {
    row.widths[k] = await pg.evaluate(async ([fam, text, size, w]) => { await document.fonts.load(`${w} ${size}px ${fam}`, text); const c = document.createElement('canvas').getContext('2d'); c.font = `${w} ${size}px ${fam}`; return c.measureText(text).width; }, [fam, text, size, w]);
  }
  res.widths.push(row);
}
// 2. שבירות שורה וגובה עמוד בכל מסך
const SCREENS = [['today', 'phone'], ['today', 'desktop'], ['funnel', 'phone'], ['funnel', 'desktop'], ['settings', 'phone'], ['paywall', 'phone'], ['paywall', 'desktop']];
for (const [s, m] of SCREENS) {
  const phone = m === 'phone'; res.pages[s + ':' + m] = {};
  for (const [k] of FONTS) {
    const p = await (await b.newContext({ viewport: { width: phone ? 390 : 1280, height: phone ? 844 : 800 }, locale: 'he-IL' })).newPage();
    await p.goto(`file:///tmp/claude-0/s/001092284543/scratchpad/design2/proto.html?v=ap&s=${s}&m=${m}&tall=1&f=${k}`); await p.waitForTimeout(300); await p.evaluate(() => document.fonts.ready);
    res.pages[s + ':' + m][k] = await p.evaluate(() => {
      let extra = 0, n = 0, clipped = 0;
      document.querySelectorAll('body *').forEach(el => {
        if (el.closest('svg') || el.children.length > 0 && ![...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return;
        const cs = getComputedStyle(el); if (cs.display === 'inline' || cs.display === 'contents') return;
        const txt = [...el.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent.trim()).join(''); if (!txt) return;
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4, h = el.getBoundingClientRect().height;
        const lines = Math.max(1, Math.round(h / lh)); n++; if (lines > 1) extra += lines - 1;
        if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible') clipped++;
      });
      return { h: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight), extraLines: extra, textEls: n, clipped };
    });
    await p.context().close();
  }
}
// 3. גדלי קבצים
const NM = 'pkg/node_modules/@fontsource/';
for (const [k, , pkg] of FONTS) {
  const sz = ws => ws.reduce((t, w) => t + ['hebrew', 'latin'].reduce((a, sub) => a + statSync(`${NM}${pkg}/files/${pkg}-${sub}-${w}-normal.woff2`).size, 0), 0);
  res.files[k] = { w3: sz([400, 700, 800]), w5: sz([400, 500, 600, 700, 800]) };
}
writeFileSync('fonts-measure.json', JSON.stringify(res, null, 1));
await b.close();
console.log('widths (px) and ratio vs Assistant:');
for (const r of res.widths) console.log(r.label.padEnd(30), ['asst', 'heebo', 'rubik'].map(k => r.widths[k].toFixed(1).padStart(7)).join(' '), ' heebo/asst', (r.widths.heebo / r.widths.asst).toFixed(3), ' rubik/asst', (r.widths.rubik / r.widths.asst).toFixed(3));
const avg = k => (res.widths.reduce((t, r) => t + r.widths[k] / r.widths.asst, 0) / res.widths.length).toFixed(3);
console.log('avg ratio  heebo', avg('heebo'), ' rubik', avg('rubik'));
console.log('\npage: height / extraLines / clipped');
for (const [sm, v] of Object.entries(res.pages)) console.log(sm.padEnd(16), ['asst', 'heebo', 'rubik'].map(k => `${k}: ${v[k].h}/${v[k].extraLines}/${v[k].clipped}`).join('   '));
console.log('\nfile bytes', JSON.stringify(res.files));
