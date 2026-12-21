# הכנת מיגרציה 137: קליטת לידים (הכנה בלבד, לא הוחלה)

**מצב (20.12.2026):** הכל בענף מקומי `claude/lead-intake-prep-137`. לא נדחף ל-`PLTO-App/plto`, לא הוחל על שום מסד, לא נפרס. מסמך התכנון המלא נמצא בריפו האתר (`pltoimpact-stack/plto-website`, `docs/sales-intake-end-to-end-design.md`).

## מה בענף
| קובץ | תפקיד |
|---|---|
| `supabase/migrations/137_lead_intake.sql` | טבלאות מקורות ומפתחות, יומן קליטה (בלי PII), תפקידי שלבים, מצב אוטומציה והגדרות; `intake_lead`, כללי כפילות, `apply_followup_decision`. RLS פעיל בלי מדיניות, EXECUTE רק ל-`service_role` |
| `supabase/ops/137_intake_stage_roles_plto.sql` | סקריפט תפעול חד-פעמי: תפקידי ששת השלבים של עסק PLTO (`7fc779ef…`). נכשל בלי לשנות דבר אם השלבים, השמות, הסדר או הדגלים שונים |
| `supabase/rollbacks/137_lead_intake.rollback.sql` | ביטול: מוחק רק אובייקטים של 137 |
| `supabase/functions/lead-intake/` | שכבת HTTP דקה (`handler.ts`) ו-`index.ts` (`--no-verify-jwt`, המפתח `pls_…` הוא האימות, `INTAKE_DISABLED=1` חוסם הכול) |
| `supabase/tests/lead-intake.test.ts` | 21 בדיקות לשכבת ה-HTTP (רצות ב-job `checks` הקיים) |
| `supabase/tests/sql/137_lead_intake*.test.sql` + `scripts/test-db-lead-intake.sh` | בדיקות מסד על Postgres 16 זמני: התנהגות, עסק PLTO עם ששת השלבים, 10 קריאות מקבילות, הרצה כפולה של המיגרציה, וביטול |
| `.github/workflows/checks.yml` | שלב חדש ב-job `db` |
| `.github/workflows/deploy-functions.yml` | שלב פריסה ל-`lead-intake` |

## לפני כל הרצה בחי (לא לבצע בלי אישור דוד)
1. בדיקה חוזרת מול המסד החי (הוא אינו העתק של קובצי המיגרציה): שמות אובייקטים, `_notify_owner_email`, `lead_tracker_updates.sender`.
2. הרצת הבדיקות על Postgres 17 (החי הוא 17.6; הבדיקות המקומיות על 16).
3. החלת 137, אחר כך `supabase/ops/137_intake_stage_roles_plto.sql`, אחר כך `create_lead_source` (המפתח מוצג פעם אחת, נכנס ל-Cloudflare כסוד ולא לקובץ).
4. מיזוג ל-`main` מפעיל את `deploy-functions.yml` (פריסת `lead-intake`, שאינה עושה דבר בלי מפתח מקור פעיל).

## מגבלות ידועות
- האפליקציה טוענת רק את 50 הפעילויות האחרונות של העסק, ולכן היסטוריה מלאה בכרטיס ליד דורשת שינוי נפרד באפליקציה.
- `_notify_owner_email` נמענה קבוע לבעל הפלטפורמה: `notify_owner` כבוי כברירת מחדל.
- שליחה ללקוח לא ממומשת (`channel_not_implemented`), והמעקב האוטומטי מושבת כברירת מחדל.
