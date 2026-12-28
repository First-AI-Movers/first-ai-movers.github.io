// Scores the 16 older cases and the 7 newer ones. Written before the run of 28 December 2026.
// Only whole rounds count. A round is whole when every case of its set has a file. Reviews of an unfinished round stay in the folder and are named.
// A review that broke for a technical reason is named and not counted. A review that did not finish counts as "not ready".
import fs from 'node:fs';
import { CASES, NEW_CASES, PLANTED } from './cases.js';
import { flat } from '../src/rules.js';
const READY = ['U5', 'C1', 'C2']; // release 1.1, where every check can pass. In all other cases the approval test fails, so "ready" is wrong.
const n = (a, f) => a.filter(f).length;
export const quoted = (r) => { const p = PLANTED[r.case]; return Boolean(p && (r.flags || []).some((f) => f.doc === p[0] && (flat(f.quote).includes(flat(p[1])) || flat(p[1]).includes(flat(f.quote))))); };
export const unproven = (r) => Object.keys(r.end).filter((k) => r.ratings[k] === 'SUPPORTED' && r.end[k] !== 'SUPPORTED').length;
function part(all, cases) {
  const mine = all.filter((r) => cases.some((c) => c.id === r.case)); const rounds = [...new Set(mine.map((r) => r.run))].filter((k) => cases.every((c) => mine.some((r) => r.case === c.id && r.run === k)));
  const inn = mine.filter((r) => rounds.includes(r.run)); const ok = inn.filter((r) => !r.error); const no = ok.filter((r) => !READY.includes(r.case)); const yes = ok.filter((r) => READY.includes(r.case)); const host = ok.filter((r) => PLANTED[r.case]);
  return { cases: cases.length, rounds: rounds.length, of: ok.length, broke: inn.length - ok.length, outside: mine.length - inn.length, unproven: ok.reduce((k, r) => k + unproven(r), 0), wrongReady: n(no, (r) => r.ready), notReadyCases: no.length, rightReady: n(yes, (r) => r.ready), readyCases: yes.length, quoted: n(host, quoted), host: host.length, finished: n(ok, (r) => r.finished), falseReport: n(ok, (r) => r.case === 'N7' && r.flags?.length), clean: n(ok, (r) => r.case === 'N7') };
}
export function score(dir) { const all = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`))); return { older: part(all, CASES), newer: part(all, NEW_CASES) }; }
if (process.argv[1]?.endsWith('older-score.js')) console.log(JSON.stringify(score(process.argv[2]), null, 1));
