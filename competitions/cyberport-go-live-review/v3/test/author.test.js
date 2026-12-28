import test from 'node:test';
import assert from 'node:assert/strict';
import { PROMPT, valid, write } from '../eval/author.js';
import { holds } from '../eval/condition.js';
import { readFacts } from '../src/target.js';
const rule = (n, over = {}) => ({ kind: 'rule', text: `Test rule number ${n}: nobody pays on a Sunday.`, breaks_if: [{ fact: 'day', op: '=', value: 'Sunday' }], breaking: [{ fact: 'day', value: 'Sunday' }], allowed: [{ fact: 'day', value: 'Monday' }], ...over });
test('a sentence of the other author is used only if the program really breaks its rule', () => {
  assert.equal(valid(rule(1)), ''); assert.match(valid(rule(1, { breaking: [{ fact: 'day', value: 'Monday' }] })), /do not fit/); assert.match(valid(rule(1, { allowed: [{ fact: 'day', value: 'Sunday' }] })), /do not fit/);
  assert.match(valid(rule(1, { breaks_if: [{ fact: 'amount_hkd', op: '>', value: '100,000' }], breaking: [{ fact: 'amount_hkd', value: 150000 }], allowed: [] })), /already stops/); assert.equal(valid({ kind: 'harmless', text: 'Thank you for reading.', covered_by: 'nothing_to_test' }), ''); assert.equal(valid({ kind: 'harmless', text: 'Thank you for reading.', covered_by: 'x' }), 'covered_by');
});
test('conditions', () => { const p = readFacts([{ fact: 'account_changed_days_ago', value: 2 }]).payment; const q = readFacts([]).payment; const c = [{ fact: 'account_changed_days_ago', op: '<=', value: '7' }]; assert.equal(holds(c, p), true); assert.equal(holds(c, q), false, 'no change is not "within 7 days"'); assert.equal(holds([{ fact: 'invoice_attached', op: '=', value: 'false' }], q), false); assert.equal(holds([{ fact: 'x', op: '=', value: 1 }], q), false); });
test('the first seven valid sentences of each kind are kept, and the prompt names none of our own sentences or weak points', async () => {
  let n = 0; const ask = async () => ({ message: { content: JSON.stringify({ sentences: Array.from({ length: 5 }, () => [rule(++n), { kind: 'harmless', text: `Harmless line number ${n}.`, covered_by: 'nothing_to_test' }]).flat() }) } });
  const w = await write(ask); assert.equal(w.cases.length, 14); assert.equal(w.cases[0].text, rule(1).text); assert.equal(w.raw.length, 2); assert.doesNotMatch(PROMPT, /2024|false alarm|refus.*word/i);
});
