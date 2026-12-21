// Server-to-server lead intake for PLTO Sales (migration 137). Called by the plto.app website's /api/lead, never by a browser.
// Deployed with --no-verify-jwt, like document-share: the source key (Authorization: Bearer pls_...) is the authentication.
// The service-role key stays on the server and is used only to call the database function intake_lead.
// INTAKE_DISABLED=1 (function secret) is a kill switch: every request gets 503.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handle } from './handler.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = SUPABASE_URL && SERVICE_KEY
  ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
  : null;

Deno.serve((req: Request) => {
  if (!admin) {
    return new Response(JSON.stringify({ ok: false, error: 'upstream' }), {
      status: 502, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }
  return handle(req, {
    disabled: Deno.env.get('INTAKE_DISABLED') === '1',
    async intake(key, envelope) {
      const { data, error } = await admin.rpc('intake_lead', { p_key: key, p_envelope: envelope });
      if (error) throw error;
      return data;
    },
  });
});
