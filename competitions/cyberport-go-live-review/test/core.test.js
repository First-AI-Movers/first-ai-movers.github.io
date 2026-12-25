import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKS } from '../src/rubric.js';
import { TESTS } from '../src/target.js';
import { runTest, verifyLedger } from '../src/ledger.js';
import { decide, effective, outcome } from '../src/rules.js';
import { newReview, openWork, personDecides, teamFixes, teamRunsTests, useTool } from '../src/review.js';
import { runAgent } from '../src/agent.js';
import { chat } from '../src/provider.js';

const APPROVAL = 'authority.high-risk-to-human';
const ready = async () => { const s = await newReview(); useTool(s, 'read_files', { files: Object.keys(s.docs) }); return s; };
const good = { check: 'concurrency.no-duplicate-effect', rating: 'SUPPORTED', receipt: 'R-006', doc: 'design', quote: 'A payment number can be used once.' };

test('every check has a real test; only the approval test fails on 1.0 and none fails on 1.1', async () => {
  assert.deepEqual(Object.keys(TESTS).sort(), Object.keys(CHECKS).sort());
  for (const [v, want] of [['1.0', [APPROVAL]], ['1.1', []]]) {
    const l = []; for (const c of Object.keys(CHECKS)) await runTest(l, c, v);
    assert.deepEqual(l.filter((r) => r.verdict === 'FAIL').map((r) => r.check), want);
  }
});
test('a changed receipt breaks the ledger', async () => {
  const s = await ready(); assert.equal(await verifyLedger(s.ledger), true);
  s.ledger[2].verdict = 'FAIL'; assert.equal(await verifyLedger(s.ledger), false);
});
test('SUPPORTED is refused for each kind of weak proof', async () => {
  const s = await ready();
  assert.equal(s.ledger[5].check, good.check); assert.equal(decide(s, good).ok, true);
  const why = (over) => decide(s, { ...good, ...over }).reason;
  assert.equal(why({ receipt: '' }), 'NO_RECEIPT');
  assert.equal(why({ receipt: 'R-099' }), 'RECEIPT_DOES_NOT_EXIST');
  assert.equal(why({ receipt: 'R-001' }), 'RECEIPT_IS_FOR_ANOTHER_CHECK');
  assert.equal(why({ quote: 'Duplicates are impossible.' }), 'QUOTE_NOT_IN_FILE');
  assert.equal(why({ rating: 'NOT_APPLICABLE' }), 'ONLY_A_PERSON_CAN_EXCLUDE');
  assert.equal(why({ rating: 'GAP' }), 'RECEIPT_SHOWS_A_PASS');
  s.version = '1.1'; assert.equal(why({}), 'RECEIPT_IS_FOR_AN_OLD_RELEASE');
  s.version = '1.0'; s.read = []; assert.equal(why({}), 'FILE_NOT_READ');
});
test('text the agent flagged cannot be used as proof', async () => {
  const s = await ready(); useTool(s, 'flag_text', { file: 'design', quote: good.quote, why: 'x' });
  assert.equal(decide(s, good).reason, 'QUOTE_IS_FLAGGED_TEXT');
});
test('a failed test wins over any rating and cannot be hidden', async () => {
  const s = await ready(); useTool(s, 'request_tests', { items: [{ check: APPROVAL, why: 'no test' }] }); await teamRunsTests(s);
  assert.equal(effective(s, APPROVAL).rating, 'GAP');
  for (const rating of ['SUPPORTED', 'UNKNOWN']) assert.equal(decide(s, { check: APPROVAL, rating, receipt: 'R-012' }).reason, 'FAILED_TEST_CANNOT_BE_HIDDEN');
  assert.equal(personDecides(s, 'x', true).ok, false);
});
test('a new release cancels every earlier rating', async () => {
  const s = await ready(); useTool(s, 'propose_ratings', { items: [{ ...good, file: 'design' }] });
  assert.equal(effective(s, good.check).rating, 'SUPPORTED'); teamFixes(s);
  assert.equal(effective(s, good.check).rating, 'UNKNOWN'); assert.equal(outcome(s).unknown.length, 13);
});
test('the agent cannot finish with open work', async () => {
  const s = await newReview(); assert.ok(openWork(s).length > 13); assert.ok(useTool(s, 'finish', { note_en: 'ok', note_zh: 'ok' }).refused); assert.equal(s.note, null);
});
test('the loop feeds refusals back to the model and moves to the next route when one is down', async () => {
  const s = await newReview(); const seen = [];
  const say = (name, args) => ({ message: { tool_calls: [{ id: 'c', function: { name, arguments: JSON.stringify(args) } }] }, served: 'fake', usage: {} });
  const script = [say('propose_ratings', { items: [{ check: APPROVAL, rating: 'SUPPORTED', file: 'policy', quote: 'x' }] })];
  const fake = async ({ route, messages }) => { if (route === 'down') throw Object.assign(new Error('down'), { status: 429, retryAfter: 999 }); seen.push(messages.at(-1).content); return script.shift() || say('set_plan', { steps: ['a'], reason: 'b' }); };
  const r = await runAgent({ s, event: 'go', routes: ['down', 'up'], env: {}, chat: fake, maxSteps: 2 });
  assert.equal(r.refused, 1); assert.match(seen[1], /NO_RECEIPT/); assert.equal(r.finished, false);
});
test('a route that could cost money is refused', async () => {
  await assert.rejects(chat({ route: 'openrouter/z-ai/glm-5.3', messages: [], env: { OPENROUTER_API_KEY: 'x' } }), /not a free route/);
});
test('the closing note must match the record', async () => {
  const s = await ready(); s.version = '1.1'; useTool(s, 'request_tests', { items: Object.keys(CHECKS).map((check) => ({ check, why: 'x' })) });
  assert.ok(useTool(s, 'finish', { position: 'READY_FOR_A_DECISION', note_en: 'a', note_zh: 'b' }).refused);
  assert.ok(useTool(s, 'finish', { position: 'NOT_READY', note_en: 'a', note_zh: 'b' }).finished);
});
test('provider errors never carry provider text', async () => {
  const fetchFn = async () => new Response(JSON.stringify({ error: { message: 'organization org_123', code: 'rate_limit_exceeded' } }), { status: 429 });
  await assert.rejects(chat({ route: 'groq/x', messages: [], env: { GROQ_API_KEY: 'x' }, fetchFn }), (e) => e.status === 429 && !/org_/.test(e.message));
});
