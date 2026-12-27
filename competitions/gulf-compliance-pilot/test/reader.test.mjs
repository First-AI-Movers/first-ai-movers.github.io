import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { suggest, STATEMENTS } from '../src/reader.mjs'; import { createAgent } from '../src/agent.mjs'; import { readFacts } from '../src/facts.mjs';
const sources = JSON.parse(readFileSync(new URL('../data/sources.json', import.meta.url))); const now = () => '2026-12-27T10:00:00Z';
const fake = (rules) => async (text, st) => st.map((x) => (rules.some(([w, s]) => text.includes(w) && x === s) ? 0.9 : 0.1));
const FREE = STATEMENTS.setup.find((x) => x[0] === 'free zone')[1], MAIN = STATEMENTS.setup.find((x) => x[0] === 'mainland')[1];
test('a suggestion carries the sentence it came from', async () => { const r = await suggest('We bake. The harbour area suits us.', {}, fake([['harbour', FREE]])); assert.deepEqual(r.map((x) => [x.fact, x.value, x.quote]), [['setup', 'free zone', 'The harbour area suits us.']]); });
test('two different answers give no suggestion', async () => { assert.deepEqual(await suggest('Alpha. Beta.', {}, fake([['Alpha', FREE], ['Beta', MAIN]])), []); });
test('facts that are already known are not read again', async () => { let n = 0; await suggest('Text.', { setup: 1, tender: 1, mainlandCustomers: 1 }, async () => { n++; return []; }); assert.equal(n, 0); });
test('a suggestion is not a fact until the person answers', () => {
  const a = createAgent({ sources, now }); a.start('The harbour area suits us.'); const s = a.suggest([{ fact: 'setup', value: 'free zone', quote: 'The harbour area suits us.' }]);
  assert.equal(s.facts.setup, undefined); assert.equal(s.findings.length, 0); assert.equal(s.questions[0].hint.value, 'free zone');
  a.answer('setup', 'free zone'); assert.match(s.from.setup, /suggested by the AI reader/); a.answer('setup', 'mainland'); assert.equal(s.from.setup, 'your answer');
});
test('a quote that is not in the text is dropped', () => { const a = createAgent({ sources, now }); a.start('Hello.'); assert.deepEqual(a.suggest([{ fact: 'setup', value: 'mainland', quote: 'I never wrote this.' }]).suggested, {}); });
test('an unknown fact name from the reader is dropped', () => { const a = createAgent({ sources, now }); a.start('Hello.'); assert.deepEqual(a.suggest([{ fact: 'bankAccount', value: 'x', quote: 'Hello.' }]).suggested, {}); });
test('reading words: other people, imports, number words, forecasts', () => {
  assert.equal(readFacts('My cousin has a free zone company.').facts.setup, undefined); assert.equal(readFacts('We import olive oil from Spain.').facts.homeCountry, undefined);
  assert.equal(readFacts('We will take on twelve staff').facts.employees, 12); assert.equal(readFacts('Last year sales were AED 5 million.').facts.suppliesAed, undefined);
  assert.equal(readFacts('We expect to turn over about 2.4 million dirhams').facts.suppliesAed, 2400000); assert.equal(readFacts('Everything we produce will be exported').facts.activity, undefined);
});
