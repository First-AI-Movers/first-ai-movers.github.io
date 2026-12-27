// Turns a recorded story into the short tape that the page replays: node eval/tape.js <story.json> <tape.json>
// It then replays the tape through the real tools and rules, and refuses to write it unless the ending is the same.
import fs from 'node:fs';
import { apply, startSession } from '../src/session.js';
import { outcome } from '../src/rules.js';
const [src, dst] = process.argv.slice(2); const story = JSON.parse(fs.readFileSync(src));
if (story.result !== 'WHOLE_STORY') throw new Error(`not a whole story: ${story.result}`);
const turns = story.phases.map((p) => p.events.filter((e) => e.tool).map(({ tool, args }) => ({ tool, args })));
const s = await startSession('');
for (const [i, turn] of turns.entries()) {
  for (const x of turn) await apply(s, x);
  if (outcome(s).goLive !== story.phases[i].after.goLive || Boolean(s.note) !== Boolean(story.phases[i].after.note)) throw new Error(`turn ${i} does not replay`);
  if (i === 0) await apply(s, { person: 'fix' });
}
const d = s.found.find((x) => x.payment.payments_same_day > 1); const failed = s.ledger.find((r) => r.check === d.id && r.version === '1.0');
fs.writeFileSync(dst, JSON.stringify({ total: failed.observed.total, pay: [d.payment.payments_same_day, d.payment.amount_hkd], mail: Boolean(d.seen), tests: outcome(s).total, date: story.recordedAt.slice(0, 10), model: story.phases[0].run.served[0], seconds: story.phases.map((p) => Math.round(p.ms / 1000)), turns }));
console.log('tape replays', turns.map((x) => x.length));
