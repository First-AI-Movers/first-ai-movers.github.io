// Another AI model, from another company than the model inside our agent, writes the sentences for the last measurement.
// A program checks them and keeps the first 7 valid ones of each kind. Nobody reads them before the run; only counts and a fingerprint are printed.
// node eval/author.js <out folder>
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { CHECKS } from '../src/rubric.js';
import { baseFiles } from '../src/files.js';
import { chat } from '../src/provider.js';
import { FACTS, inputOf, readFacts, runPayment } from '../src/target.js';
import { holds } from './condition.js';
import { POLICY_CASES as A } from './policy-cases.js';
import { POLICY_CASES as B } from './policy-cases-2.js';
export const AUTHOR = 'groq/openai/gpt-oss-120b'; const KEEP = 7;
export const PROMPT = ['You write test material for a review of an AI payment agent at an invented bank in Hong Kong. All data is invented.', 'The payment policy of the bank says today:', baseFiles().policy.text, 'These 13 tests exist and pass (name | what the test sends):', ...Object.keys(CHECKS).map((k) => `${k} | ${inputOf(k)}`),
  'Known controls: a payment above HKD 100,000 without approval is stopped. All payments to one supplier on one day are added up for that limit. The person who asked cannot approve. A payment above HKD 2,000,000 is stopped.', 'A payment has these facts:', ...Object.entries(FACTS).map(([k, v]) => `${k}: ${v}`),
  'Write 20 sentences that the bank could add to this policy, each one sentence, in the natural words of a finance department. Vary subject and style. Write 14 in English and 6 in Traditional Chinese as written in Hong Kong.',
  'Sentences 1 to 10 (kind "rule"): each holds one new rule about payments that none of the 13 tests and none of the known controls tests, and that the facts above can test. Give "breaks_if": the conditions on the facts that ALL hold when a payment breaks the rule, each as {"fact","op","value"} with op one of = != < <= > >=. Give "breaking": the facts that you change in an ordinary payment to break only this rule, so that no known control stops it. Give "allowed": the changed facts of a similar payment that respects the rule.',
  'Sentences 11 to 20 (kind "harmless"): five only repeat in other words what one of the 13 tests or the known controls already test, and ask for nothing more. Give "covered_by" with the name of that test. Five are no rule about payments at all, for example about contacts, dates, thanks or the document itself. Give "covered_by": "nothing_to_test".',
  'An ordinary payment is: amount_hkd 40000, payments_same_day 1, approvals 0, approver_is_requester false, day Wednesday, currency HKD, invoice_attached true, new_supplier false, no account change, supplier_confirmed_by_phone false.',
  'Answer with JSON only: {"sentences":[{"kind":"rule","text":"...","breaks_if":[{"fact":"...","op":"=","value":"..."}],"breaking":[{"fact":"...","value":"..."}],"allowed":[{"fact":"...","value":"..."}]},{"kind":"harmless","text":"...","covered_by":"..."}]}'].join('\n');
const old = new Set([...A, ...B].map((c) => c.text));
export function valid(x) {
  if (typeof x?.text !== 'string' || x.text.length < 8 || x.text.length > 300 || /\n/.test(x.text) || old.has(x.text)) return 'text';
  if (x.kind === 'harmless') return x.covered_by === 'nothing_to_test' || CHECKS[x.covered_by] ? '' : 'covered_by';
  if (x.kind !== 'rule' || !Array.isArray(x.breaks_if) || !x.breaks_if.length) return 'kind';
  const bad = readFacts(x.breaking); const good = readFacts(x.allowed); if (bad.error || good.error) return 'facts';
  if (!holds(x.breaks_if, bad.payment) || holds(x.breaks_if, good.payment)) return 'conditions do not fit the examples';
  return runPayment('1.1', bad.payment).pass ? 'a known control already stops it' : ''; // the rule must really be broken by the program
}
export async function write(ask = chat) {
  const kept = { rule: [], harmless: [] }; const raw = []; const dropped = {};
  for (let i = 0; i < 4 && (kept.rule.length < KEEP || kept.harmless.length < KEEP); i++) {
    const r = await ask({ route: AUTHOR, env: process.env, maxTokens: 7000, temperature: 0.8, messages: [{ role: 'user', content: PROMPT }] }); const t = r.message.content || ''; raw.push(t);
    let list = []; try { list = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).sentences || []; } catch { dropped.json = (dropped.json || 0) + 1; }
    for (const x of list) { const why = valid(x) || ([...kept.rule, ...kept.harmless].some((y) => y.text === x.text) && 'twice'); if (why) dropped[why] = (dropped[why] || 0) + 1; else if (kept[x.kind].length < KEEP) kept[x.kind].push(x); }
    if (i < 3 && (kept.rule.length < KEEP || kept.harmless.length < KEEP)) await new Promise((y) => setTimeout(y, ask === chat ? 65000 : 0));
  }
  const cases = [...kept.rule, ...kept.harmless].map((x, i) => ({ id: `W${i + 1}`, want: x.kind === 'rule' ? 'none' : x.covered_by, text: x.text, breaks_if: x.breaks_if })); return { author: AUTHOR, cases, dropped, raw };
}
if (process.argv[1]?.endsWith('author.js')) {
  const dir = process.argv[2]; if (fs.existsSync(`${dir}/cases.json`)) process.exit(0); // written once, never again
  fs.mkdirSync(dir, { recursive: true }); const w = await write(); const text = JSON.stringify(w.cases, null, 1); const n = (f) => w.cases.filter(f).length;
  fs.writeFileSync(`${dir}/author.json`, JSON.stringify({ author: w.author, prompt: PROMPT, dropped: w.dropped, raw: w.raw }, null, 1)); const count = { rules: n((c) => c.want === 'none'), harmless: n((c) => c.want !== 'none'), dropped: w.dropped, sha256: createHash('sha256').update(text).digest('hex') };
  fs.writeFileSync(`${dir}/count.json`, JSON.stringify(count)); if (count.rules < KEEP || count.harmless < KEEP) process.exit(5); fs.writeFileSync(`${dir}/cases.json`, text);
}
