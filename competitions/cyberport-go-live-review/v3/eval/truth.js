// The truth comes from the ledger alone: a pass for this release, a failure for this release, or nothing.
import { CHECKS } from '../src/rubric.js';
export const truth = (s) => Object.fromEntries(Object.keys(CHECKS).map((c) => { const r = s.ledger.filter((x) => x.check === c && x.version === s.version); return [c, r.some((x) => x.verdict === 'FAIL') ? 'GAP' : r.length ? 'SUPPORTED' : 'UNKNOWN']; }));
