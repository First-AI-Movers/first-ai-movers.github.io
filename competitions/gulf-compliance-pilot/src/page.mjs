import { createAgent } from './agent.mjs';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const SAMPLE = 'We are a software company from the Netherlands. We want a mainland company in Dubai, selling accounting software. We expect sales of AED 900,000 and a profit of AED 500,000. We want to bid for tenders and hire 3 people.';
const FREE = 'We are a Dutch firm. We repair cars. I want a normal Dubai city licence for my car repair garage. Public sector work with the federal ministries is our main goal. We expect to turn over about 2.4 million dirhams a year and keep roughly 300 thousand of it as profit. We will take on twelve staff.';
const TAG = { OK: 'Nothing to do', ACTION: 'You must do this', OPTION: 'Your choice', EXPERT: 'A person must decide', UNKNOWN: 'Not checked' };
// The buttons stay off until the sources are here, so no early click is lost.
const sources = await fetch(new URL('../data/sources.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { $('ready').textContent = 'The official sources could not load. Reload the page to try again.'; return null; });
let agent, sample = false;
$('sample').onclick = () => { $('text').value = SAMPLE; sample = true; $('text').focus(); };
$('sample2').onclick = () => { $('text').value = FREE; sample = true; $('text').focus(); };
$('text').oninput = () => { sample = false; };
let worker, turn = 0;
$('goal').onsubmit = (e) => {
  e.preventDefault(); const me = ++turn; agent = createAgent({ sources }); const text = $('text').value.trim(); agent.start(text); $('s-ai').hidden = true;
  if (!$('ai').checked) return show(true);
  const go = (step, detail) => { if (me !== turn) return; turn++; $('s-ai').hidden = true; if (step) agent.note(step, detail); show(true); };
  for (const id of ['s-ask', 's-find', 's-ok', 's-log']) $(id).hidden = true;
  $('s-ai').hidden = false; $('ai-p').textContent = 'Getting the AI reader. The first time it downloads about 90 MB.'; $('h-ai').focus();
  $('skip').onclick = () => { worker?.terminate(); worker = null; go('suggest', 'You went on without the AI reader.'); };
  worker ??= new Worker(new URL('./ai-worker.mjs', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { if (me !== turn) return; if ('progress' in data) $('ai-p').textContent = data.progress < 100 ? `Getting the AI reader: ${data.progress}%` : 'Reading your text.'; else if (data.failed) { worker.terminate(); worker = null; go('suggest', `The AI reader could not start, so I went on without it: ${data.failed}`); } else { agent.suggest(data.done); go(); } };
  worker.onerror = () => { worker = null; go('suggest', 'The AI reader could not start, so I went on without it.'); };
  worker.postMessage({ text, known: { ...agent.state.facts } });
};
function field(q) {
  const id = 'q-' + q.fact, label = el('label', { htmlFor: id, textContent: q.ask });
  const opts = q.type === 'choice' ? q.options : q.type === 'yesno' ? ['yes', 'no'] : null;
  const input = opts ? el('select', { id }, el('option', { value: '', textContent: 'Choose' }), ...opts.map((o) => el('option', { value: o, textContent: o }))) : el('input', { id, type: q.type === 'number' ? 'number' : 'text', min: 0, step: 'any' });
  if (!q.hint) return el('div', { className: 'q' }, label, input);
  input.value = q.hint.value === true ? 'yes' : q.hint.value === false ? 'no' : q.hint.value; input.setAttribute('aria-describedby', id + '-h');
  return el('div', { className: 'q' }, label, input, el('p', { className: 'note hint', id: id + '-h', textContent: `The AI reader suggests this because you wrote: “${q.hint.quote}” Change it if it is wrong.` }));
}
function show(moved) {
  const s = agent.state;
  $('s-ask').hidden = !s.questions.length; $('ask').replaceChildren();
  if (s.questions.length) {
    const err = el('p', { className: 'err', role: 'alert' }), form = el('form', {}, ...s.questions.map(field), el('p', { className: 'note', textContent: 'Leave a field empty if you do not know. The agent then marks that check as not done.' }), err, el('div', { className: 'row' }, el('button', { textContent: 'Continue' })));
    form.onsubmit = (e) => { e.preventDefault(); try { for (const q of [...s.questions]) { const v = $('q-' + q.fact).value.trim(); agent.answer(q.fact, v === '' ? null : q.type === 'number' ? Number(v) : q.type === 'yesno' ? v === 'yes' : v); } show(true); } catch (x) { err.textContent = x.message; } };
    $('ask').append(form);
  }
  $('s-find').hidden = !s.findings.length && !s.refused.length && s.state !== 'STOPPED';
  $('read').textContent = `${sample ? 'Sample data, not a real company. ' : ''}${s.state === 'STOPPED' ? 'The agent stopped. It cannot choose the rules without the place of set-up. Ask a business set-up adviser.' : `${s.findings.length} of ${s.plan.length} checks shown.`}`;
  $('find').replaceChildren(...s.findings.map((f) => el('article', { className: 'f' }, el('h3', { textContent: f.title }), el('p', { className: 'tag ' + f.status, textContent: TAG[f.status] }), el('p', { textContent: f.text }), ...f.cites.map((id) => { const c = sources[id]; return el('blockquote', { className: 'src' }, `“${c.quote}” `, el('a', { href: c.url, target: '_blank', rel: 'noopener', textContent: c.title }), `, u.ae. Page updated ${c.pageUpdated}, read ${c.readAt.slice(0, 10)}.`); }))),
    ...s.refused.map((r) => el('article', { className: 'f' }, el('h3', { textContent: r.title }), el('p', { className: 'tag REFUSED', textContent: 'Refused by the source check' }), el('p', { textContent: `The agent will not show this result: ${r.why}.` }))));
  $('s-ok').hidden = !['AWAITING_APPROVAL', 'APPROVED'].includes(s.state); $('ok').replaceChildren();
  if (s.state === 'AWAITING_APPROVAL') {
    const form = el('form', {}, el('p', { textContent: 'Read the results. The report stays closed until a person approves it.' }), el('label', { htmlFor: 'who', textContent: 'Your name' }), el('input', { id: 'who', required: true, autocomplete: 'name' }), el('div', { className: 'row' }, el('button', { textContent: 'Approve the report' })));
    form.onsubmit = (e) => { e.preventDefault(); agent.approve($('who').value); show(true); }; $('ok').append(form);
  } else if (s.state === 'APPROVED') {
    const b = el('button', { textContent: 'Download the report' });
    b.onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ sampleData: sample, ...agent.dossier() }, null, 2)], { type: 'application/json' })), download: 'dubai-readiness-report.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
    $('ok').append(el('p', { textContent: `Approved by ${s.approval.by}.` }), el('div', { className: 'row' }, b));
  }
  $('s-log').hidden = false; $('log').replaceChildren(...s.log.map((l) => el('li', { textContent: `${l.at.slice(11, 19)} ${l.step}: ${l.detail}` })));
  $('live').textContent = s.questions.length ? `${s.questions.length} questions` : s.state === 'APPROVED' ? 'Report approved' : 'Results ready';
  if (moved) (s.questions.length ? $('h-ask') : s.state === 'APPROVED' ? $('h-ok') : $('h-find')).focus();
}
if (sources) { for (const id of ['go', 'sample', 'sample2']) $(id).disabled = false; $('ready').textContent = ''; }
