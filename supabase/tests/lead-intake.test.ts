// Tests the HTTP layer of the lead-intake function (supabase/functions/lead-intake/handler.ts) in plain Node.
// A fake `intake` stands in for the database function intake_lead (migration 137), which has its own SQL tests
// (scripts/test-db-lead-intake.sh). Run: node --experimental-strip-types --test supabase/tests/lead-intake.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, MAX_BODY_BYTES } from '../functions/lead-intake/handler.ts';

const failures: string[] = [];
let checks = 0;
const ok = (c: unknown, m: string, e?: unknown) => { checks++; if (!c) failures.push(m + (e === undefined ? '' : ' ' + JSON.stringify(e))); };
const KEY = 'pls_0123abcd_' + 'a'.repeat(64);
const calls: { key: string; env: any }[] = [];
const deps = (result: any): any => ({ intake: async (key: string, env: any) => { calls.push({ key, env }); if (result instanceof Error) throw result; return result; } });
const req = (over: any = {}) => new Request('https://x.test/lead-intake', {
  method: 'POST', headers: { authorization: 'Bearer ' + KEY, 'content-type': 'application/json', ...(over.headers || {}) }, body: over.body ?? '{"schema":"plto.lead.v1"}', ...(over.init || {}) });
const run = async (r: Request, d: any) => { const res = await handle(r, d); return { status: res.status, body: await res.json(), headers: res.headers }; };

{ const r = await run(req(), deps({ ok: true, outcome: 'created', event_id: 'secret-event-id' }));
  ok(r.status === 200 && r.body.ok === true && r.body.outcome === 'created', 'created -> 200');
  ok(Object.keys(r.body).sort().join() === 'ok,outcome', 'the response carries only ok and outcome (no event id, no lead, no business)', r.body);
  ok(calls[0].key === KEY && calls[0].env.schema === 'plto.lead.v1', 'the key and the envelope are passed to the database function'); }
{ const r = await run(req(), deps({ ok: true, outcome: 'duplicate' })); ok(r.status === 200 && r.body.outcome === 'duplicate', 'duplicate -> 200 (safe to send again)'); }
{ const n = calls.length;
  const r1 = await run(req({ headers: { authorization: '' } }), deps({ ok: true, outcome: 'created' }));
  const r2 = await run(req({ headers: { authorization: 'Bearer nope' } }), deps({ ok: true, outcome: 'created' }));
  const r3 = await run(req({ headers: { authorization: 'Basic ' + KEY } }), deps({ ok: true, outcome: 'created' }));
  ok(r1.status === 401 && r2.status === 401 && r3.status === 401 && calls.length === n, 'a malformed key never reaches the database'); }
{ const r = await run(req({ init: { method: 'GET', body: undefined } }), deps({ ok: true })); ok(r.status === 405 && r.headers.get('allow') === 'POST', 'GET -> 405'); }
{ const r = await run(req({ headers: { 'content-type': 'text/plain' } }), deps({ ok: true })); ok(r.status === 415, 'wrong content type -> 415'); }
{ const r = await run(req({ body: '{bad' }), deps({ ok: true })); ok(r.status === 400 && r.body.error === 'invalid_json', 'invalid JSON -> 400'); }
{ const r = await run(req({ body: JSON.stringify({ a: 'א'.repeat(MAX_BODY_BYTES) }) }), deps({ ok: true })); ok(r.status === 413, 'oversized body -> 413'); }
for (const [code, status] of [['unauthorized', 401], ['rate_limited', 429], ['bad_phone', 422], ['bad_signals', 422], ['not_configured', 409], ['too_large', 413]]) {
  const r = await run(req(), deps({ ok: false, error: code })); ok(r.status === status && r.body.error === code, `database error ${code} -> ${status}`, r);
  if (code === 'rate_limited') ok(r.headers.get('retry-after') === '60', 'rate limit tells the caller to wait'); }
{ const r = await run(req(), deps({ ok: false, error: 'internal' })); ok(r.status === 502 && r.body.error === 'upstream', 'internal error -> 502, details hidden'); }
{ const r = await run(req(), deps({ ok: false, error: 'some_new_unlisted_code' })); ok(r.status === 502 && r.body.error === 'upstream', 'an unlisted code is never echoed'); }
{ const r = await run(req(), deps(new Error('connection to db-host-123 failed'))); ok(r.status === 502 && !JSON.stringify(r.body).includes('db-host'), 'a thrown error is hidden'); }
{ const r = await run(req(), { ...deps({ ok: true, outcome: 'created' }), disabled: true }); ok(r.status === 503, 'kill switch -> 503 and nothing is called'); }
{ const res = await handle(req(), deps({ ok: true, outcome: 'created' })); ok(!res.headers.has('access-control-allow-origin') && res.headers.get('cache-control') === 'no-store', 'no CORS (server to server only), no caching'); }

test('lead-intake handler', () => { assert.deepEqual(failures, []); assert.ok(checks >= 21, 'ran ' + checks + ' checks'); });
