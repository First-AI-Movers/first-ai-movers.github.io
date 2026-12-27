// Expected against actual, for the rules alone and for rules plus the AI reader. node eval/run.mjs <tune|heldout> [limit]
import { pipeline } from '@huggingface/transformers'; import { readFileSync } from 'node:fs';
import { readFacts } from '../src/facts.mjs'; import { suggest, MODEL, REVISION, LIMIT } from '../src/reader.mjs';
const [set = 'heldout', limits = String(LIMIT)] = process.argv.slice(2); const cases = JSON.parse(readFileSync(new URL('cases.json', import.meta.url)))[set];
const p = await pipeline('zero-shot-classification', MODEL, { dtype: 'q8', revision: REVISION, session_options: { intraOpNumThreads: 4 } });
const memo = new Map(); let ms = 0, calls = 0;
const score = async (t, st) => { const k = t + '|' + st.join('|'); if (!memo.has(k)) { const t0 = performance.now(); const r = await p(t, st, { hypothesis_template: '{}', multi_label: true }); ms += performance.now() - t0; calls++; memo.set(k, st.map((x) => r.scores[r.labels.indexOf(x)])); } return memo.get(k); };
const same = (k, got, want) => (k === 'activity' ? want !== undefined && want.toLowerCase().split(' ').some((w) => w.length > 2 && String(got).toLowerCase().includes(w)) : got === want);
function tally(name, rows) { let right = 0, wrong = [], missed = []; for (const { c, got } of rows) for (const k of new Set([...Object.keys(got), ...Object.keys(c.facts)])) { if (!(k in got)) missed.push(`${k}=${c.facts[k]}`); else if (same(k, got[k], c.facts[k])) right++; else wrong.push(`${k}=${got[k]} (want ${c.facts[k]}) in "${c.text.slice(0, 70)}"`); }
  console.log(`${name}: right ${right}, wrong ${wrong.length}, left for the person to answer ${missed.length}`); return { wrong, missed }; }
const base = cases.map((c) => ({ c, got: readFacts(c.text).facts })); const b = tally(`${set} rules only`, base); console.log(b);
for (const l of limits.split(',')) { const rows = []; for (const { c, got } of base) { const g = { ...got }; for (const s of await suggest(c.text, got, score, +l)) g[s.fact] = s.value; rows.push({ c, got: g }); } const r = tally(`${set} rules + AI reader, limit ${l}`, rows); console.log(r); }
console.log(`${calls} sentences, ${Math.round(ms / Math.max(calls, 1))} ms each`);
