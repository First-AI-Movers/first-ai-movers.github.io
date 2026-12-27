// Live-AI server for one thing: a visitor's own policy sentence. It returns what the AI asked for; the visitor's browser runs
// the tests and the rules again. Nothing is logged. The sentence is never stored. If no AI answers, the server says so.
import { startPolicy, MAX_EXTRA } from '../src/session.js';
import { runPolicy } from '../src/agent.js';
import { chat } from '../src/provider.js';

export const LIMITS = { bodyBytes: 4000, totalMs: 45000, minFreeCalls: 30 };

// How many free calls the account has left today. The question itself uses none. Anything unreadable counts as none left.
export async function freeCallsLeft(key, fetchFn = fetch) {
  try { const r = await fetchFn('https://openrouter.ai/api/v1/key', { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(3000) }); const n = (await r.json())?.data?.free_model_daily_requests?.remaining; return r.ok && Number.isFinite(n) ? n : 0; } catch { return 0; }
}
const within = (promise, ms) => { let t; return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(new Error('time')), ms); })]).finally(() => clearTimeout(t)); };

async function read(sentence, route, call, now) {
  const stopAt = now() + LIMITS.totalMs; const s = await startPolicy(sentence); const steps = [];
  const timed = (a) => { const timeoutMs = stopAt - now(); if (timeoutMs <= 0) throw new Error('time'); return call({ ...a, timeoutMs }); };
  const r = await within(runPolicy({ s, routes: [route], env: {}, chat: timed, emit: (e) => { steps.push({ tool: e.tool, args: e.args || {} }); } }), LIMITS.totalMs);
  return steps.length ? { model: r.served, steps } : null; // no tool call: the AI gave no answer
}

// deps: { minute(ip), day(ip), take(name) -> bool, left(name) -> number, chat, freeCallsLeft, now }
export async function handle(request, env, deps) {
  const origin = env.ALLOWED_ORIGIN; const now = deps.now || Date.now;
  const headers = { 'access-control-allow-origin': origin, vary: 'origin', 'cache-control': 'no-store' };
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...headers, 'content-type': 'application/json' } });
  const path = new URL(request.url).pathname; const hasModel = Boolean(env.OPENROUTER_API_KEY && env.MODEL_ROUTE);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'POST, GET', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
  if (path === '/health') return json({ live: hasModel && await deps.left('calls') > 0 });
  if (path !== '/read' || request.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);
  if (request.headers.get('origin') !== origin) return json({ error: 'WRONG_ORIGIN' }, 403);
  const text = await request.text(); if (text.length > LIMITS.bodyBytes) return json({ error: 'TOO_LARGE' }, 413);
  let sentence; try { ({ sentence } = JSON.parse(text)); } catch { return json({ error: 'BAD_REQUEST' }, 400); }
  if (typeof sentence !== 'string' || !sentence.trim()) return json({ error: 'BAD_REQUEST' }, 400);
  if (sentence.length > MAX_EXTRA) return json({ error: 'TEXT_TOO_LONG' }, 400);
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (!await deps.minute(ip) || !await deps.day(ip)) return json({ error: 'VISITOR_LIMIT' }, 429);

  let answer = null;
  if (hasModel && await deps.left('calls') > 0 && await (deps.freeCallsLeft || freeCallsLeft)(env.OPENROUTER_API_KEY) >= LIMITS.minFreeCalls) {
    const call = async (a) => { if (!await deps.take('calls')) throw new Error('our daily limit'); return (deps.chat || chat)({ ...a, env }); };
    answer = await read(sentence, env.MODEL_ROUTE, call, now).catch(() => null);
  }
  return answer ? json(answer) : json({ error: 'NO_AI' }, 503);
}
