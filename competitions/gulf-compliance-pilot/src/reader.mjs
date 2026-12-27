// The AI reader. A small language model compares each sentence of the person's text with a few plain statements.
// It can only point at a sentence that is really there, and what it finds is a suggestion: a person must confirm it.
import { about } from './facts.mjs';
export const MODEL = 'MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33';
export const REVISION = '262ae02f29173eec1c250f90804dc7edc677dcff';
export const LIMIT = 0.6;
export const STATEMENTS = {
  setup: [['mainland', 'The company wants a mainland licence.'], ['mainland', 'The company wants a Dubai city licence.'], ['free zone', 'The company will be in a free zone.'], ['no company yet', 'They will work without a company in the UAE.'], ['no company yet', 'They will stay outside the UAE.']],
  mainlandCustomers: [[true, 'They will sell to customers in Dubai.'], [false, 'They will not sell to customers in the UAE.'], [false, 'All their customers are in other countries.']],
  tender: [[true, 'They want to work for the government.'], [true, 'They want government contracts.'], [false, 'They do not want government contracts.']],
};
// score(sentence, statements) gives one number from 0 to 1 per statement. It is passed in, so tests need no model.
export async function suggest(text, known, score, limit = LIMIT) {
  const out = [], facts = Object.keys(STATEMENTS).filter((f) => !(f in known));
  const flat = facts.flatMap((f) => STATEMENTS[f].map(([value, statement]) => ({ fact: f, value, statement })));
  if (!flat.length) return out;
  const hits = [];
  for (const sentence of about(text)) (await score(sentence, flat.map((x) => x.statement))).forEach((p, i) => { if (p >= limit) hits.push({ ...flat[i], quote: sentence, score: p }); });
  for (const f of facts) {
    const h = hits.filter((x) => x.fact === f).sort((a, b) => b.score - a.score);
    // Two different answers: ask the person, never pick one.
    if (h.length && h.every((x) => x.value === h[0].value)) out.push({ fact: f, value: h[0].value, quote: h[0].quote, score: h[0].score });
  }
  return out;
}
