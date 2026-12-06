# HANDOFF-FILES: איפה כל חומרי ההעברה

נכון ל-6.12.2026. כל החומרים נשמרים בריפו, בתיקייה:

`plans/handoff-plto-sales-design-2026-12-06/`

הנתיבים בהמשך יחסיים לתיקייה הזאת. הסשן החדש לא צריך שום העברה ידנית, כל עוד הוא פועל על הענף `claude/plto-sales-full-audit-4euhmd` (ראו סעיף 4).

---

## 1. מבנה התיקייה

```
plans/handoff-plto-sales-design-2026-12-06/
  SESSION-HANDOFF.md            סיכום מצב מלא: סבבים, שינויים, בדיקות, ממצאים, החלטות
  NEW-SESSION-PROMPT.md         פרומפט פתיחה לסשן החדש
  HANDOFF-FILES.md              הקובץ הזה
  MANIFEST.sha256               sha256 לכל קובץ בתיקייה (לאימות)
  patch/
    plto-sales-redesign.patch   עץ העבודה המלא (שכבת ux2 ועוד). העותק הבטוח של השינויים
  viewer/
    plto-sales-round3-viewer.html      הצופה של סבב 3 (קובץ אחד, לפתיחה בדפדפן במחשב)
    plto-sales-round3-prototype.html   ההדמיה עצמה (A, B, A+)
  reports/
    texts-for-review.txt        48 טקסטים מסווגים לעריכת דוד
    patch-breakdown-he.txt      מה כלול ב-patch, לפי קובץ ואזור
    verification-summary.txt    מה נבדק ומה לא
    README-he.txt               תיאור חבילת סבב 3 כפי שנמסרה
  context/
    plto-sales-audit-2026-12-05.md            דוח הביקורת (סבב 1)
    plto-sales-product-ux-master-plan.md      תוכנית אב למוצר ול-UX (סבב 1)
    plto-sales-ux-sketches.html               שרטוטי UX (סבב 1)
  sources/
    README-he.txt               מה יש, מה חסר, ואיך בונים מחדש
    design2/                    מקורות ההדמיות, סקריפטי בנייה, בדיקה וצילום
    brand/official-assets/      נכסי המותג הרשמיים (הלוגו נדרש לבנייה)
```

---

## 2. קבצי מפתח, גדלים ו-hash

| קובץ | גודל (בתים) | sha256 |
|---|---:|---|
| `patch/plto-sales-redesign.patch` | 121,763 | `67fa0eecd12b828085553ff53e48d869768045049bd013d79f378e8417b97377` |
| `viewer/plto-sales-round3-viewer.html` | 1,544,712 | `f943f1a8de532d4728c9e8ec0f7ed187c11961155fca3cd4a68ca546eab20c34` |
| `viewer/plto-sales-round3-prototype.html` | 617,357 | `ed02c1debfc769fa664a97e32945090fce8369c3000abfd38967d7a417b90f2d` |

שאר הקבצים: `MANIFEST.sha256`. לאימות מתוך התיקייה: `sha256sum -c MANIFEST.sha256`.

---

## 3. מה לא נשמר בריפו, ולמה

- **חבילות ה-zip של סבבים 2 ו-3 ולוחות ההשוואה (PNG, כ-10MB):** הם כבדים והיסטוריית git שומרת אותם לתמיד. הלוחות הם תמונות סטטיות של אותם מסכים שמופיעים בצופה, וכל שאר התוכן שלהם נמצא בצופה ובתיקיית `viewer/`.
- **`pkg/node_modules` (82MB):** להתקין מחדש.
- **צילומי מסך ישנים ו-`topics/current` (28MB):** לא נדרשים לבנייה, ואפשר ליצור אותם מחדש (ראו `sources/README-he.txt`).
- **`proto.html` ו-`viewer3.html` בתוך `sources/`:** נמצאים ב-`viewer/` בשמות אחרים, זהים בייט לבייט לתוצר הבנייה.
- **חבילות וצילומי גלם של סבב 1 וגיבויי הסשן:** ה-patch הנוכחי כולל את כל מה שכללו.
- `sources/design2/pkg/package.json` ו-`package-lock.json` נשמרו בשם `package.deps.json` ו-`package-lock.deps.json`, כי `.gitignore` של הריפו מתעלם מהשמות המקוריים.

---

## 4. מה צריך כדי שהסשן החדש יראה את התיקייה

1. התיקייה קיימת רק בענף `claude/plto-sales-full-audit-4euhmd` (לאחר Commit ו-Push שאושרו על ידי דוד), ולא ב-`main`.
2. הסשן החדש צריך לעבוד על הענף הזה. אם התיקייה לא נמצאת: `git fetch origin claude/plto-sales-full-audit-4euhmd`, ואז `git checkout claude/plto-sales-full-audit-4euhmd`. אם הענף לא קיים ב-origin, ההעברה לא נדחפה, ויש לעצור ולדווח לדוד.
3. **לא למזג את התיקייה ל-`main` כמו שהיא.** הריפו מוגש כאתר סטטי (קיים `CNAME`), ולכן קבצים ב-`main` עשויים להיות נגישים ברשת. התיקייה כוללת תוכנית מוצר פנימית ונתוני דמו. לפני כל מיזוג: להחליט עם דוד אם להשאיר, להסיר או להעביר אותה.
4. **שינויי הקוד עצמם (`index.html` ועוד) לא נמצאים בענף.** הם נשמרו רק כ-patch. בענף ה-HEAD של הקוד נשאר `8fa161d` ועץ העבודה נקי, ולכן שחזור שכבת `ux2` דורש להחיל את ה-patch (סעיף 5).

---

## 5. שחזור עץ העבודה מה-patch (באישור דוד בלבד)

הפקודות נוגעות רק בארבעה קבצים ומשחזרות את מצב סוף סבב 3, ללא Commit.

1. לוודא את הענף ושעץ העבודה נקי: `git status --short` ריק.
2. בדיקה בלבד: `git apply --check plans/handoff-plto-sales-design-2026-12-06/patch/plto-sales-redesign.patch`. ה-patch נכתב מול HEAD `8fa161d` ונוגע ב-`index.html`, `plans/recovery-log-2026-10-15.md`, `scripts/smoke-390.mjs` ו-`scripts/test-ux2.mjs`. תוספת תיקיית ההעברה לא מתנגשת בו. אם הבדיקה נכשלת (למשל, שהקבצים האלה השתנו בענף), לעצור ולדווח, לא לכפות.
3. אם עבר ודוד אישר: `git apply plans/handoff-plto-sales-design-2026-12-06/patch/plto-sales-redesign.patch`.
4. לוודא: `git diff --numstat` מציג `995 11 index.html`, `9 0 plans/recovery-log-2026-10-15.md`, `7 2 scripts/smoke-390.mjs`, וקיים `scripts/test-ux2.mjs` (243 שורות, לא במעקב).

חזרה לאחור: `git checkout -- index.html plans/recovery-log-2026-10-15.md scripts/smoke-390.mjs` ומחיקת `scripts/test-ux2.mjs`. בדפדפן: `?ui=classic` מחזיר את המראה הקודם.

---

## 6. אימות שנעשה לפני השמירה

- ה-patch: `git apply --check` על ייצוא נקי של HEAD `8fa161d` עבר, והקבצים אחרי ההחלה זהים בייט לבייט לעץ העבודה של סוף הסשן.
- בנייה מהמקורות: `proto.html` ו-`viewer3.html` נבנו מחדש מהמקורות והיו זהים בייט לבייט לתוצר שנמסר.
- סריקה של הקבצים שנשמרו לא מצאה מפתחות או סודות (`service_role`, `sk-ant`, JWT).
- לא נבדק: `npm install` מאפס, והרצת סקריפטי הבדיקה והצילום מהעותק בריפו.
