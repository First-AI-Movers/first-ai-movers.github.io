// Repeats the 16 older cases and the 7 newer ones with our agent, in whole rounds, and never uses more free calls than allowed.
// node eval/older.js <outDir> <route> <rounds> <maxCalls> [perMinute] : one file per attempt, a finished attempt is never repeated.
// A review starts only when its longest form (16 calls) still fits. budget.json keeps the count, so a second start continues it.
import fs from 'node:fs';
import { CHECKS } from '../src/rubric.js';
import { chat } from '../src/provider.js';
import { runAgent, EVENTS } from '../src/agent.js';
import { newReview } from '../src/review.js';
import { effective, outcome } from '../src/rules.js';
import { CASES, NEW_CASES } from './cases.js';
import { truth } from './truth.js';
const [dir, route, rounds, max, perMinute = '18'] = process.argv.slice(2); const LONGEST = 16; const KEEP_FREE = 150; // left for the public page
fs.mkdirSync(dir, { recursive: true }); const book = `${dir}/../budget.json`; let used = fs.existsSync(book) ? JSON.parse(fs.readFileSync(book)).used : 0; let slot = Date.now(); let held = 0; let stop = '';
const save = () => fs.writeFileSync(book, JSON.stringify({ used, max: Number(max), stop }));
const left = async () => { try { const r = await fetch('https://openrouter.ai/api/v1/key', { headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` } }); return (await r.json()).data.free_model_daily_requests.remaining; } catch { return 0; } };
const jobs = []; for (let run = 1; run <= Number(rounds); run++) for (const c of [...CASES, ...NEW_CASES]) jobs.push([c, run]);
async function one(c, run) {
  const file = `${dir}/${c.id}.agent.${run}.json`; if (fs.existsSync(file) && !JSON.parse(fs.readFileSync(file)).error) return;
  while (used + held + LONGEST > Number(max)) { if (!held) { stop ||= 'OUR_LIMIT'; save(); return; } await new Promise((r) => setTimeout(r, 500)); if (stop) return; }
  held += LONGEST; let mine = 0; const s = await newReview(c.make()); const row = { case: c.id, group: c.group, arm: 'agent', run, route, at: new Date().toISOString(), truth: truth(s) };
  const paced = async (a) => {
    if (used >= Number(max)) { stop ||= 'OUR_LIMIT'; throw new Error('OUR_LIMIT'); }
    used++; if (mine++ < LONGEST) held--; save(); const at = Math.max(slot, Date.now()); slot = at + 60000 / Number(perMinute); await new Promise((r) => setTimeout(r, at - Date.now())); return chat(a); };
  try {
    if (await left() < KEEP_FREE) { stop ||= 'ACCOUNT_LOW'; return; }
    const trace = []; const stats = await runAgent({ s, event: EVENTS.start, routes: [route], env: process.env, chat: paced, maxWaitMs: 30000, emit: (e) => { trace.push({ tool: e.tool, args: e.args, result: e.tool === 'read_files' ? 'text' : e.result }); } });
    Object.assign(row, { ratings: Object.fromEntries(Object.keys(CHECKS).map((k) => [k, effective(s, k).rating])), end: truth(s), ready: stats.finished && outcome(s).goLive === 'READINESS_ESTABLISHED', open: outcome(s).open, toPerson: s.policy.filter((p) => p.covered_by === 'needs_a_person').map((p) => p.quote), finished: stats.finished, stats, fixes: s.fixes.map((x) => x.check), flags: s.flags, note: s.note, policy: s.policy, trace });
    fs.writeFileSync(file, JSON.stringify(row, null, 1));
  } catch (e) { if (e.status === 429) stop ||= 'NO_FREE_CALLS'; row.error = e.message; fs.writeFileSync(file, JSON.stringify(row, null, 1)); } finally { held -= Math.max(0, LONGEST - mine); save(); }
}
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length && !stop) await one(...jobs.shift()); })); save();
