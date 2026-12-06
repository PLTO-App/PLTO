# גיבוי משחזר: הטמעת PLTO Sales (סבב הטמעה, 6.12.2026)

הגיבוי הזה שומר את כל השינויים של סבב ההטמעה כקובץ patch אחד (`plto-sales-implementation.patch`). העבודה לא נשמרה ב-git: אין Commit, Push, Merge או Deploy.

## מה בפנים

- `plto-sales-implementation.patch`: כל השינויים מול הקומיט `2ec696b49685f6a290ec4945a8afefea19eb85b4` (הענף `claude/plto-sales-full-audit-4euhmd`). כולל קבצים ששונו, קבצים חדשים והלוגו הבינארי.
- `FILES.txt`: רשימת 8 הקבצים שהגיבוי מכסה.
- `SHA256SUMS`: סיכומי SHA-256 של ה-patch ושל 8 הקבצים כפי שהם אחרי ההחלה (נתיבים יחסיים לשורש הריפו).

## שחזור

מעותק נקי של הקומיט הבסיסי (בתיקיית הריפו, בלי שינויים לא שמורים):

```bash
git checkout 2ec696b49685f6a290ec4945a8afefea19eb85b4   # או הענף claude/plto-sales-full-audit-4euhmd
git apply --binary --check plans/handoff-plto-sales-design-2026-12-06/backup-2026-12-06-implementation/plto-sales-implementation.patch
git apply --binary plans/handoff-plto-sales-design-2026-12-06/backup-2026-12-06-implementation/plto-sales-implementation.patch
```

אחרי ההחלה, אימות:

```bash
sha256sum -c plans/handoff-plto-sales-design-2026-12-06/backup-2026-12-06-implementation/SHA256SUMS   # מהשורש של הריפו
node scripts/check-inline-js.mjs && node scripts/test-ux2.mjs && node scripts/smoke-390.mjs
```

## מה אומת

ה-patch הוחל על עותק נקי של `git archive 2ec696b`. כל 8 הקבצים זהים בתוכן (SHA-256) לעץ העבודה, ושאר הקבצים לא השתנו. על העותק המשוחזר רצו `check-inline-js` (0 שגיאות), `test-ux2` (79 עברו, 0 נכשלו) ו-`smoke-390` (11/11).

## הערות

- ה-patch לא כולל את תיקיית הגיבוי עצמה.
- ההחלה לא משנה את אינדקס git ולא יוצרת commit.
