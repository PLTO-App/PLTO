// תקופת הניסיון של 21 יום (10.12.2026, הוחלף מ-45): ההרשמה במסד, הטקסטים באפליקציה ובדף הנחיתה, ופס הניסיון שסופר לפי האורך
// האמיתי של הניסיון של כל עסק (עסק ישן של 45 או 30 יום נשאר "מתוך 45" / "מתוך 30"). רצה עם Supabase מדומה, ולכן לא מוכיחה את המסד החי.
import { startHarness } from './lib/harness.mjs';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf-8');
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) failures++; };

// ── המסד: ההרשמה יוצרת ניסיון של 21 יום, ושום דבר אחר בפונקציה לא השתנה ──
const mig = read('supabase/migrations/135_trial_21_days.sql');
check(/'trial', now\(\) \+ interval '21 days'/.test(mig), 'מיגרציה 135: עסק חדש נוצר עם ניסיון של 21 יום מרגע ההרשמה');
check(/ALTER COLUMN trial_ends_at SET DEFAULT \(now\(\) \+ interval '21 days'\)/.test(mig), 'מיגרציה 135: ברירת המחדל של העמודה היא 21 יום');
check(!/UPDATE\s+(public\.)?tenants/i.test(mig), 'מיגרציה 135 לא משנה עסקים קיימים');
check(/REVOKE EXECUTE[^;]+FROM anon;/.test(mig) && /GRANT\s+EXECUTE[^;]+TO authenticated;/.test(mig), 'מיגרציה 135 שומרת על ההרשאות (לא anon, כן authenticated)');
const body = f => (read(f).match(/CREATE OR REPLACE FUNCTION public\.ensure_agent_and_tenant[\s\S]*?\n\$\$;/) || [''])[0].split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
check(body('supabase/migrations/134_trial_45_days.sql').replace("interval '45 days'", "interval '21 days'") === body('supabase/migrations/135_trial_21_days.sql'),
  'גוף הפונקציה זהה ל-134 מלבד משך הניסיון');

// ── טקסטים: אין "30 יום" או "45 יום" שמתאר את הניסיון. 30 יום של שמירת נתונים, תוקף הזמנה ותוקף הצעת מחיר נשארים ──
const TRIAL_30 = /(30|45) (יום|ימים|ימי)[^<'"`\n]{0,12}(ניסיון|חינם|בחינם)|(ניסיון|חינם)[^<'"`\n]{0,14}\b(30|45) (יום|ימים)|ל-(30|45) יום|מתוך (30|45)|(30|45) ימים על חשבוננו|לנסות (30|45) יום|חינם (30|45) יום|של 45 יום|(30|45) \* 864e5/;
for (const f of ['index.html', 'landing.html', 'sign.html', 'admin.html']) {
  const lines = read(f).split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => TRIAL_30.test(l) && !/^\s*\/\//.test(l.trim()));
  check(lines.length === 0, `${f}: אין טקסט של 30 או 45 יום ניסיון` + (lines.length ? ': ' + lines.map(([n, l]) => `${n}: ${l.trim().slice(0, 70)}`).join(' | ') : ''));
}
const app = read('index.html'), landing = read('landing.html');
check((landing.match(/21 ימים חינם, ללא כרטיס אשראי/g) || []).length === 3, 'דף הנחיתה: תיאורי ה-SEO אומרים 21 ימים');
check(/21 יום חינם, מוכן תוך דקה/.test(landing) && /21 ימים על חשבוננו/.test(landing), 'דף הנחיתה: 21 יום בגיבור ובסגירה');
check(/🎁 21 יום ניסיון בחינם, ללא כרטיס אשראי/.test(app), 'מסך ההרשמה: 21 יום ניסיון בחינם');
check(/ניסיון חינמי של 21 יום ניתן לכל חשבון חדש[^<]*לאחר 21 יום יידרש מנוי/.test(app), 'תנאי השימוש: 21 יום');
check(/RETENTION_DAYS: 30,/.test(app) && /הנתונים נשמרים <strong>30 יום נוספים<\/strong>/.test(app), 'שמירת הנתונים אחרי הניסיון לא השתנתה (30 יום)');

// ── פס הניסיון ושער קישור הגיוס, בדפדפן ──
const { page, errors, close } = await startHarness();
const r = await page.evaluate(() => {
  const day = 864e5, now = Date.now();
  const iso = ms => new Date(ms).toISOString();
  const banner = document.getElementById('trial-banner') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'trial-banner' });
  const run = tenant => {
    State.tenant = { id: 't', plan: 'trial', ...tenant };
    Billing.renderTrialBanner();
    const fill = banner.querySelector('.trial-bar-fill');
    return { text: banner.textContent.replace(/\s+/g, ' '), pct: fill ? parseFloat(fill.style.width) : null, total: Billing.trialTotalDays(), start: Billing.trialStartMs() };
  };
  return {
    fresh: run({ created_at: iso(now), trial_ends_at: iso(now + 21 * day) }),
    mid: run({ created_at: iso(now - 7 * day), trial_ends_at: iso(now + 14 * day) }),
    old30: run({ created_at: iso(now - 10 * day), trial_ends_at: iso(now + 20 * day) }),
    old45: run({ created_at: iso(now - 20 * day), trial_ends_at: iso(now + 25 * day) }),
    noCreated: run({ trial_ends_at: iso(now + 21 * day) }),
    extended: run({ created_at: iso(now), trial_ends_at: iso(now + 400 * day) }),
    trialDays: Billing.TRIAL_DAYS, now,
    gate: (() => {
      // שער קישור הגיוס: נפתח ביום השביעי של הניסיון
      const mk = (id, tag) => document.getElementById(id) || Object.assign(document.body.appendChild(document.createElement(tag)), { id });
      const btn = mk('team-invite-link-btn', 'button'), locked = mk('team-invite-link-locked', 'div');
      const at = (daysIn, plan = 'trial') => {
        State.tenant = { id: 't', plan, created_at: iso(now - daysIn * day), trial_ends_at: iso(now + (21 - daysIn) * day) };
        Team._applyInviteLinkGate();
        return { open: btn.style.display !== 'none', text: locked.textContent };
      };
      return { day: Team.INVITE_LINK_DAY, d0: at(0), d6: at(6), d7: at(7), d10: at(10), paid: at(0, 'basic') };
    })(),
  };
});
check(r.trialDays === 21, 'Billing.TRIAL_DAYS הוא 21');
check(/21 ימים/.test(r.fresh.text) && /מתוך 21/.test(r.fresh.text) && r.fresh.pct === 100, `עסק חדש: "21 ימים", "מתוך 21", הפס מלא (${r.fresh.pct}%)`);
check(/14 ימים/.test(r.mid.text) && /מתוך 21/.test(r.mid.text) && r.mid.pct === 67, `אחרי 7 ימים: 14 ימים מתוך 21, ${r.mid.pct}%`);
check(/25 ימים/.test(r.old45.text) && /מתוך 45/.test(r.old45.text) && r.old45.pct === 56, `עסק שנרשם עם 45 יום נשאר "מתוך 45" (${r.old45.pct}%)`);
check(/מתוך 30/.test(r.old30.text) && r.old30.pct === 67 && r.old30.pct <= 100, `עסק ישן של 30 יום נשאר "מתוך 30" (${r.old30.pct}%)`);
check(r.noCreated.total === 21 && /מתוך 21/.test(r.noCreated.text), 'בלי תאריך הרשמה: נופל ל-21');
check(Math.abs(r.noCreated.start - (r.now)) < 5000, 'בלי תאריך הרשמה: תחילת הניסיון מחושבת מ-21 יום לפני הסיום');
check(r.extended.text.trim() === '' , 'ניסיון שהוארך מעבר לשנה: הפס מוסתר כמו קודם');
check(Math.abs(r.mid.start - (r.now - 7 * 864e5)) < 5000, 'תחילת הניסיון לפי תאריך ההרשמה (בשביל קישור הגיוס)');
check(r.gate.day === 7, 'Team.INVITE_LINK_DAY הוא 7');
check(!r.gate.d0.open && /בעוד 7 ימים/.test(r.gate.d0.text), `קישור גיוס סגור ביום ההרשמה: "${r.gate.d0.text}"`);
check(!r.gate.d6.open && /מחר/.test(r.gate.d6.text), `קישור גיוס סגור אחרי 6 ימים: "${r.gate.d6.text}"`);
check(r.gate.d7.open && r.gate.d10.open, 'קישור גיוס פתוח מהיום השביעי');
check(r.gate.paid.open, 'חבילה בתשלום: קישור גיוס פתוח תמיד');
check(errors.length === 0, 'אין שגיאות בדף' + (errors.length ? ': ' + errors.join(' | ') : ''));
await close();
console.log(failures ? `\n${failures} נכשלו` : '\nכל הבדיקות עברו');
process.exit(failures ? 1 : 0);
