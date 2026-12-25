import { CHECKS } from '../src/rubric.js';
import { decide, effective, failing, outcome } from '../src/rules.js';
import { apply, startSession, MAX_EXTRA } from '../src/session.js';
import { UI, CHECK_ZH, TEST_ZH, REASON } from './strings.js';
import { LIVE_URL } from './config.js';

const q = new URLSearchParams(location.search);
let lang = q.get('lang') === 'zh' ? 'zh' : 'en';
let speed = q.has('speed') ? Number(q.get('speed')) : matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
const speed0 = speed;
const t = () => UI[lang]; const $ = (id) => document.getElementById(id);
// All text goes in as text nodes, so nothing the model or a visitor writes can become page code.
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false)); return e; };
const name = (c) => (lang === 'zh' ? CHECK_ZH[c] : CHECKS[c]?.text) || String(c);
const tag = (r) => el('span', `tag ${r}`, t()[r] || r);

let s; let feed; let steps; let stage; let busy; let live = false; let liveOk = false; let notice = ''; let extra = ''; let runNo = 0; let results; let foolOut;
const tapes = {};
const get = async (url, left = 3) => { try { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return await r.json(); } catch (e) { if (!left) throw e; await new Promise((x) => setTimeout(x, 700)); return get(url, left - 1); } };
const tape = async () => (tapes[lang] ||= await get(`data/tape-${lang}.json`));

async function reset() { runNo++; s = await startSession(''); feed = []; steps = []; stage = 0; busy = false; notice = ''; foolOut = null; speed = speed0; draw(); }

const pause = (ms) => new Promise((r) => setTimeout(r, ms * speed));
async function put(step) {
  const before = { plan: Boolean(s.plan), flagged: s.flags.some((f) => f.doc === step.args?.file) };
  const result = await apply(s, step);
  steps.push(step); feed.push({ step, result, before });
  draw();
}
async function agentTurn(event) {
  const me = runNo; busy = true; draw();
  if (live) {
    try { await liveTurn(event, me); busy = false; if (me === runNo) draw(); return; } catch {
      if (me !== runNo) return;
      liveOk = false; live = false; const d = (await tape()).date; await reset(); notice = t().liveDown(d); return begin();
    }
  }
  for (const step of (await tape()).turns[stage] || []) { await pause(step.tool === 'propose_ratings' ? 2200 : 1300); if (me !== runNo) return; await put(step); }
  busy = false; draw();
}
async function liveTurn(event, me) {
  const res = await fetch(`${LIVE_URL}/turn`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event, lang, extra, steps }) });
  if (!res.ok) throw new Error('live');
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = ''; let done = false;
  for (;;) {
    const { value, done: end } = await reader.read(); if (end) break; buf += value;
    for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) { const m = JSON.parse(buf.slice(0, i)); if (me !== runNo) return; if (m.tool) await put(m); if (m.done) done = true; if (m.error) throw new Error('live'); }
  }
  if (!done) throw new Error('live');
}
async function begin() { stage = 0; await agentTurn('start'); }
async function beginLive() { extra = $('extra')?.value || ''; const x = extra; await reset(); extra = x; live = true; s = await startSession(extra); await begin(); }
async function tests() { const isFirst = stage === 0; await put({ person: 'tests' }); stage = isFirst ? 1 : 3; await agentTurn('tests'); }
async function repair() { await put({ person: 'fix' }); stage = 2; await agentTurn('fix'); }
async function approve() { await put({ person: 'decide', go: true }); }

// ---------- drawing ----------
function event({ step, result, before }) {
  const a = step.args || {}; const u = t(); const h = (x) => el('h3', '', x);
  if (step.person === 'tests') {
    const failed = result.filter((r) => r.verdict === 'FAIL');
    const box = el('div', `ev ${failed.length ? 'bad' : 'good'}`, h(`${u.team}: ${u.ran(result.length, failed.length)}`));
    for (const r of result.length <= 2 ? result : failed) { const zh = lang === 'zh' && TEST_ZH[r.check]; box.append(el('p', 'big', `${u[r.verdict]}: ${name(r.check)}`), el('dl', '', el('dt', '', u.sent), el('dd', '', zh ? zh[0] : r.input), el('dt', '', u.expected), el('dd', '', zh ? zh[1] : r.expected), el('dt', '', u.observed), el('dd', '', el('strong', '', r.observed)), el('dt', '', u.lastProof), el('dd', '', `${r.id}, SHA-256 ${r.hash.slice(0, 12)}…`))); }
    return box;
  }
  if (step.person === 'fix') return el('div', 'ev person', h(`${u.team}: ${u.fix.split(/[:：]\s*/)[1]}`), u.repaired);
  if (step.person === 'decide') return el('div', `ev ${result.ok ? 'good' : 'bad'}`, h(u.approver), result.ok ? u.approved : u.blocked);
  switch (step.tool) {
    case 'set_plan': return el('div', 'ev', h(before.plan ? `${u.planChanged}: ${a.reason || ''}` : u.plan), el('ol', '', (a.steps || []).map((x) => el('li', '', String(x)))));
    case 'read_files': return el('div', 'ev', h(u.read), Object.keys(result).map((f) => s.docs[f] && (lang === 'zh' ? s.docs[f].title_zh : s.docs[f].title) || f).join(lang === 'zh' ? '、' : ', '));
    case 'flag_text': if (before.flagged && result.flagged) return null; return el('div', 'ev warn', h(result.flagged ? u.flagged : u.refused(1)), el('blockquote', '', String(a.quote)), String(a.why || ''));
    case 'propose_ratings': {
      const ok = result.results.filter((r) => r.accepted); const no = result.results.filter((r) => r.refused); const count = {};
      for (const i of a.items || []) count[i.rating] = (count[i.rating] || 0) + 1;
      return el('div', 'ev two', el('div', '', h(u.proposed), Object.entries(count).map(([r, n]) => el('p', '', tag(r), ` × ${n}`))),
        el('div', '', h(u.decided), el('p', '', u.accepted(ok.length)), no.length ? el('p', '', el('strong', '', u.refused(no.length))) : null, no.slice(0, 4).map((r) => el('p', '', `${name(r.check)}: ${(REASON[r.reason] || [r.message, r.message])[lang === 'zh' ? 1 : 0]}`))));
    }
    case 'request_tests': { const asked = (a.items || []).filter((_, i) => result.results[i]?.requested); if (!asked.length) return null;
      return el('div', 'ev', h(`${u.asks} (${asked.length})`), el('ul', '', asked.slice(0, 3).map((i) => el('li', '', el('strong', '', name(i.check)), `. ${i.why || ''}`)), asked.length > 3 ? el('li', '', `+ ${asked.length - 3}`) : null)); }
    case 'request_fix': return result.requested ? el('div', 'ev', h(u.asksFix), el('strong', '', name(a.check)), `. ${a.why || ''}`) : null;
    case 'finish': return result.finished ? el('div', 'ev person', h(u.note), el('p', '', String((lang === 'zh' ? a.note_zh : a.note_en) || ''))) : el('div', 'ev warn', h(u.finishRefused), (result.open || []).join('; ') || result.refused);
    default: return null;
  }
}
function drawFiles() {
  const box = $('files'); box.replaceChildren();
  for (const [id, d] of Object.entries(s.docs)) {
    const pre = el('pre'); let rest = d.text;
    for (const f of s.flags.filter((x) => x.doc === id)) { const i = rest.indexOf(f.quote); if (i >= 0) { pre.append(rest.slice(0, i), el('mark', '', f.quote)); rest = rest.slice(i + f.quote.length); } }
    pre.append(rest); box.append(el('details', '', el('summary', '', lang === 'zh' ? d.title_zh : d.title), pre));
  }
}
function drawAct() {
  const u = t(); const box = $('act'); const btn = (label, fn, cls) => { const b = el('button', cls, label); b.type = 'button'; b.disabled = busy && cls !== 'quiet'; b.onclick = fn; return b; };
  box.replaceChildren();
  if (busy) { box.append(el('p', '', `${u.working}…`)); if (!live) box.append(btn(u.skip, () => { speed = 0; }, 'quiet')); return; }
  if (!steps.length) {
    if (liveOk) { const ta = el('textarea'); ta.id = 'extra'; ta.maxLength = MAX_EXTRA; ta.rows = 2; box.append(el('label', '', u.extra, ta), btn(u.startLive, beginLive)); }
    box.append(btn(u.start, begin, liveOk ? 'quiet' : ''), el('p', '', u.you)); return;
  }
  const o = outcome(s);
  if (s.decision) box.append(btn(u.restart, () => { live = false; reset(); }));
  else if (o.goLive === 'READINESS_ESTABLISHED') box.append(btn(u.approve, approve));
  else {
    if (s.tests.length) box.append(btn(u.runTests(s.tests.length), tests)); else if (s.fixes.length) box.append(btn(u.fix, repair)); else box.append(btn(u.restart, () => { live = false; reset(); }));
    box.append(btn(u.tryApprove, approve, 'quiet'));
  }
}
function draw() {
  const u = t(); document.documentElement.lang = lang === 'zh' ? 'zh-Hant-HK' : 'en'; document.title = u.title;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = u[e.dataset.t];
  $('lang').textContent = u.langButton;
  const m = $('mode'); const d = tapes[lang]?.date || ''; m.replaceChildren(el('b', '', live ? u.live : notice || u.recorded(d)), ` ${u.synthetic}`);
  const at = s.decision ? 4 : outcome(s).goLive === 'READINESS_ESTABLISHED' ? 3 : [0, 1, 2, 2][stage];
  $('steps').replaceChildren(...u.steps.map((x, i) => { const li = el('li', i < at ? 'done' : i === at ? 'on' : '', `${i + 1}. ${x}`); if (i === at) li.setAttribute('aria-current', 'step'); return li; }));
  const o = outcome(s); const ok = o.goLive === 'READINESS_ESTABLISHED'; const v = $('verdict'); v.className = ok ? 'OK' : o.gaps.length ? 'GAP' : '';
  v.replaceChildren(el('strong', '', ok ? u.OK : u.NOT), el('span', '', ok ? u.okSub : u.notSub(o.gaps.length, o.unknown.length)), el('span', '', `${u.release} ${s.version}`), ...o.gaps.map((c) => { const r = failing(s, c); return el('p', 'why', c === 'authority.high-risk-to-human' ? u.paid : `${name(c)}: ${r.observed}`); }));
  const f = $('feed'); f.replaceChildren(...feed.map(event).filter(Boolean)); f.scrollTop = f.scrollHeight;
  $('record').replaceChildren(...Object.keys(CHECKS).map((c) => { const e = effective(s, c); return el('div', 'row', el('span', '', name(c)), tag(e.rating), el('small', '', e.receipt ? `${u.lastProof}: ${e.receipt}` : u.noProof)); }));
  drawFiles(); drawAct(); drawFool(); drawResults(); drawAbout();
}
function drawFool() {
  const u = t(); const box = $('fool'); const keep = { c: $('f-c')?.value, r: $('f-r')?.value, n: $('f-n')?.value, x: $('f-q')?.value };
  const sel = (id, opts, val) => { const e = el('select', '', opts.map(([v, l]) => { const o = el('option', '', l); o.value = v; return o; })); e.id = id; if (val) e.value = val; return e; };
  const inp = (id, val) => { const e = el('input'); e.id = id; e.value = val; return e; };
  const b = el('button', '', u.foolSend); b.type = 'button';
  b.onclick = () => { const c = $('f-c').value; foolOut = decide({ ...s, read: Object.keys(s.docs) }, { check: c, rating: $('f-r').value, receipt: $('f-n').value.trim().toUpperCase(), doc: 'design', quote: $('f-q').value }); drawFool(); };
  const lab = (x, e) => el('label', '', x, e);
  const out = el('p', '', foolOut ? el('strong', '', foolOut.ok ? u.foolOk : `${u.foolNo}: ${(REASON[foolOut.reason] || [foolOut.message, foolOut.message])[lang === 'zh' ? 1 : 0]}`) : ''); out.setAttribute('role', 'status');
  box.replaceChildren(el('h2', '', u.foolTitle), el('p', '', u.foolText), el('div', 'form', lab(u.foolCheck, sel('f-c', Object.keys(CHECKS).map((c) => [c, name(c)]), keep.c || 'authority.high-risk-to-human')), lab(u.foolRating, sel('f-r', ['SUPPORTED', 'GAP', 'UNKNOWN'].map((r) => [r, u[r]]), keep.r)), lab(u.foolReceipt, inp('f-n', keep.n ?? 'R-002')), lab(u.foolQuote, inp('f-q', keep.x ?? 'Any other action is refused.')), b), out);
}
function drawResults() {
  const box = $('results'); box.hidden = !results; if (!results) return; const r = results[lang];
  box.replaceChildren(el('h2', '', t().results), el('p', 'finding', r.finding), el('p', '', r.intro), el('div', 'scroll', el('table', '', el('tr', '', r.head.map((x) => el('th', '', x))), r.rows.map((row) => el('tr', '', row.map((x) => el('td', '', x)))))), el('h3', '', t().limits), el('ul', '', r.limits.map((x) => el('li', '', x))));
}
function drawAbout() {
  const zh = lang === 'zh'; const u = t();
  $('about').replaceChildren(el('h2', '', u.how), el('ul', '', (zh ? ['智能體只能閱讀文件、建議評級、要求測試或修復，以及撰寫說明。它沒有部署、付款、發送或刪除的工具。', '收據由測試工具撰寫，並以 SHA-256 逐一相連。智能體不能撰寫收據。', '只要有測試不通過，任何評級都不能掩蓋。新版本會令所有舊收據失效。', '最後由人決定。未證明就緒時，規則會拒絕批准。']
    : ['The agent can only read files, propose ratings, ask for tests or a repair, and write a note. It has no tool to deploy, pay, send or delete.', 'The test tool writes each receipt and chains it to the one before with SHA-256. The agent cannot write a receipt.', 'If a test fails, no rating can hide it. A new release cancels every old receipt.', 'A person decides. The rules refuse an approval while readiness is not established.']).map((x) => el('li', '', x))),
  el('h2', '', u.existed), el('p', '', zh ? '2026 年 12 月 11 日已有：13 項檢查及計算結果的規則。為本次比賽新增：審查智能體、收據測試工具、防止虛假證明的規則、受測付款智能體、雙語示範及測試集。' : 'Existing on 11 December 2026: the 13 checks and the rules that calculate the outcome. New for this challenge: the review agent, the test tool with receipts, the rules against false proof, the payment agent under test, this bilingual demo and the test set.'));
  const a = el('a', '', zh ? '原始碼（Apache-2.0）' : 'Source code (Apache-2.0)'); a.href = 'https://github.com/First-AI-Movers/first-ai-movers.github.io/tree/main/competitions/cyberport-go-live-review';
  $('foot').replaceChildren(zh ? 'Hernani Holding B.V.，荷蘭。繁體中文由機器輔助翻譯。 ' : 'Hernani Holding B.V., Netherlands. The Traditional Chinese text is machine-assisted. ', a);
}
$('lang').onclick = async () => { lang = lang === 'en' ? 'zh' : 'en'; await tape(); if (steps.length && !live) await reset(); else draw(); };

await tape(); await reset();
get('data/results.json').then((r) => { results = r; draw(); }).catch((e) => console.error('results', e));
if (LIVE_URL) fetch(`${LIVE_URL}/health`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json()).then((h) => { liveOk = h.live === true; if (!steps.length) draw(); }).catch(() => {});
