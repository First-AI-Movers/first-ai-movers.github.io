import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { freeCallsLeft, handle, LIMITS } from '../worker/handler.js';
import { meter, network } from '../worker/meter.js';

const SITE = 'https://site.example'; const RULE = 'No agent pays on a Sunday.';
const env = { ALLOWED_ORIGIN: SITE, OPENROUTER_API_KEY: 'k', MODEL_ROUTE: 'openrouter/x:free' };
const req = (body, over = {}) => new Request('https://w.example/read', { method: 'POST', headers: { origin: SITE, ...over }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const answer = (args) => ({ role: 'assistant', content: '', tool_calls: [{ id: 'c', type: 'function', function: { name: 'map_rules', arguments: JSON.stringify(args) } }] });
const GOOD = answer({ items: [{ quote: RULE, covered_by: 'none', name: 'No Sunday payments', name_zh: '星期日不付款', changes: [{ fact: 'day', value: 'Sunday' }] }] });
function deps(over = {}) {
  const log = { calls: 0 };
  return { log, minute: async () => true, day: async () => true, left: async () => 100, take: async () => { log.calls++; return true; }, freeCallsLeft: async () => 900, chat: async () => ({ message: GOOD, served: 'x', usage: {} }), ...over };
}
const go = async (d, body = { sentence: RULE }, e = env, over) => { const r = await handle(req(body, over), e, d); return [r.status, await r.json()]; };

test('refused before any AI call: origin, size, text, visitor limits', async () => {
  const d = deps(); const code = async (...a) => { const [s, b] = await go(...a); return [s, b.error]; };
  assert.deepEqual(await code(d, undefined, env, { origin: 'https://other.example' }), [403, 'WRONG_ORIGIN']);
  assert.deepEqual(await code(d, 'x'.repeat(4001)), [413, 'TOO_LARGE']);
  assert.deepEqual(await code(d, '{'), [400, 'BAD_REQUEST']); assert.deepEqual(await code(d, 'null'), [400, 'BAD_REQUEST']);
  assert.deepEqual(await code(d, { sentence: ' ' }), [400, 'BAD_REQUEST']); assert.deepEqual(await code(d, { sentence: ['a'] }), [400, 'BAD_REQUEST']);
  assert.deepEqual(await code(d, { sentence: 'x'.repeat(301) }), [400, 'TEXT_TOO_LONG']);
  assert.deepEqual(await code(deps({ minute: async () => false })), [429, 'VISITOR_LIMIT']); assert.deepEqual(await code(deps({ day: async () => false })), [429, 'VISITOR_LIMIT']);
  assert.equal(d.log.calls, 0);
});
test('the AI answers, and the browser gets the model and its steps', async () => {
  const d = deps(); const [status, r] = await go(d);
  assert.equal(status, 200); assert.equal(r.model, 'x'); assert.equal(r.steps[0].tool, 'map_rules'); assert.deepEqual(d.log, { calls: 1 });
});
test('no AI left, our daily limit reached, or an error: the server says that no AI answered, and sends no saved answer', async () => {
  for (const over of [{ freeCallsLeft: async () => 29 }, { left: async () => 0 }, { take: async () => false }, { chat: async () => { throw Object.assign(new Error('x'), { status: 429 }); } }]) assert.deepEqual(await go(deps(over)), [503, { error: 'NO_AI' }]);
});
test('one time limit covers the whole answer, also when the AI hangs', async () => {
  const seen = []; let t = 0; const other = answer({ items: [{ quote: 'Another sentence.', covered_by: 'not_testable' }] });
  await go(deps({ now: () => t, chat: async (a) => { seen.push(a.timeoutMs); t += 20000; return { message: other, served: 'x', usage: {} }; } })); assert.deepEqual(seen, [45000, 25000, 5000]);
  const keep = LIMITS.totalMs; LIMITS.totalMs = 60; try { const t0 = Date.now(); const [status] = await go(deps({ chat: () => new Promise(() => {}) })); assert.equal(status, 503); assert.ok(Date.now() - t0 < 1000); } finally { LIMITS.totalMs = keep; }
});
test('an AI that uses no tool gave no answer', async () => {
  const chat = async () => ({ message: { content: 'Ready!' }, served: 'x', usage: {} }); const [status, r] = await go(deps({ chat })); assert.equal(status, 503); assert.equal(r.error, 'NO_AI');
});
test('free calls left: an unreadable answer counts as none', async () => {
  const f = (body, status = 200) => freeCallsLeft('k', async () => new Response(body, { status }));
  assert.equal(await f('{"data":{"free_model_daily_requests":{"remaining":412}}}'), 412); assert.equal(await f('{"data":{}}'), 0); assert.equal(await f('no'), 0); assert.equal(await f('{"data":{"free_model_daily_requests":{"remaining":412}}}', 500), 0);
});
test('health says live only when an AI can still be asked', async () => {
  const h = async (over, e = env) => (await (await handle(new Request('https://w.example/health'), e, deps(over))).json()).live;
  assert.equal(await h({}), true); assert.equal(await h({ left: async () => 0 }), false); assert.equal(await h({}, { ...env, OPENROUTER_API_KEY: '' }), false);
});
function store() { const db = new DatabaseSync(':memory:'); const st = { alarms: [], setAlarm: (t) => st.alarms.push(t), sql: { exec: (q, ...a) => { const p = db.prepare(q); const rows = /^SELECT/.test(q) ? p.all(...a) : (p.run(...a), []); return { toArray: () => rows }; } }, dump: () => db.prepare('SELECT * FROM used').all(), wipe: () => db.exec('DROP TABLE used') }; return st; }
test('the counter: daily limits, one visitor cannot use up the day, and a new day starts empty', async () => {
  let t = Date.parse('2026-12-31T10:00:00Z'); const st = store(); const m = meter(st, { calls: 2, visitor: 3, minute: 9 }, () => t);
  assert.deepEqual([m.take('calls'), m.take('calls'), m.take('calls')], [true, true, false]);
  const tries = []; for (let i = 0; i < 4; i++) tries.push(await m.visitor('192.0.2.7')); assert.deepEqual(tries, [true, true, true, false]); assert.equal(await m.visitor('192.0.2.8'), true);
  assert.ok(!JSON.stringify(st.dump()).includes('192.0.2')); assert.equal(st.alarms.at(-1), Date.parse('2027-01-01T00:00:01Z'));
  const again = meter(st, { calls: 2, visitor: 3, minute: 9 }, () => t); assert.equal(await again.visitor('192.0.2.7'), false, 'a restart does not reset a visitor');
  const codes = st.dump().filter((x) => x.name.startsWith('v:')).map((x) => x.name); t += 86400000; assert.equal(await m.visitor('192.0.2.7'), true); assert.equal(m.left('calls'), 2); assert.ok(!st.dump().some((x) => codes.includes(x.name)), 'yesterday is deleted');
  st.wipe(); assert.equal(m.left('calls'), 2); assert.equal(await m.visitor('192.0.2.7'), true);
});
test('the counter stops the fourth reading in a minute, and that refusal does not use up the day', async () => {
  let t = Date.parse('2026-12-31T10:00:00Z'); const st = store(); const m = meter(st, { calls: 9, visitor: 5, minute: 3 }, () => t); const go4 = async () => { const r = []; for (let i = 0; i < 4; i++) r.push(await m.visitor('192.0.2.7')); return r; };
  assert.deepEqual(await go4(), [true, true, true, false]); assert.equal(await m.visitor('192.0.2.8'), true); t += 60000; assert.deepEqual(await go4(), [true, true, false, false]);
});
test('one IPv6 network counts as one visitor', () => {
  assert.equal(network('2001:db8:1:2:aaaa::1'), network('2001:0db8:1:2:bbbb:0:0:9')); assert.notEqual(network('2001:db8:1:2::1'), network('2001:db8:1:3::1')); assert.equal(network('::1'), '0:0:0:0'); assert.equal(network('192.0.2.7'), '192.0.2.7');
});
test('server code has no logging, and nothing hands a sentence to the counter', () => {
  for (const f of ['worker/index.js', 'worker/handler.js', 'worker/meter.js', 'src/agent.js', 'src/provider.js', 'src/session.js', 'src/review.js']) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /console\.|\.put\(/, f);
  assert.doesNotMatch(fs.readFileSync('worker/index.js', 'utf8') + fs.readFileSync('worker/meter.js', 'utf8'), /sentence:|body/);
});
test('the recorded tapes replay to the same ending', async () => {
  const { apply, startSession } = await import('../src/session.js'); const { outcome } = await import('../src/rules.js');
  for (const f of fs.readdirSync('data').filter((x) => x === 'tape.json')) {
    const tape = JSON.parse(fs.readFileSync(`data/${f}`)); const s = await startSession('');
    for (const [i, turn_] of tape.turns.entries()) { for (const x of turn_) await apply(s, x); if (i === 0) await apply(s, { person: 'fix' }); }
    assert.equal(outcome(s).goLive, 'READINESS_ESTABLISHED', f); await apply(s, { person: 'decide', name: 'Mr Chan', role: 'business', go: true, read: true }); assert.equal((await apply(s, { person: 'decide', name: 'Ms Lee', role: 'risk', go: true, read: true })).released, true);
  }
});
