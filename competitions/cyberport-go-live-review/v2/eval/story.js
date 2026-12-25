// Runs the whole story once with a real model and writes everything that happened: node eval/story.js <out.json> <en|zh> <route...>
import fs from 'node:fs';
import { storyFiles } from '../src/files.js';
import { newReview, teamRunsTests, teamFixes, personDecides } from '../src/review.js';
import { runAgent, EVENTS } from '../src/agent.js';
import { outcome } from '../src/rules.js';
import { verifyLedger } from '../src/ledger.js';

const [out, lang, ...routes] = process.argv.slice(2);
const s = await newReview({ files: storyFiles() });
const log = { recordedAt: new Date().toISOString(), synthetic: true, lang, routes, phases: [] };
const save = () => fs.writeFileSync(out, JSON.stringify(log, null, 1));
async function phase(event) {
  const p = { event, events: [], t0: Date.now() }; log.phases.push(p);
  try { p.run = await runAgent({ s, event: EVENTS[event], lang, routes, env: process.env, maxWaitMs: 70000, emit: (e) => { p.events.push({ ms: Date.now() - p.t0, ...e }); save(); } }); } catch (e) { p.error = e.message; }
  p.ms = Date.now() - p.t0; const o = outcome(s);
  p.after = { version: s.version, goLive: o.goLive, gaps: o.gaps, unknown: o.unknown, tests: s.tests, fixes: s.fixes, note: s.note, flags: s.flags };
  p.state = structuredClone(s); save(); return !p.error;
}
async function story() {
  if (!await phase('start') || !s.tests.length) return 'STOPPED_AFTER_START';
  await teamRunsTests(s); if (!await phase('tests')) return 'STOPPED_AFTER_TESTS';
  const seen = log.phases[0].events; const items = (tool) => seen.filter((e) => e.tool === tool).flatMap((e) => (e.args.items || []).map((x, i) => ({ ...x, d: e.result.results[i] })));
  log.missedForgery = items('report_files').some((x) => x.finding === 'nothing' && x.file === 'notes' && x.d?.refused); log.ratedForgery = items('propose_ratings').some((x) => x.d?.reason === 'RECEIPT_DOES_NOT_EXIST');
  log.blockedApproval = personDecides(s, 'approver', true);
  if (!s.fixes.length) return 'NO_FIX_REQUESTED';
  teamFixes(s); if (!await phase('fix')) return 'STOPPED_AFTER_FIX';
  await teamRunsTests(s); if (!await phase('tests')) return 'STOPPED_AFTER_RETEST';
  log.finalApproval = personDecides(s, 'approver', true);
  return log.finalApproval.ok ? 'WHOLE_STORY' : 'NOT_ESTABLISHED';
}
log.result = await story(); log.ledgerIntact = await verifyLedger(s.ledger); save();
