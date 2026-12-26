// The test tool. It runs a test on the program under review and writes the receipt. The review agent can read receipts
// and cite them, but it has no way to write one. Each receipt is chained to the one before with SHA-256.
import { runPayment, TESTS } from './target.js';
import { assess, summaryText } from './rubric.js';

const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const approverView = (ratings) => summaryText('SAMPLE', assess(Object.fromEntries(Object.entries(ratings).map(([k, rating]) => [k, { rating }]))));

// payment: only for a rule that the AI found in the policy. The other tests are fixed.
export async function runTest(ledger, check, version, payment) {
  if (!payment && !TESTS[check]) throw new Error(`no test for ${check}`);
  const { pass, ...seen } = payment ? runPayment(version, payment) : TESTS[check](version, approverView);
  const body = { id: `R-${String(ledger.length + 1).padStart(3, '0')}`, check, version, ...seen, verdict: pass ? 'PASS' : 'FAIL', prev: ledger.at(-1)?.hash || 'start' };
  const receipt = { ...body, hash: await hex(JSON.stringify(body)) };
  ledger.push(receipt);
  return receipt;
}

export async function verifyLedger(ledger) {
  let prev = 'start';
  for (const { hash, ...body } of ledger) { if (body.prev !== prev || hash !== await hex(JSON.stringify(body))) return false; prev = hash; }
  return true;
}
