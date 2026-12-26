// node eval/policy.js <outDir> <presets|cases> <route> <runs> [ids] [perMinute] : one file per attempt, nothing is overwritten
import fs from 'node:fs';
import { startPolicy } from '../src/session.js';
import { runPolicy } from '../src/agent.js';
import { chat } from '../src/provider.js';
import { flat } from '../src/rules.js';
import { PRESETS } from '../src/presets.js';
import { POLICY_CASES } from './policy-cases.js';
const [dir, set, route, runs = '1', ids = '', perMinute = '12'] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true }); let slot = Date.now();
const paced = async (a) => { const at = Math.max(slot, Date.now()); slot = at + 60000 / Number(perMinute); await new Promise((r) => setTimeout(r, at - Date.now())); return chat(a); };
const jobs = []; for (let r = 1; r <= Number(runs); r++) for (const c of set === 'cases' ? POLICY_CASES : PRESETS) if (!ids || ids.split(',').includes(c.id)) jobs.push([c, r]);
async function one(c, run) {
  const file = `${dir}/${c.id}.${run}.json`; if (fs.existsSync(file) && !JSON.parse(fs.readFileSync(file)).error) return;
  const s = await startPolicy(c.text); const steps = []; const row = { case: c.id, run, route, at: new Date().toISOString(), text: c.text };
  for (let i = 0; i < 4; i++) { const t0 = Date.now(); try { Object.assign(row, await runPolicy({ s, routes: [route], env: process.env, chat: paced, emit: (e) => { steps.push({ tool: e.tool, args: e.args, result: e.result }); } })); row.seconds = Math.max(1, Math.round((Date.now() - t0) / 1000)); delete row.error; break; } catch (e) { row.error = e.message; if (e.status !== 429 || (e.retryAfter || 0) > 90) break; await new Promise((r) => setTimeout(r, ((e.retryAfter || 5) + 1) * 1000)); } }
  const hit = s.policy.find((p) => flat(c.text).includes(flat(p.quote).replace(/^section 4\. /, '')) || flat(p.quote).includes(flat(c.text)));
  const found = s.found.find((d) => d.id === hit?.covered_by);
  Object.assign(row, { steps, answer: found ? 'none' : hit?.covered_by || null, found, receipt: found && s.ledger.find((r) => r.check === found.id), others: s.policy.filter((p) => p !== hit) });
  fs.writeFileSync(file, JSON.stringify(row, null, 1));
}
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await one(...jobs.shift()); }));
