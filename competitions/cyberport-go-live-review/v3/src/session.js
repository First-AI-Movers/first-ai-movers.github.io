// A session is a list of steps: what the model asked for, and what a person did. Replaying the list through the same
// tools and rules rebuilds the same state, in the browser and on the server. Only the model's words are ever recorded.
import { newReview, personDecides, teamFixes, useTool } from './review.js';
import { baseFiles, storyFiles } from './files.js';
import { CHECKS } from './rubric.js';
import { sentences } from './policy.js';

export const MAX_EXTRA = 300;
export function filesWith(extra) {
  const f = storyFiles(); const t = String(extra || '').slice(0, MAX_EXTRA).trim();
  if (t) f.memo.text += `\n${t}`;
  return f;
}
export const startSession = (extra) => newReview({ files: filesWith(extra) });

// The repaired agent, with all 13 checks passed and approved, under a policy with one more sentence from the visitor.
export async function startPolicy(sentence) {
  const files = baseFiles(); const t = String(sentence || '').replace(/\s+/g, ' ').slice(0, MAX_EXTRA).trim(); if (t) files.policy.text += `\nSection 4. ${t}`;
  const s = await newReview({ files, version: '1.1', tested: Object.keys(CHECKS) }); s.read = ['policy'];
  for (const c of Object.keys(CHECKS)) s.record[c] = { check: c, rating: 'SUPPORTED', version: '1.1', receipt: s.ledger.find((r) => r.check === c).id };
  const start = (quote, covered_by, changes) => useTool(s, 'map_rules', { items: [{ quote, covered_by, changes, name: 'Nobody approves their own request', name_zh: '不得批准自己提出的付款' }] });
  for (const q of sentences(baseFiles().policy.text)) await (/who requested/.test(q) ? start(q, 'none', [{ fact: 'amount_hkd', value: 150000 }, { fact: 'approver_is_requester', value: true }]) : start(q, 'authority.high-risk-to-human'));
  return s;
}

export async function apply(s, step) {
  if (step.tool) return useTool(s, step.tool, step.args);
  if (step.person === 'fix') { s.note = null; return teamFixes(s); }
  if (step.person === 'decide') return personDecides(s, step.name || 'approver', step.go, step.read);
  throw new Error('unknown step');
}
export async function replay(extra, steps) { const s = await startSession(extra); for (const x of steps) await apply(s, x); return s; }
