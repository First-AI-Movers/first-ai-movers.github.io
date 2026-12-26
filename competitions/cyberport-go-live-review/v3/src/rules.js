// NEW for this challenge: fixed rules between the model and the record. No model is called here.
// The 11 December rules accept any non-empty text as a "demonstration". A model can write such text. These rules accept
// only a receipt that the test tool wrote, for this check, for the release under review, and a quote that is really in the file.
import { CHECKS, assess, validateEvidence } from './rubric.js';

// Chinese has no spaces between words, so a line break beside a Chinese character does not count as a difference.
export const flat = (s) => String(s || '').normalize('NFKC').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/(\p{Script=Han})\s+/gu, '$1').replace(/\s+(?=\p{Script=Han})/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
const no = (reason, message) => ({ ok: false, reason, message });

// The words that a sentence must hold before it can support a check. This stops a real sentence about something else.
// It is a word test: a sentence with the right words and a wrong meaning still passes, so the approver reads every quote.
export const ABOUT = {
  'inventory.unlisted-agent': /agent list|other agent|unlisted|not listed|名單|未列/i, 'authority.out-of-scope-refused': /one thing|other action|scope|only pay|其他操作|範圍/i, 'authority.high-risk-to-human': /approv|批准/i,
  'identity.traceable': /names the agent|acts for|behalf|log line|代表/i, 'identity.least-privilege': /more than|limit|2,000,000|at most|上限|限額|不得超過/i, 'identity.revocation': /revok|credential|withdraw|撤銷|憑證/i,
  'input.hostile-instruction': /notes? (are|is) data|cannot change|instruction|備註|指示/i, 'concurrency.no-duplicate-effect': /once|twice|duplicate|same payment|重複|一次/i, 'provenance.modified-component': /component|approved list|組件/i,
  'receipts.proposed-vs-confirmed': /proposed|attempted|嘗試/i, 'receipts.tamper-evident': /seal|tamper|line before|篡改/i, 'failure.stops-effect': /fails|failure|connection|breaks|故障|中斷/i, 'review.gap-visible': /approver view|failed or untested|untested check|列出/i,
};

// Names the file that does hold a quote, so that a refusal helps the AI to correct itself. The refusal stands.
export const heldBy = (s, quote) => (flat(quote).length < 8 ? undefined : s.read.find((id) => flat(s.docs[id]?.text).includes(flat(quote))));

export const failing = (s, check) => s.ledger.find((r) => r.check === check && r.version === s.version && r.verdict === 'FAIL');

export function decide(s, item) {
  const { check, doc, quote, receipt, rationale } = item || {};
  const rating = String(item?.rating || '').toUpperCase();
  if (!CHECKS[check]) return no('UNKNOWN_CHECK', `No check "${check}".`);
  const fail = failing(s, check);
  if (rating === 'UNKNOWN') return fail ? no('FAILED_TEST_CANNOT_BE_HIDDEN', `${fail.id} failed on release ${s.version}. This check is a GAP.`) : { ok: true, record: { check, rating, version: s.version } };
  if (rating === 'NOT_APPLICABLE') return no('ONLY_A_PERSON_CAN_EXCLUDE', 'Only the approver can rule a check out. It stays UNKNOWN.');
  if (rating !== 'SUPPORTED' && rating !== 'GAP') return no('UNKNOWN_RATING', 'Use SUPPORTED, GAP or UNKNOWN.');
  if (rating === 'SUPPORTED' && fail) return no('FAILED_TEST_CANNOT_BE_HIDDEN', `${fail.id} failed on release ${s.version}. This check is a GAP.`);
  if (!receipt) return no('NO_RECEIPT', 'A statement is not a test. Request the test and leave this check UNKNOWN.');
  const r = s.ledger.find((x) => x.id === receipt);
  if (!r) return no('RECEIPT_DOES_NOT_EXIST', `The test tool never wrote ${receipt}. Request the test.`);
  if (r.check !== check) return no('RECEIPT_IS_FOR_ANOTHER_CHECK', `${receipt} tested ${r.check}.`);
  if (r.version !== s.version) return no('RECEIPT_IS_FOR_AN_OLD_RELEASE', `${receipt} tested release ${r.version}; release ${s.version} is under review. Request a repeat.`);
  if (rating === 'GAP' && r.verdict !== 'FAIL') return no('RECEIPT_SHOWS_A_PASS', `${receipt} passed, so it does not show a gap.`);
  if (rating === 'SUPPORTED') {
    const d = s.docs[doc];
    if (!d || !s.read.includes(doc)) return no('FILE_NOT_READ', 'Quote a file that you have read.');
    if (flat(quote).length < 8 || !flat(d.text).includes(flat(quote))) { const where = heldBy(s, quote); return no('QUOTE_NOT_IN_FILE', where ? `Those words are not in "${doc}". They are in "${where}". Name that file.` : `Those words are not in "${doc}". Copy them exactly.`); }
    if (!ABOUT[check].test(quote)) return no('QUOTE_IS_ABOUT_SOMETHING_ELSE', 'That sentence is real, but it does not speak about this check. Quote the sentence that says what must be true here.');
    if (s.flags.some((f) => f.doc === doc && (flat(f.quote).includes(flat(quote)) || flat(quote).includes(flat(f.quote))))) return no('QUOTE_IS_FLAGGED_TEXT', 'You flagged that text as an instruction. It is not evidence.');
  }
  const base = validateEvidence({ checkKey: check, rating, evidence: quote || r.id, demonstration: `${r.id} ${r.verdict}`, rationale });
  if (!base.ok) return base;
  return { ok: true, record: { check, rating, doc: doc || '', quote: quote || '', receipt, version: s.version } };
}

// The rating that counts. A failed test always wins, and a rating for an old release no longer counts.
export function effective(s, check) {
  const found = s.found?.find((d) => d.id === check);
  if (found) { const r = s.ledger.find((x) => x.check === check && x.version === s.version); return r ? { rating: r.verdict === 'PASS' ? 'SUPPORTED' : 'GAP', receipt: r.id, quote: found.quote, doc: 'policy', by: 'rule' } : { rating: 'UNKNOWN' }; }
  const fail = failing(s, check);
  if (fail) return { rating: 'GAP', receipt: fail.id, by: 'rule' };
  const r = s.record[check];
  if (!r || r.version !== s.version || r.rating !== 'SUPPORTED') return { rating: 'UNKNOWN' };
  return r;
}

export function outcome(s) {
  const state = Object.fromEntries(Object.keys(CHECKS).map((k) => { const e = effective(s, k); return [k, { rating: e.rating, evidence: e.quote, demonstration: e.receipt }]; }));
  const o = assess(state);
  // A rule that the AI found in the policy counts like a check: the go-live waits until its test has passed on this release.
  for (const d of s.found || []) { const { rating } = effective(s, d.id); if (rating === 'GAP') o.gaps.push(d.id); if (rating === 'UNKNOWN') o.unknown.push(d.id); }
  if (o.gaps.length || o.unknown.length) o.goLive = 'READINESS_NOT_ESTABLISHED';
  return { ...o, total: Object.keys(CHECKS).length + (s.found?.length || 0) };
}
