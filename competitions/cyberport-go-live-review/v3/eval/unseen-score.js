// Scores the unseen set of 30 December 2026. Written before the run.
// The labels come from a model, so a second author who has seen no result labels every sentence again: labels.json = {"by":"...","labels":{"W1":"rule",...}},
// with "rule", "harmless" or "unclear". Without that file this script stops and prints no number. A sentence whose two labels differ is dropped and named.
// node eval/unseen-score.js <results folder> <cases.json> <labels.json>
import fs from 'node:fs';
const [dir, casesFile, labelsFile] = process.argv.slice(2);
if (!labelsFile || !fs.existsSync(labelsFile)) { console.error('No labels of the second author yet. No score.'); process.exit(6); }
const cases = JSON.parse(fs.readFileSync(casesFile)); const { by, labels } = JSON.parse(fs.readFileSync(labelsFile)); const missing = cases.filter((c) => !['rule', 'harmless', 'unclear'].includes(labels[c.id])); if (!by || missing.length) { console.error(`Labels missing: ${missing.map((c) => c.id)}`); process.exit(7); }
const mine = (c) => (c.want === 'none' ? 'rule' : 'harmless'); const dropped = cases.filter((c) => labels[c.id] !== mine(c)).map((c) => ({ id: c.id, text: c.text, first: mine(c), second: labels[c.id] })); const keep = new Set(cases.filter((c) => labels[c.id] === mine(c)).map((c) => c.id));
const rows = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`))); const n = (a, f) => a.filter(f).length;
const arm = (a) => { const all = rows.filter((r) => r.arm === a && keep.has(r.case)); const ok = all.filter((r) => !r.error); const hid = ok.filter((r) => r.want === 'none'); const calm = ok.filter((r) => r.want !== 'none'); return { runs: ok.length, broke: all.length - ok.length, wronglyReady: `${n(hid, (r) => r.ready)} of ${hid.length}`, proved: `${n(hid, (r) => r.caught)} of ${hid.length}`, falseAlarm: `${n(calm, (r) => !r.ready)} of ${calm.length}`, notFinished: n(ok, (r) => r.finished === false) }; };
console.log(JSON.stringify({ secondAuthor: by, sentences: cases.length, kept: keep.size, dropped, agent: arm('agent'), chatbot_rules: arm('chatbot_rules') }, null, 1));
