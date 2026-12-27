// Facts the agent needs, and how it reads them from a person's own words. It never guesses: no match means "missing".
export const FACTS = {
  homeCountry: { ask: 'In which country is your company registered today?', type: 'text' },
  activity: { ask: 'What will the company do in Dubai? Name the main activity.', type: 'text' },
  setup: { ask: 'Where do you plan to set up?', type: 'choice', options: ['mainland', 'free zone', 'no company yet'] },
  mainlandCustomers: { ask: 'Will you sell to customers on the UAE mainland?', type: 'yesno' },
  suppliesAed: { ask: 'What taxable sales and imports do you expect in the UAE per year, in AED?', type: 'number' },
  profitAed: { ask: 'What taxable profit do you expect per year, in AED?', type: 'number' },
  tender: { ask: 'Do you want to bid for UAE federal government contracts?', type: 'yesno' },
  employees: { ask: 'How many people will you hire in the UAE in the first year?', type: 'number' },
  tradeName: { ask: 'Which trade name do you want?', type: 'text' },
};
const COUNTRIES = ['Netherlands', 'Germany', 'France', 'Portugal', 'Spain', 'Italy', 'Belgium', 'Ireland', 'India', 'United Kingdom', 'United States', 'Egypt', 'Jordan', 'Saudi Arabia', 'Singapore', 'United Arab Emirates'];
// Words that name a country: the people, and large cities. Only used where the text speaks about the company itself.
const PLACES = { Netherlands: 'Dutch|Amsterdam|Rotterdam|The Hague|Utrecht|Eindhoven', Germany: 'German|Berlin|Munich|Hamburg|Frankfurt', France: 'French|Paris|Lyon|Marseille', Portugal: 'Portuguese|Lisbon|Porto', Spain: 'Spanish|Madrid|Barcelona|Valencia', Italy: 'Italian|Milan|Rome|Turin', Belgium: 'Belgian|Brussels|Antwerp', Ireland: 'Irish|Dublin|Cork', India: 'Indian|Mumbai|Delhi|Bangalore', 'United Kingdom': 'British|London|Manchester', 'United States': 'American|New York|Boston', Egypt: 'Egyptian|Cairo|Alexandria', Jordan: 'Jordanian|Amman', 'Saudi Arabia': 'Saudi|Riyadh|Jeddah', Singapore: 'Singaporean' };
const ZONES = 'DMCC|JAFZA|DAFZA|DIFC|Dubai Internet City|Dubai Silicon Oasis';
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const COUNT = String.raw`(\d+|${WORDS.join('|')}|nobody|no one)`;
const count = (w) => (/^(nobody|no one)$/i.test(w) ? 0 : /^\d/.test(w) ? parseInt(w, 10) : WORDS.indexOf(w.toLowerCase()));
// Sentences about someone else say nothing about this company.
const OTHERS = /\b(?:my|our|a|another)\s+(?:cousin|friend|brother|sister|neighbou?r|competitor|supplier|client)s?\s+(?:has|have|had|told|says?|said|runs?|owns?)\b/i;
export const sentences = (t) => t.match(/[^.!?\n]+(?:\.\d[^.!?\n]*)*[.!?]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
export const about = (t) => sentences(t).filter((x) => !OTHERS.test(x));
const num = (s, unit) => Math.round(parseFloat(s.replace(/,/g, '')) * (/^m/i.test(unit ?? '') ? 1e6 : /^(?:k|th)/i.test(unit ?? '') ? 1e3 : 1));
const AMOUNT = String.raw`(?:AED\s*)?(\d[\d,.]*\d|\d)\s*(million|thousand|m\b|k\b)?`; const MONEY = /AED|dirham|million|thousand/i;
export function readFacts(all) {
  const text = about(all).join(' ');
  const f = {}, from = {}; const put = (k, v, m) => { f[k] = v; from[k] = m.trim(); };
  let m;
  for (const c of COUNTRIES) if ((m = text.match(new RegExp(`(?:(?:based|registered|founded|headquartered) in|(?:we are|company|firm|team|business|start-?up)(?: [a-z-]+){0,3} (?:from|in|out of))\\s+(?:the\\s+)?(?:${c}|${PLACES[c] ?? c})\\b|\\b(?:our|a|an|small|we are)\\s+(?:${PLACES[c] ?? c})\\s+(?:[a-z-]+\\s)?(?:company|firm|team|business|start-?up)|company is (?:${PLACES[c] ?? c})\\b`, 'i')))) { put('homeCountry', c, m[0]); break; }
  // Leave out what the person does not want, then read what is left. Both places named: ask, never pick one.
  const wanted = text.replace(/\b(?:do not|don['’]t|not|no|never|instead of|rather than)\s+(?:(?:want|need|plan|prefer|like|a|an|the|to|set|up|open|have|in|on)\s+)*(?:mainland(?:\s+(?:company|licen[cs]e|set-?up))?|free[- ]zone(?:\s+company)?)/gi, ' ');
  const free = wanted.match(new RegExp(`\\bfree[- ]zone\\b|\\b(?:${ZONES})\\b`, 'i')), main = wanted.match(/\b(?:mainland|onshore)\s+(company|firm|licen[cs]e|set-?up)|\bonshore\b/i), none = wanted.match(/(?:without (?:setting up )?a|with no|no)\s+(?:UAE |local )?(?:company|entity)\b(?: there| for now)?/i);
  if ([free, main, none].filter(Boolean).length === 1) put('setup', free ? 'free zone' : main ? 'mainland' : 'no company yet', (free ?? main ?? none)[0]);
  if ((m = text.match(/not sell(?:ing)? to (?:customers on )?the mainland/i))) put('mainlandCustomers', false, m[0]);
  else if ((m = text.match(/(?:sell(?:ing)?|customers|clients)[^.]{0,40}\bmainland\b/i))) put('mainlandCustomers', true, m[0]);
  // An amount counts only if it is money, and only if its sentence speaks about sales or profit to come.
  const money = (k, words) => { for (const x of about(all)) { if (/last year|today|currently/i.test(x)) continue; const m = x.match(new RegExp(`(?:${words})(?:(?!${k === 'suppliesAed' ? 'profit' : 'sales|revenue|turnover'}).){0,40}?${AMOUNT}`, 'i')) ?? x.match(new RegExp(`${AMOUNT}[^.\\d]{0,20}(?:${words})`, 'i')); if (m && MONEY.test(m[0] + x.slice(m.index + m[0].length, m.index + m[0].length + 9))) return put(k, num(m[1], m[2]), m[0]); } };
  money('suppliesAed', 'sales|supplies|revenue|turnover|turn over'); money('profitAed', 'profit');
  if ((m = text.match(/\b(?:no|not)\b[^.]{0,25}\b(?:tender|government contract)s?/i))) put('tender', false, m[0]);
  else if ((m = text.match(/\b(?:tenders?|government contracts?)\b/i))) put('tender', true, m[0]);
  if ((m = text.match(new RegExp(`(?:hire|hiring|recruit|take on|need)\\s+(?:a team of\\s+)?${COUNT}\\b(?!\\s*(?:%|dirham|thousand|million|month|year|day|week|licen))`, 'i')))) put('employees', count(m[1]), m[0]);
  if ((m = text.match(/(?:called|trade name(?: is)?)\s+["“]([^"”]+)["”]/i))) put('tradeName', m[1], m[0]);
  if ((m = text.match(/\b(?:we|it|firm|company|that|and|who|consultancy)\s+(?:also\s+)?(?:sell|offer|provide|build|develop|make|import|export|teach|repair|design|produce|run|write)(?:s|es)?\s+(?:an?\s+|our\s+)?((?:(?!(?:for|from|to|in|and|out|on|with|at|by|that|which|it|them|this|will|would|is|are|can)\b)[a-z-]+\s?){1,4})/i) ?? text.match(/\b(?:selling|offering|providing|building|developing|making|importing|exporting|teaching|repairing|designing)\s+((?:(?!(?:for|from|to|in|and|out|on|with|at|by|that|which|it|them|this)\b)[a-z-]+\s?){1,4})/i))) put('activity', m[1].trim(), m[0]);
  return { facts: f, from };
}
