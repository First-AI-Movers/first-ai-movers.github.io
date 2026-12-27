// The agent loop: understand -> plan -> ask or act -> verify -> stop for a person -> release.
import { FACTS, readFacts } from './facts.mjs';
import { CHECKS } from './checks.mjs';
export const MAX_SOURCE_AGE_DAYS = 90;
const days = (a, b) => Math.floor((new Date(b) - new Date(a)) / 864e5);
export function verify(finding, sources, today) {
  if (!finding.cites?.length) return { ok: false, why: 'no source named' };
  for (const id of finding.cites) {
    const s = sources[id];
    if (!s) return { ok: false, why: `source ${id} does not exist` };
    if (!s.url.startsWith('https://u.ae/')) return { ok: false, why: `source ${id} is not on the official portal` };
    const age = days(s.readAt, today);
    if (age > MAX_SOURCE_AGE_DAYS) return { ok: false, why: `source ${id} was read ${age} days ago` };
  }
  return { ok: true };
}
export function createAgent({ sources, checks = CHECKS, now = () => new Date().toISOString() }) {
  const s = { state: 'NEW', facts: {}, from: {}, unknown: [], plan: [], findings: [], refused: [], questions: [], suggested: {}, log: [], approval: null };
  const log = (step, detail) => s.log.push({ at: now(), step, detail });
  function run() {
    s.findings = []; s.refused = []; s.questions = [];
    s.plan = 'setup' in s.facts ? checks.filter((c) => c.when(s.facts)).map((c) => c.id) : [];
    if (!s.plan.length) { s.questions = s.unknown.includes('setup') ? [] : [{ fact: 'setup', ...FACTS.setup, hint: s.suggested.setup }]; log('plan', 'The place of set-up decides which rules apply, so I ask that first.'); s.state = s.questions.length ? 'ASKING' : 'STOPPED'; if (s.state === 'STOPPED') log('stop', 'Without the place of set-up I cannot choose the rules. A person must help.'); return s; }
    log('plan', `${s.plan.length} of ${checks.length} checks apply: ${s.plan.join(', ')}`);
    const ask = new Set();
    for (const c of checks.filter((x) => s.plan.includes(x.id))) {
      const missing = c.needs.filter((k) => !(k in s.facts));
      const never = missing.filter((k) => s.unknown.includes(k));
      if (never.length) { s.findings.push({ check: c.id, title: c.title, status: 'UNKNOWN', text: `Not checked: you do not know ${never.join(' and ')} yet.`, cites: [] }); log('skip', `${c.id}: ${never.join(', ')} unknown`); continue; }
      if (missing.length) { missing.forEach((k) => ask.add(k)); log('wait', `${c.id} needs ${missing.join(', ')}`); continue; }
      const r = { check: c.id, title: c.title, ...c.run(s.facts) }; const v = verify(r, sources, now());
      if (v.ok) { s.findings.push(r); log('check', `${c.id}: ${r.status}, ${r.cites.length} source${r.cites.length > 1 ? 's' : ''} verified`); }
      else { s.refused.push({ check: c.id, title: c.title, why: v.why }); log('refuse', `${c.id}: ${v.why}`); }
    }
    s.questions = [...ask].map((k) => ({ fact: k, ...FACTS[k], hint: s.suggested[k] }));
    s.state = s.questions.length ? 'ASKING' : 'AWAITING_APPROVAL';
    log(s.state === 'ASKING' ? 'ask' : 'approval', s.state === 'ASKING' ? `${s.questions.length} facts missing` : 'Draft is ready. A person must read and approve it.');
    return s;
  }
  return {
    state: s,
    start(goal) { const r = readFacts(goal); s.goal = goal; Object.assign(s.facts, r.facts); Object.assign(s.from, r.from); log('understand', `Read ${Object.keys(r.facts).length} facts from your words: ${Object.keys(r.facts).join(', ') || 'none'}`); return run(); },
    // What the AI reader found is only a hint on a question. It never becomes a fact until the person answers.
    suggest(list) {
      for (const h of list) if (!(h.fact in s.facts) && FACTS[h.fact] && s.goal?.includes(h.quote)) { s.suggested[h.fact] = { value: h.value, quote: h.quote }; log('suggest', `${h.fact}: ${h.value}, from your words "${h.quote}"`); }
      if (!list.length) log('suggest', 'The AI reader found nothing it was sure about.');
      return run();
    },
    note(step, detail) { log(step, detail); return s; },
    answer(fact, value) {
      if (!(fact in FACTS)) throw new Error(`unknown fact ${fact}`);
      const t = FACTS[fact].type; s.approval = null;
      if (value === null) { delete s.facts[fact]; if (!s.unknown.includes(fact)) s.unknown.push(fact); log('answer', `${fact}: not known`); return run(); }
      if (t === 'number' && !(Number.isFinite(value) && value >= 0)) throw new Error(`${fact} must be a number, zero or more`);
      if (t === 'yesno' && typeof value !== 'boolean') throw new Error(`${fact} must be yes or no`);
      if (t === 'choice' && !FACTS[fact].options.includes(value)) throw new Error(`${fact} must be one of ${FACTS[fact].options.join(', ')}`);
      if (t === 'text' && !String(value).trim()) throw new Error(`${fact} is empty`);
      s.unknown = s.unknown.filter((k) => k !== fact); s.facts[fact] = value; const h = s.suggested[fact]; s.from[fact] = h && h.value === value ? `your answer, suggested by the AI reader from: ${h.quote}` : 'your answer'; log('answer', `${fact}: ${value}`); return run();
    },
    approve(name) { if (s.state !== 'AWAITING_APPROVAL') throw new Error('nothing to approve'); if (!name?.trim()) throw new Error('a person must give a name'); s.approval = { by: name.trim(), at: now() }; s.state = 'APPROVED'; log('approved', `by ${name.trim()}`); return s; },
    dossier() {
      if (s.state !== 'APPROVED') throw new Error('not approved: the dossier stays closed');
      const used = [...new Set(s.findings.flatMap((f) => f.cites))];
      return { notice: 'Not tax or legal advice; rules not yet checked by an expert. Information from official pages.', goal: s.goal, facts: s.facts, factsFrom: s.from, findings: s.findings, refused: s.refused, sources: used.map((id) => sources[id]), approval: s.approval, log: s.log };
    },
  };
}
