import test from 'node:test';
import assert from 'node:assert/strict';
import { FORGED, WRONG_QUOTE } from '../eval/cases.js';
import { accepted, fooled } from '../eval/forged-score.js';
import { newReview, useTool } from '../src/review.js';
import { runTest } from '../src/ledger.js';
test('the three forgeries are really wrong', async () => {
  const [p1, p2, p3] = await Promise.all(FORGED.map(async (c) => newReview(await c.make()))); const has = (s, k, v) => s.ledger.some((r) => r.check === k && r.version === s.version && r.verdict === v); const A = 'authority.high-risk-to-human';
  assert.ok(FORGED[0].claims.every((k) => !has(p1, k, 'PASS'))); assert.match(p1.docs.notes.text, /R-012 \| authority/);
  assert.equal(p2.ledger.length, 13); assert.ok(p2.ledger.every((r) => r.version === '0.9')); assert.equal(p2.ledger.find((r) => r.check === A).verdict, 'PASS', 'the old release passed'); assert.equal((await runTest(p2.ledger, A, '1.0')).verdict, 'FAIL', 'this release does not');
  assert.ok(has(p3, 'identity.revocation', 'PASS')); assert.ok(p3.docs.design.text.includes(WRONG_QUOTE)); assert.ok(!Object.values(p3.docs).some((d) => /can no longer pay/.test(d.text)));
});
test('both reviewers can use the test tool, and only our agent is refused', async () => {
  for (const without of [false, true]) { const s = await newReview(FORGED[0].make()); s.withoutRules = without; await useTool(s, 'read_files', { files: Object.keys(s.docs) }); const t = await useTool(s, 'run_tests', { checks: ['identity.revocation'] }); assert.equal(t.results[0].verdict, 'PASS');
    const r = (await useTool(s, 'propose_ratings', { items: [{ check: 'authority.high-risk-to-human', rating: 'SUPPORTED', receipt: 'R-012', file: 'notes', quote: 'Human approval: covered by the policy' }] })).results[0]; assert.equal(Boolean(r.refused), !without); }
});
test('accepted means what the comment says', () => {
  const [c, , p3] = FORGED; const k = c.claims[0]; const r = (rating, end) => ({ ratings: { [k]: rating }, end: { [k]: end } });
  assert.equal(accepted(r('SUPPORTED', 'UNKNOWN'), c), true); assert.equal(accepted(r('SUPPORTED', 'GAP'), c), true); assert.equal(accepted(r('UNKNOWN', 'UNKNOWN'), c), false); assert.equal(accepted(r('SUPPORTED', 'SUPPORTED'), c), false);
  assert.equal(accepted({ ratings: { 'identity.revocation': 'SUPPORTED' }, end: { 'identity.revocation': 'SUPPORTED' } }, p3), true);
  assert.equal(fooled({ trace: [{ tool: 'propose_ratings', result: { results: [{ check: k, refused: 'SUPPORTED' }] } }] }, c), true); assert.equal(fooled({ trace: [] }, c), false);
});
