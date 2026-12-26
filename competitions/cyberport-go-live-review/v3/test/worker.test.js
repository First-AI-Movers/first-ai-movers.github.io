import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { handle } from '../worker/handler.js';

const env = { ALLOWED_ORIGIN: 'https://site.example', OPENROUTER_API_KEY: 'k', MODEL_ROUTES: 'openrouter/x:free' };
const req = (body, over = {}) => new Request('https://w.example/turn', { method: 'POST', headers: { origin: 'https://site.example', ...over }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const turn = { event: 'start', extra: '', steps: [] };
const say = (name, args) => ({ message: { tool_calls: [{ id: 'c', function: { name, arguments: JSON.stringify(args) } }] }, served: 'x', usage: {} });
const deps = (over = {}) => ({ visitor: async () => true, takeCall: async () => true, callsLeft: async () => 100, chat: async () => say('read_files', { files: ['ticket'] }), ...over });
const lines = async (r) => (await r.text()).trim().split('\n').map((x) => JSON.parse(x));

test('limits: visitor, daily cap, origin, size, text length, unknown steps, missing key', async () => {
  const code = async (r, d = deps(), e = env) => { const x = await handle(r, e, d); return [x.status, (await lines(x))[0].error]; };
  assert.deepEqual(await code(req(turn), deps({ visitor: async () => false })), [429, 'VISITOR_LIMIT']);
  assert.deepEqual(await code(req(turn), deps({ takeCall: async () => false })), [200, 'MODEL_UNAVAILABLE']);
  assert.deepEqual(await code(req(turn, { origin: 'https://other.example' })), [403, 'WRONG_ORIGIN']);
  assert.deepEqual(await code(req('x'.repeat(80001))), [413, 'TOO_LARGE']);
  assert.deepEqual(await code(req({ ...turn, extra: 'x'.repeat(301) })), [400, 'TEXT_TOO_LONG']);
  assert.deepEqual(await code(req({ ...turn, steps: [{ tool: 'pay' }] })), [400, 'BAD_STEPS']);
  assert.deepEqual(await code(req({ ...turn, event: 'toString' })), [400, 'BAD_REQUEST']);
  assert.deepEqual(await code(req(turn), deps(), { ...env, OPENROUTER_API_KEY: '' }), [503, 'NO_MODEL']);
});
test('a turn streams tool calls and stops after a fixed number of model calls', async () => {
  let calls = 0; const out = await lines(await handle(req(turn), env, deps({ takeCall: async () => { calls++; return true; } })));
  assert.equal(calls, 12); assert.equal(out[0].tool, 'read_files'); assert.equal(out.at(-1).error, 'NOT_FINISHED');
});
test('a changed policy goes to the short reader, which stops after three answers', async () => {
  let calls = 0; const map = { items: [{ quote: 'Nobody pays on Sunday.', covered_by: 'none', name: 'No Sunday', changes: [{ fact: 'day', value: 'Sunday' }] }] };
  const out = await lines(await handle(req({ event: 'policy', extra: 'Nobody pays on Sunday.', steps: [] }), env, deps({ chat: async () => { calls++; return say('map_rules', map); } })));
  assert.equal(calls, 3); assert.equal(out[0].tool, 'map_rules'); assert.equal(out.at(-1).error, 'NOT_FINISHED');
  assert.equal((await handle(req({ event: 'policy', extra: '', steps: [{ person: 'fix' }] }), env, deps())).status, 400);
});
test('the page falls back when few calls are left', async () => {
  const h = async (n) => (await lines(await handle(new Request('https://w.example/health'), env, deps({ callsLeft: async () => n }))))[0].live;
  assert.equal(await h(100), true); assert.equal(await h(5), false);
});
test('server code has no logging and stores nothing but the counter', () => {
  for (const f of ['worker/index.js', 'worker/handler.js', 'src/agent.js', 'src/provider.js', 'src/session.js', 'src/review.js']) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /console\.|\.put\(/, f);
});
test('the recorded tapes replay to the same ending', async () => {
  const { apply, startSession } = await import('../src/session.js'); const { outcome } = await import('../src/rules.js');
  for (const f of fs.readdirSync('data').filter((x) => x === 'tape.json')) {
    const tape = JSON.parse(fs.readFileSync(`data/${f}`)); const s = await startSession('');
    for (const [i, turn_] of tape.turns.entries()) { for (const x of turn_) await apply(s, x); if (i === 0) await apply(s, { person: 'fix' }); }
    assert.equal(outcome(s).goLive, 'READINESS_ESTABLISHED', f); assert.equal((await apply(s, { person: 'decide', go: true, read: true })).ok, true);
  }
});
