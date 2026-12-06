// מחלץ נתוני דמו (מדומים) מהאפליקציה עם הפורמטרים והחישובים האמיתיים שלה, ל"יום עמוס" שמראה את כל קבוצות מסך היום.
// שינוי תאריכי המעקב נעשה רק בעותק הזיכרון של סשן הדפדפן המדומה, בשביל להציג את כל הקבוצות, ולא נשמר בשום מקום.
import { writeFileSync } from 'node:fs';
import { startHarness } from '/home/user/PLTO/scripts/lib/harness.mjs';
const h = await startHarness({ touch: false, scale: 1, viewport: { width: 1280, height: 800 }, demo: false });
const { page } = h;
await page.waitForFunction(() => typeof App !== 'undefined' && typeof App.loginDemo === 'function', null, { timeout: 15000 });
await page.evaluate(() => { App.loginDemo(); State.isDemo = false; });
await page.waitForSelector('#app-shell:not(.hidden)', { timeout: 10000 });
await page.waitForTimeout(600);
const out = await page.evaluate(() => {
  const L = id => State.leads.find(l => l.id === id);
  // תרחיש יום עמוס
  L('l8').next_followup = '2026-12-04';
  L('l6').next_followup = '2026-12-06';
  L('l10').next_followup = null; L('l10').last_contact = null;
  L('l11').next_followup = null; L('l11').last_contact = null;
  L('l2').next_followup = null;
  L('l3').next_followup = null; L('l3').last_contact = '2026-11-29';
  L('l14').next_followup = '2026-12-06';
  L('l13').next_followup = '2026-12-04';
  ['t6', 't9', 't11'].forEach(id => { const t = State.tasks.find(x => x.id === id); if (t) t.done = true; });
  const open = State.leads.filter(l => !isWonStage(l.stage));
  const withVal = open.filter(l => Number(l.budget_max) > 0);
  const sum = withVal.reduce((s, l) => s + Number(l.budget_max), 0);
  const cmp = Today.compute();
  const leadCard = l => {
    const cf = contactFact(l);
    const tasks = (State.tasks || []).filter(t => !t.done && t.lead_id === l.id).sort((a, b) => (a.due < b.due ? -1 : 1));
    const t = tasks[0];
    return {
      id: l.id, name: l.name, initials: calcInitials(l.name), stage: l.stage, score: l.score, scoreClass: scoreClass(l.score),
      budget: formatBudgetRange(l.budget_min, l.budget_max), valueMax: l.budget_max || 0, value: l.budget_max ? formatMoney(l.budget_max) : '',
      area: l.desired_area || '', source: l.source, phone: !!waNumber(l.phone), stale: !!isLeadStale(l),
      contact: cf.text, cold: !!cf.cold,
      task: t ? { type: t.type, title: t.title, due: formatRelDate(t.due), d: diffDays(t.due), priority: t.priority } : null,
      won: !!isWonStage(l.stage), notes: (l.notes || '').slice(0, 140),
    };
  };
  const groups = [['overdue', 'באיחור'], ['today', 'להיום'], ['fresh', 'חדשים בלי מענה'], ['attention', 'דורשים תשומת לב'], ['clients', 'שמירת קשר עם לקוחות']];
  const g = cmp.g;
  return {
    meta: { agent: (State.agent?.name || '').split(' ')[0], agentFull: State.agent?.name, initials: State.agent?.initials, role: State.agent?.role, tenant: State.tenant?.name, plan: State.tenant?.plan, dateText: hebrewDate(), iso: today() },
    stages: State.stages.map(s => ({ id: s.id, name: s.name, color: s.color, won: !!s.is_won, terminal: !!s.is_terminal })),
    leads: State.leads.map(leadCard),
    today: {
      groups: groups.map(([key, title]) => ({ key, title, rows: g[key].map(r => ({ leadId: r.lead.id, why: r.why, due: r.due || null })) })),
      oldOverdue: g.oldOverdue.length, imported: cmp.imported,
      need: g.overdue.length + g.today.length + g.fresh.length + g.attention.length + g.clients.length + g.oldOverdue.length,
      open: open.length, value: sum ? formatMoney(sum) : '', valueRaw: sum, withVal: withVal.length,
    },
    tasks: State.tasks.map(t => ({ id: t.id, type: t.type, title: t.title, leadId: t.lead_id, due: formatRelDate(t.due), d: diffDays(t.due), done: !!t.done, priority: t.priority })),
    kpis: { newToday: State.leads.filter(l => l.created_at === today()).length, active: open.length, closed: State.leads.filter(l => isWonStage(l.stage)).length, pipelineVal: formatMoney(sum) },
    activities: State.activities.slice(0, 6).map(a => ({ type: a.type, lead: (L(a.lead_id) || {}).name, text: (a.content || '').replace(/^🎉\s*/, '').slice(0, 110), when: formatRelDate(a.created_at) })),
    industry: (State.tenant && State.tenant.industry) || 'interior',
  };
});
writeFileSync('data.json', JSON.stringify(out, null, 1));
const c = out.today.groups.map(x => x.key + ':' + x.rows.length).join(' ');
console.log('groups', c, '| need', out.today.need, '| open', out.today.open, '| value', out.today.value, '| date', out.meta.dateText);
for (const gr of out.today.groups) for (const r of gr.rows) console.log(' ', gr.key, '|', out.leads.find(l => l.id === r.leadId).name, '|', r.why);
console.log('stages', out.stages.map(s => s.name).join(' / '));
await h.close();
