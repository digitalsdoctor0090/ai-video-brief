// Testler gerçek servislere gitmez: Claude ve Supabase yerine sahte yanıt verilir.
process.env.ANTHROPIC_API_KEY = 'sahte-anahtar';
process.env.SUPABASE_URL = 'https://sahte.supabase.co';
process.env.SUPABASE_ANON_KEY = 'eyJsahte';
process.env.TOOL_DB_TOKEN = 'sahte-belirtec';

export function fakeServices({ output, start = { id: '11111111-1111-4111-8111-111111111111' }, startStatus = 200, finishStatus = 200, claude } = {}) {
  const calls = { claude: [], start: [], finish: [] };
  const reply = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (url.endsWith('/rpc/arac_baslat')) { calls.start.push(body); return reply(startStatus, startStatus === 200 ? start : { message: 'yok' }); }
    if (url.endsWith('/rpc/arac_bitir')) { calls.finish.push(body); return reply(finishStatus, true); }
    if (url === 'https://api.anthropic.com/v1/messages') {
      calls.claude.push(body);
      if (claude) return reply(...claude(calls.claude.length));
      return reply(200, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Siteyi açıyorum.' }, { type: 'text', text: JSON.stringify(output) }], usage: { input_tokens: 100, output_tokens: 50, server_tool_use: { web_fetch_requests: 2, web_search_requests: 1 } } });
    }
    throw new Error(`beklenmeyen adres: ${url}`);
  };
  return calls;
}

export async function call(handler, body, { method = 'POST', headers = {} } = {}) {
  const out = { status: 200, headers: {}, body: null };
  const res = {
    setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; },
    status: (s) => { out.status = s; return res; },
    json: (b) => { out.body = b; return res; },
  };
  await handler({ method, body, headers: { host: 'arac.seekerz.app', origin: 'https://arac.seekerz.app', 'content-type': 'application/json', 'x-real-ip': '203.0.113.7', ...headers } }, res);
  return out;
}

export const FORM = { name: 'Ayşe', email: 'Ayse@Marka.com', website: 'marka.com/urun?utm_source=x&id=4#ust', consent: false };
