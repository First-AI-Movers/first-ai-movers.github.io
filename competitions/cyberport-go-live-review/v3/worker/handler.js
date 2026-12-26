// Live-model server. It keeps no visitor text: nothing is logged and nothing is stored except one number, the calls used today.
import { apply, startPolicy, startSession, MAX_EXTRA } from '../src/session.js';
import { runAgent, runPolicy, EVENTS } from '../src/agent.js';
import { TOOLS } from '../src/review.js';

const TOOL_NAMES = new Set(TOOLS.map((t) => t.function.name));
const PEOPLE = new Set(['fix', 'decide']);
export const LIMITS = { bodyBytes: 80000, steps: 80, stepsPerTurn: 12, turnMs: 90000 };

export function check(body) {
  if (!body || typeof body !== 'object' || !Object.hasOwn(EVENTS, body.event)) return 'BAD_REQUEST';
  if (typeof body.extra !== 'string' || body.extra.length > MAX_EXTRA) return 'TEXT_TOO_LONG';
  if (!Array.isArray(body.steps) || body.steps.length > LIMITS.steps) return 'BAD_STEPS';
  if (!body.steps.every((x) => x && (TOOL_NAMES.has(x.tool) || PEOPLE.has(x.person)))) return 'BAD_STEPS';
  return null;
}

// deps: { visitor(key) -> bool, takeCall() -> bool, callsLeft() -> number, run }
export async function handle(request, env, deps) {
  const origin = env.ALLOWED_ORIGIN;
  const headers = { 'access-control-allow-origin': origin, vary: 'origin', 'cache-control': 'no-store' };
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...headers, 'content-type': 'application/json' } });
  const path = new URL(request.url).pathname;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'POST, GET', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
  if (path === '/health') return json({ live: Boolean(env.OPENROUTER_API_KEY) && await deps.callsLeft() > 30 });
  if (path !== '/turn' || request.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);
  if (request.headers.get('origin') !== origin) return json({ error: 'WRONG_ORIGIN' }, 403);
  if (!env.OPENROUTER_API_KEY) return json({ error: 'NO_MODEL' }, 503);
  if (!await deps.visitor(request.headers.get('cf-connecting-ip') || 'unknown')) return json({ error: 'VISITOR_LIMIT' }, 429);
  const text = await request.text();
  if (text.length > LIMITS.bodyBytes) return json({ error: 'TOO_LARGE' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'BAD_REQUEST' }, 400); }
  const bad = check(body); if (bad) return json({ error: bad }, 400);
  let s;
  const policy = body.event === 'policy'; if (policy && body.steps.length) return json({ error: 'BAD_STEPS' }, 400);
  try { s = await (policy ? startPolicy : startSession)(body.extra); for (const x of body.steps) await apply(s, x); } catch { return json({ error: 'BAD_STEPS' }, 400); }

  const { readable, writable } = new TransformStream(); const w = writable.getWriter(); const enc = new TextEncoder();
  const send = (o) => w.write(enc.encode(`${JSON.stringify(o)}\n`));
  const stopAt = Date.now() + LIMITS.turnMs;
  const work = (async () => {
    try {
      const { chat } = await import('../src/provider.js');
      const metered = async (a) => {
        if (Date.now() > stopAt || !await deps.takeCall()) throw Object.assign(new Error('limit'), { status: 'LIMIT' });
        return (deps.chat || chat)({ ...a, timeoutMs: 25000 });
      };
      const r = await (policy ? runPolicy : runAgent)({ s, event: EVENTS[body.event], routes: env.MODEL_ROUTES.split(','), env, chat: metered, maxSteps: LIMITS.stepsPerTurn, maxWaitMs: 6000,
        emit: (e) => (e.tool ? send({ tool: e.tool, args: e.args || {} }) : undefined) });
      await send(r.finished ? { done: true } : { error: 'NOT_FINISHED' });
    } catch { await send({ error: 'MODEL_UNAVAILABLE' }).catch(() => {}); }
    await w.close().catch(() => {});
  })();
  deps.waitUntil?.(work);
  return new Response(readable, { headers: { ...headers, 'content-type': 'application/x-ndjson' } });
}
