// Claude çağrısı. Site okuma Anthropic tarafında yapılır; bizim sunucumuz ziyaretçinin linkine hiç bağlanmaz.
export const MODEL = 'claude-sonnet-5-6';

const TOOLS = [
  { type: 'web_fetch_20250910', name: 'web_fetch', max_uses: 3, max_content_tokens: 8000 },
  { type: 'web_search_20250305', name: 'web_search', max_uses: 1 },
];

export class ClaudeError extends Error {
  constructor(message, usage) {
    super(message);
    this.usage = usage;
  }
}

export async function askClaude({ system, prompt, schema }) {
  const messages = [{ role: 'user', content: prompt }];
  const usage = { model: MODEL, input_tokens: 0, output_tokens: 0, web_search_requests: 0, web_fetch_requests: 0 };
  const signal = AbortSignal.timeout(160_000);

  for (let turn = 0; turn < 3; turn++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2026-10-21',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 10_000,
        system,
        tools: TOOLS,
        output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
        messages,
      }),
      signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ClaudeError(`HTTP ${res.status} ${data?.error?.type || ''} ${data?.error?.message || ''}`.slice(0, 300), usage);

    const u = data.usage || {};
    usage.input_tokens += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    usage.output_tokens += u.output_tokens || 0;
    usage.web_search_requests += u.server_tool_use?.web_search_requests || 0;
    usage.web_fetch_requests += u.server_tool_use?.web_fetch_requests || 0;

    if (data.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: data.content });
      continue;
    }
    if (data.stop_reason !== 'end_turn') throw new ClaudeError(`stop_reason ${data.stop_reason}`, usage);

    const text = (data.content || []).filter((b) => b.type === 'text').pop()?.text || '';
    try {
      return { output: JSON.parse(text), usage };
    } catch {
      throw new ClaudeError('JSON okunamadı', usage);
    }
  }
  throw new ClaudeError('pause_turn sınırı', usage);
}
