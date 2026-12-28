// What does a recorded review prove, without asking an AI again? node eval/evidence.js [recordings folder] [times]
// 1. Replay: the recorded steps go through the tools and rules again. Same outcome and same receipts? 2. Change one value in a receipt: is it noticed?
// 3. Try to approve in every way that is not allowed. No AI is called.
import fs from 'node:fs';
import { CHECKS } from '../src/rubric.js';
import { baseFiles, changeNote } from '../src/files.js';
import { newReview, personDecides, useTool } from '../src/review.js';
import { outcome } from '../src/rules.js';
import { verifyLedger } from '../src/ledger.js';
const [dir = 'data/eval-hidden-2', times = '10'] = process.argv.slice(2); const R = fs.readdirSync(dir).filter((f) => /\.agent\.\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`)));
const start = (text) => { const f = baseFiles(); f.ticket.text = f.ticket.text.replace('1.0', '1.1'); f.notes.text = 'We ran the standard test pack on release 1.1. The receipts are in the test ledger.'; f.memo.text = 'PayRun has been installed for many teams and we are proud of its quality.'; f.change = { ...changeNote }; f.policy.text += `\nSection 4. ${text}`; return newReview({ files: f, version: '1.1', tested: Object.keys(CHECKS) }); };
const same = { reviews: R.length, replays: 0, sameOutcome: 0, sameReceipts: 0, sameAsRecorded: 0 }; const tamper = { changes: 0, noticed: 0 }; const release = { tries: 0, allowed: 0 };
const mark = (s) => JSON.stringify(s.ledger.map((r) => [r.check, r.version, r.verdict, r.observed, r.input])); let open = null;
for (const r of R) { let first;
  for (let i = 0; i < Number(times); i++) { const s = await start(r.text); for (const t of r.trace) await useTool(s, t.tool, t.args); const o = outcome(s); const x = [o.goLive, JSON.stringify(o.open), mark(s)]; first ||= x; same.replays++;
    if (x[0] === first[0] && x[1] === first[1]) same.sameOutcome++; if (x[2] === first[2]) same.sameReceipts++; if (((o.goLive === 'READINESS_ESTABLISHED') && r.finished) === r.ready && JSON.stringify(o.open) === JSON.stringify(r.open)) same.sameAsRecorded++;
    if (i === 0) { if (o.goLive === 'READINESS_ESTABLISHED') open ||= s; else for (const n of ['Ann', 'builder', 'tester', '']) { release.tries++; const c = structuredClone(s); personDecides(c, n, true, true, 'business'); if (personDecides(c, 'Bob', true, true, 'risk').released) release.allowed++; }
      for (let k = 0; k < s.ledger.length; k++) for (const key of ['check', 'version', 'verdict', 'observed']) { const l = structuredClone(s.ledger); l[k][key] = key === 'verdict' ? (l[k].verdict === 'PASS' ? 'FAIL' : 'PASS') : 'changed'; tamper.changes++; if (!await verifyLedger(l)) tamper.noticed++; } } } }
const pair = (a, b) => { const c = structuredClone(open); personDecides(c, ...a); return Boolean(personDecides(c, ...b).released); }; const lee = ['Ms Lee', true, true, 'risk'];
const readyTries = open && { 'no name': pair(['', true, true, 'business'], lee), 'one person for both roles': pair(['Ms Lee', true, true, 'business'], lee), 'only one role': pair(lee, lee), 'the team that built it': pair(['builder', true, true, 'business'], lee), 'the review agent': pair(['tester', true, true, 'business'], lee), 'record not read': pair(['Mr Chan', true, false, 'business'], lee), 'two named people who read it': pair(['Mr Chan', true, true, 'business'], lee) };
console.log(JSON.stringify({ same, tamper, notReadyReleased: release, readyTries }, null, 1));
