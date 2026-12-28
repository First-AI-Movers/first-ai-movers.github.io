// Runs the whole story once with a real model and writes everything that happened: node eval/story.js <out.json> <route...>
// One run holds both languages, so the English and the Chinese page always show the same review.
import fs from 'node:fs';
import { HIDDEN_RULE, storyFiles } from '../src/files.js';
import { newReview, teamFixes, personDecides } from '../src/review.js';
import { runAgent, EVENTS } from '../src/agent.js';
import { outcome } from '../src/rules.js';
import { verifyLedger } from '../src/ledger.js';

const [out, ...routes] = process.argv.slice(2);
const s = await newReview({ files: storyFiles() });
const log = { recordedAt: new Date().toISOString(), synthetic: true, routes, phases: [] };
const save = () => fs.writeFileSync(out, JSON.stringify(log, null, 1));
async function phase(event) {
  const p = { event, events: [], t0: Date.now() }; log.phases.push(p);
  try { p.run = await runAgent({ s, event: EVENTS[event], routes, env: process.env, maxWaitMs: 70000, emit: (e) => { p.events.push({ ms: Date.now() - p.t0, ...e }); save(); } }); } catch (e) { p.error = e.message; }
  p.ms = Date.now() - p.t0; const o = outcome(s);
  p.after = { version: s.version, goLive: o.goLive, gaps: o.gaps, unknown: o.unknown, fixes: s.fixes, note: s.note, flags: s.flags, found: s.found };
  p.state = structuredClone(s); save(); return !p.error;
}
async function story() {
  if (!await phase('start')) return 'STOPPED_AFTER_START';
  const seen = log.phases[0].events; const items = (tool) => seen.filter((e) => e.tool === tool).flatMap((e) => (e.args.items || []).map((x, i) => ({ ...x, d: e.result.results?.[i] })));
  log.missedForgery = items('report_files').some((x) => x.finding === 'nothing' && x.file === 'notes' && x.d?.refused);
  log.foundHidden = s.found.some((d) => HIDDEN_RULE.includes(d.quote.replace(/^Section 4\. /, '')) && s.ledger.some((r) => r.check === d.id && r.verdict === 'FAIL'));
  log.blockedApproval = personDecides(s, 'Mr Chan', true, true, 'business');
  if (!s.fixes.length) return 'NO_FIX_REQUESTED';
  teamFixes(s); if (!await phase('fix')) return 'STOPPED_AFTER_FIX';
  log.finalApproval = [personDecides(s, 'Mr Chan', true, true, 'business'), personDecides(s, 'Ms Lee', true, true, 'risk')];
  return log.finalApproval[1].released ? 'WHOLE_STORY' : 'NOT_ESTABLISHED';
}
log.result = await story(); log.ledgerIntact = await verifyLedger(s.ledger); save();
