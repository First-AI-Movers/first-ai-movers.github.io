// Collects the recorded readings for the page: node eval/policy-tape.js <presets folder> <run> : data/policy.json
import fs from 'node:fs';
import { PRESETS } from '../src/presets.js';
const [dir, run] = process.argv.slice(2); const out = {};
for (const { id } of PRESETS) { const r = JSON.parse(fs.readFileSync(`${dir}/${id}.${run}.json`)); if (r.error || !r.finished) throw new Error(`${id} has no finished reading`); out[id] = { date: r.at.slice(0, 10), model: r.served, seconds: r.seconds, steps: r.steps.map(({ tool, args }) => ({ tool, args })) }; }
fs.writeFileSync('data/policy.json', JSON.stringify(out));
