import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createAgent, verify } from '../src/agent.mjs'; import { CHECKS } from '../src/checks.mjs'; import { readFacts } from '../src/facts.mjs';
const sources = JSON.parse(readFileSync(new URL('../data/sources.json', import.meta.url)));
const now = () => '2026-12-27T10:00:00Z'; const make = (o = {}) => createAgent({ sources, now, ...o });
const GOAL = 'We are a software company from the Netherlands. We want a mainland company in Dubai, selling accounting software. We expect sales of AED 900,000 and a profit of AED 500,000. We want to bid for tenders and hire 3 people.';
const by = (s, id) => s.findings.find((f) => f.check === id);
test('full task: understand, ask, act, stop for a person, release', () => {
  const a = make(); let s = a.start(GOAL);
  assert.equal(s.state, 'ASKING'); assert.deepEqual(s.questions.map((q) => q.fact), ['tradeName']);
  s = a.answer('tradeName', 'Polder Ledger'); assert.equal(s.state, 'AWAITING_APPROVAL');
  assert.equal(by(s, 'vat').status, 'ACTION'); assert.match(by(s, 'corporate-tax').text, /AED 11,250/); assert.match(by(s, 'hiring').text, /AED 9,000/); assert.match(by(s, 'trade-name').text, /does not end/);
  assert.throws(() => a.dossier(), /not approved/); assert.throws(() => a.approve(' '), /name/);
  a.approve('Test Person'); const d = a.dossier(); assert.ok(d.findings.every((f) => f.cites.length)); assert.ok(d.sources.every((x) => x.quote && x.url.startsWith('https://u.ae/')));
});
test('the plan changes with the facts', () => {
  const m = make().start('mainland company'), z = make().start('a free zone company'); assert.ok(m.plan.includes('ownership') && !z.plan.includes('ownership')); assert.ok(z.plan.includes('fz-entity'));
});
test('it asks for the set-up place first and stops if nobody knows', () => { const a = make(); assert.deepEqual(a.start('Hello').questions.map((q) => q.fact), ['setup']); assert.equal(a.answer('setup', null).state, 'STOPPED'); });
test('VAT limits, on and around each edge', () => {
  const v = (setup, n) => CHECKS.find((c) => c.id === 'vat').run({ setup, suppliesAed: n }).status;
  assert.deepEqual([187500, 187501, 375000, 375001].map((n) => v('mainland', n)), ['OK', 'OPTION', 'OPTION', 'ACTION']); assert.equal(v('no company yet', 1), 'ACTION'); assert.equal(v('no company yet', 0), 'OK');
});
test('corporate tax edges', () => { const t = (n) => CHECKS.find((c) => c.id === 'corporate-tax').run({ setup: 'mainland', profitAed: n }); assert.equal(t(375000).status, 'OK'); assert.match(t(1375000).text, /AED 90,000/); });
test('restricted activity goes to a person', () => { const r = CHECKS.find((c) => c.id === 'ownership').run({ activity: 'insurance' }); assert.equal(r.status, 'EXPERT'); });
test('a finding without a source, with a made-up source or with an old source is refused', () => {
  assert.equal(verify({ cites: [] }, sources, now()).ok, false); assert.equal(verify({ cites: ['nope'] }, sources, now()).ok, false); assert.equal(verify({ cites: ['vat-uae'] }, sources, '2027-06-01T00:00:00Z').ok, false);
  const bad = { id: 'bad', title: 'Bad', when: () => true, needs: [], run: () => ({ status: 'OK', text: 'Trust me.', cites: [] }) };
  const s = make({ checks: [bad] }).start('mainland company'); assert.equal(s.findings.length, 0); assert.equal(s.refused[0].why, 'no source named');
});
test('every check can only cite sources that exist', () => { const src = readFileSync(new URL('../src/checks.mjs', import.meta.url), 'utf8'); const ids = [...src.matchAll(/'((?:own|main|name|fz|vat|ct|ten|emp)-[a-z0-9]+)'/g)].map((m) => m[1]).filter((x) => !['fz-entity', 'fz-mainland'].includes(x) || x in sources); for (const id of ids.filter((x) => x !== 'fz-mainland')) assert.ok(sources[id], id); });
test('unknown answers are shown, never filled in', () => { const a = make(); a.start(GOAL); const s = a.answer('tradeName', null); assert.equal(by(s, 'trade-name').status, 'UNKNOWN'); });
test('a new answer cancels an approval', () => { const a = make(); a.start(GOAL); a.answer('tradeName', 'X LLC'); a.approve('P'); assert.equal(a.answer('employees', 5).approval, null); assert.throws(() => a.dossier()); });
test('wrong answer types are rejected', () => { const a = make(); a.start(GOAL); assert.throws(() => a.answer('employees', -1)); assert.throws(() => a.answer('tender', 'yes')); assert.throws(() => a.answer('setup', 'moon')); });
test('reading a person\'s words', () => {
  assert.equal(readFacts('We will not bid for tenders').facts.tender, false); assert.equal(readFacts('sales of AED 1.2 million').facts.suppliesAed, 1200000);
  assert.equal(readFacts('a free zone company with clients on the mainland').facts.mainlandCustomers, true); assert.equal(readFacts('We are not selling to the mainland').facts.mainlandCustomers, false);
  assert.equal(readFacts('We do not want a mainland company, we prefer a free zone').facts.setup, 'free zone');
  assert.equal(readFacts('A mainland company, not a free zone').facts.setup, 'mainland'); assert.equal(readFacts('a free zone rather than a mainland company').facts.setup, 'free zone');
  assert.equal(readFacts('We are choosing between a mainland company and a free zone').facts.setup, undefined);
});
