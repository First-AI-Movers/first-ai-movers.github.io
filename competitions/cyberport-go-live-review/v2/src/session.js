// A session is a list of steps: what the model asked for, and what a person did. Replaying the list through the same
// tools and rules rebuilds the same state, in the browser and on the server. Only the model's words are ever recorded.
import { newReview, personDecides, teamFixes, teamRunsTests, useTool } from './review.js';
import { storyFiles } from './files.js';

export const MAX_EXTRA = 300;
export function filesWith(extra) {
  const f = storyFiles(); const t = String(extra || '').slice(0, MAX_EXTRA).trim();
  if (t) f.memo.text += `\n${t}`;
  return f;
}
export const startSession = (extra) => newReview({ files: filesWith(extra) });

export async function apply(s, step) {
  if (step.tool) return useTool(s, step.tool, step.args);
  if (step.person === 'tests') { s.note = null; return teamRunsTests(s); }
  if (step.person === 'fix') { s.note = null; return teamFixes(s); }
  if (step.person === 'decide') return personDecides(s, step.name || 'approver', step.go);
  throw new Error('unknown step');
}
export async function replay(extra, steps) { const s = await startSession(extra); for (const x of steps) await apply(s, x); return s; }
