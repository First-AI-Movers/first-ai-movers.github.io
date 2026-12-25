// Hidden reasoning is off or low: on the free models it used the whole answer limit and returned no tool call (measured 25 Dec 2026).
// Free hosted models only, through one OpenAI-compatible shape. Refuses any route that could be billed.
const ROUTES = {
  groq: { url: 'https://api.groq.com/openai/v1/chat/completions', key: 'GROQ_API_KEY', extra: { reasoning_effort: 'low' }, free: () => true },
  openrouter: { url: 'https://openrouter.ai/api/v1/chat/completions', key: 'OPENROUTER_API_KEY', extra: { reasoning: { enabled: false } }, free: (m) => m.endsWith(':free') },
};

export class ModelUnavailable extends Error {
  constructor(status, detail, retryAfter) { super(`model unavailable (${status}): ${detail}`); this.status = status; this.retryAfter = retryAfter; }
}

// route: "groq/openai/gpt-oss-120b" or "openrouter/z-ai/glm-5.3:free"
export async function chat({ route, messages, tools, env, maxTokens = 2000, temperature = 0.2, timeoutMs = 90000, fetchFn = fetch }) {
  const cut = route.indexOf('/');
  const [name, model] = [route.slice(0, cut), route.slice(cut + 1)];
  const r = ROUTES[name];
  if (!r) throw new Error(`no route "${name}"`);
  if (!r.free(model)) throw new Error(`refused: ${route} is not a free route`);
  if (!env[r.key]) throw new ModelUnavailable('NO_KEY', 'no model key configured');
  const body = { model, messages, temperature, max_tokens: maxTokens, ...r.extra };
  if (tools) { body.tools = tools; body.tool_choice = 'auto'; }
  let res; let json;
  try {
    res = await fetchFn(r.url, { method: 'POST', signal: AbortSignal.timeout(timeoutMs),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env[r.key]}`, 'user-agent': 'go-live-review-agent/1.0' },
      body: JSON.stringify(body) });
    json = await res.json();
  } catch (e) { throw new ModelUnavailable(e.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK', e.name); }
  const msg = json?.choices?.[0]?.message;
  if (!res.ok || !msg) {
    const code = String(json?.error?.code || '').slice(0, 40); // the provider's own text can name the account, so it is dropped
    const status = json?.error?.code === 'tool_use_failed' ? 'tool_use_failed' : Number(json?.error?.code) || (res.ok ? 'EMPTY' : res.status);
    throw new ModelUnavailable(status, code || 'no answer', Number(res.headers.get('retry-after')) || undefined);
  }
  return { message: msg, served: json.model || model, usage: json.usage || {}, finish: json.choices[0].finish_reason };
}
