// מחלץ את נתוני הדמו של האפליקציה (מדומים, מה-harness) כדי שהפרוטוטייפים יציגו את אותם נתונים כמו בצילומי הסבב הראשון.
import { writeFileSync } from 'node:fs';
import { startHarness } from '/home/user/PLTO/scripts/lib/harness.mjs';
const h = await startHarness({ touch: false, scale: 1, viewport: { width: 1280, height: 800 }, demo: false });
const { page } = h;
await page.waitForFunction(() => typeof App !== 'undefined' && typeof App.loginDemo === 'function', null, { timeout: 15000 });
await page.evaluate(() => { App.loginDemo(); State.isDemo = false; });
await page.waitForSelector('#app-shell:not(.hidden)', { timeout: 10000 });
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const clone = o => JSON.parse(JSON.stringify(o));
  const r = {};
  r.stateKeys = Object.keys(State);
  r.leadsCount = (State.leads || []).length;
  r.leadSample = clone((State.leads || []).slice(0, 3));
  r.stages = clone(State.stages || State.pipelineStages || null);
  try { r.today = clone(Today.compute ? Today.compute() : null); } catch (e) { r.todayErr = String(e); }
  r.user = clone({ agent: State.agent, tenant: State.tenant && { name: State.tenant.name, industry: State.tenant.industry, plan: State.tenant.plan } });
  r.tasks = clone((State.tasks || []).slice(0, 8));
  r.tasksCount = (State.tasks || []).length;
  return r;
});
writeFileSync('demo-data-raw.json', JSON.stringify(out, null, 1));
console.log(Object.keys(out), 'leads', out.leadsCount, 'tasks', out.tasksCount);
await h.close();
