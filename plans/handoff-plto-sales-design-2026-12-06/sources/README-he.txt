מקורות ההדמיות של סבבי העיצוב 2 ו-3 (6.12.2026)

מיקום: plans/handoff-plto-sales-design-2026-12-06/sources/
זה חומר עבודה וארכיון בלבד. הוא לא חלק מהאפליקציה ואינו מוגש ממנה.

מה כאן
- design2/src/: מקורות ההדמיה (a.css, a.js, ap.css, ap.js של A+, b.css, b.js, kit.css, kit.js, art.js, common.js, base.css, main.js, icons.txt, proto.template.html, viewer-client.js, viewer3-client.js)
- design2/build-proto.mjs: בונה proto.html, ההדמיה העצמאית
- design2/build-viewer3.mjs ו-design2/v3-lib.mjs: בונים את viewer3.html ואת texts-for-review-r3.txt
- design2/build-viewer.mjs: בונה את הצופה של סבב 2. viewer.html (סבב 2) מצורף כבר בנוי, ו-build-viewer3 קורא אותו
- design2/data.json, demo-data-raw.json, texts-raw.json, fonts-measure.json, deliver-r3-patch.txt: נתוני דמו, טקסטים גולמיים, מדידות פונטים, ו-hash ה-patch שהצופה מציג
- design2/topics/img/: 13 תמונות webp של האפליקציה הקיימת (מקור "קיים" בארבעת הנושאים)
- design2/verify*.mjs, shoot*.mjs, measure-fonts.mjs, capture-current.mjs, extract*.mjs, make-boards*.mjs, clip3.mjs, list-leads.mjs, contrast.py: סקריפטי בדיקה, צילום, מדידה וחילוץ
- design2/pkg/package.deps.json ו-package-lock.deps.json: התלויות (@fontsource/assistant, heebo, ibm-plex-sans-hebrew, rubik, lucide-static)
- brand/official-assets/: נכסי המותג הרשמיים מהאתר (הלוגו נדרש לבניית ההדמיה)

למה חלק מהקבצים חסרים כאן (בכוונה)
- proto.html ו-viewer3.html (התוצרים הבנויים) נמצאים בתיקייה ../viewer/ בשמות plto-sales-round3-prototype.html ו-plto-sales-round3-viewer.html. הם זהים בייט לבייט לתוצר הבנייה, ואין טעם לשמור אותם פעמיים.
- package.json ו-package-lock.json שונו לשם package.deps.json ו-package-lock.deps.json, כי הקובץ .gitignore של הריפו מתעלם משני השמות המקוריים ולא היו נשמרים ב-git. לפני npm install יש להחזיר את השמות בתוך design2/pkg.
- node_modules (82MB): להתקין מחדש.
- צילומי מסך ולוחות (boards, boards3, b3src, final-shots, r3-shots, shots*, viewer*-shots*) ו-topics/current (28MB, צילומי PNG מקוריים של האפליקציה הקיימת): לא נשמרו, כדי לשמור על גודל סביר. צילומי הלוחות נוצרים מחדש מהצופה, ו-topics/current נוצר מחדש על ידי capture-current.mjs מול הריפו ו-Supabase מדומה.

איך בונים מחדש (בסביבה חדשה)
1. להעתיק את design2/ ואת brand/ אל תיקיית עבודה זמנית מחוץ לריפו, למשל WORK/design2 ו-WORK/brand.
2. בתוך WORK/design2/pkg: להחזיר את שמות הקבצים (package.deps.json אל package.json, package-lock.deps.json אל package-lock.json) ולהריץ npm install.
3. להחליף בקבצים build-proto.mjs, build-viewer.mjs, build-viewer3.mjs, v3-lib.mjs ובסקריפטי הבדיקה והצילום את הנתיב הקבוע /tmp/claude-0/s/001092284543/scratchpad/ (ובו design2 ו-brand) בנתיבי העבודה החדשים.
4. build-viewer3.mjs קורא מהריפו: git של /home/user/PLTO (numstat והאנקים) ואת scripts/test-ux2.mjs. לכן צריך קודם לשחזר את עץ העבודה של סוף סבב 3, מ-../patch/plto-sales-redesign.patch (באישור דוד).
5. להריץ node build-proto.mjs ואחר כך node build-viewer3.mjs, בתוך design2.
6. בדיקות ה-verify וה-shoot משתמשות ב-Playwright וב-Chromium.

מה נבדק
- בסוף הסשן ב-6.12.2026: הארכיון חולץ לתיקייה נפרדת, הנתיבים הוחלפו ו-node_modules קושר מההתקנה הקיימת. node build-proto.mjs ו-node build-viewer3.mjs הניבו proto.html ו-viewer3.html זהים בייט לבייט למה שנמסר, וגם texts-for-review-r3.txt זהה.
- לא נבדק: npm install מאפס בסביבה חדשה, בנייה מהעותק הזה בלי proto.html ו-viewer3.html (בנייה מחדש יוצרת אותם), והרצת סקריפטי verify ו-shoot.
