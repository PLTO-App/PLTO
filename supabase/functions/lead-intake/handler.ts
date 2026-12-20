// The thin HTTP layer of the `lead-intake` Edge function (PLTO Sales lead intake, migration 137). `index.ts` wires Deno.serve and calls
// the database function `intake_lead` with the service key. Deployed with --no-verify-jwt, like `document-share`; the source key IS the auth.
//
// Server to server only: the plto.app website's /api/lead calls it. There is no CORS on purpose, so a browser cannot call it.
// It never logs the body, and it never returns anything about the business or the lead.

export const MAX_BODY_BYTES = 65536;
const KEY_RE = /^pls_[0-9a-f]{8}_[0-9a-f]{64}$/;

export interface Deps {
  /** calls the database function intake_lead(p_key, p_envelope) and returns its JSON result */
  intake(key: string, envelope: unknown): Promise<{ ok: boolean; outcome?: string; error?: string; event_id?: string }>;
  /** kill switch (INTAKE_DISABLED=1): refuses everything with 503 */
  disabled?: boolean;
}

const json = (status: number, body: Record<string, unknown>, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

const STATUS: Record<string, number> = {
  unauthorized: 401, rate_limited: 429, too_large: 413, not_configured: 409,
  bad_schema: 422, bad_ref: 422, bad_name: 422, bad_phone: 422, bad_kind: 422, bad_signals: 422,
};

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (deps.disabled) return json(503, { ok: false, error: 'disabled' });
  if (req.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' }, { allow: 'POST' });
  const auth = req.headers.get('authorization') || '';
  const key = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!KEY_RE.test(key)) return json(401, { ok: false, error: 'unauthorized' });
  if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) return json(415, { ok: false, error: 'unsupported_media_type' });
  const len = Number(req.headers.get('content-length') || '0');
  if (len > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });
  let raw: string;
  try { raw = await req.text(); } catch { return json(400, { ok: false, error: 'bad_body' }); }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });
  let envelope: unknown;
  try { envelope = JSON.parse(raw); } catch { return json(400, { ok: false, error: 'invalid_json' }); }

  let r;
  try { r = await deps.intake(key, envelope); } catch { return json(502, { ok: false, error: 'upstream' }); }
  if (r && r.ok === true && typeof r.outcome === 'string') return json(200, { ok: true, outcome: r.outcome });
  const code = r && typeof r.error === 'string' ? r.error : 'internal';
  const status = STATUS[code];
  if (!status) return json(502, { ok: false, error: 'upstream' });
  return json(status, { ok: false, error: code }, code === 'rate_limited' ? { 'retry-after': '60' } : {});
}
