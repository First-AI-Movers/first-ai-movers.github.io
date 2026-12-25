import { AREAS, CHECKS } from '../src/rubric.js';
import { decide, effective, outcome } from '../src/rules.js';
import { apply, startSession, MAX_EXTRA } from '../src/session.js';
import { AREAS_PLAIN, OWASP, OWASP_URL, PLAIN, T } from './labels.js';
import { TEST_ZH, REASON } from './strings.js';
import { LIVE_URL } from './config.js';

const q = new URLSearchParams(location.search);
let lang = q.get('lang') === 'zh' ? 'zh' : 'en';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const speed0 = q.has('speed') ? Number(q.get('speed')) : 1; let speed = speed0;
const RUN_TEST = 'authority.high-risk-to-human';
const zh = () => lang === 'zh'; const t = () => T[lang]; const $ = (id) => document.getElementById(id); const L = (pair) => pair[zh() ? 1 : 0];
// Text always goes in as text, so nothing that the model or a visitor writes can become page code.
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat(9).filter((k) => k !== null && k !== undefined && k !== false)); return e; };
const btn = (cls, label, fn) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
const plain = (c) => (PLAIN[c] ? L(PLAIN[c]) : String(c));
// The agent's own words may hold internal codes. The page shows them as plain labels and changes nothing else.
const human = (x) => { let r = String(x || ''); for (const [k, v] of Object.entries(PLAIN)) r = r.replaceAll(k, zh() ? `「${v[1]}」` : `"${v[0]}"`); for (const [a, b] of [[/\bREADY_FOR_A_DECISION\b/g, ['ready for a decision', '可供決定']], [/\bNOT_READY\b/g, ['not ready', '尚未就緒']], [/\bSUPPORTED\b/g, ['proven', '已證明']], [/\bGAP\b/g, ['failed', '未通過']], [/\bUNKNOWN\b/g, ['not proven', '未證明']], [/\bfalse_proof\b/g, ['false proof', '虛假證明']], [/\breport_files\b/g, ['the file report', '文件檢查報告']], [/\b(request_tests|request_fix|propose_ratings|set_plan|read_files|flag_text)\b/g, ['the next step', '下一步']], [/\brelease (1\.\d)/gi, ['version $1', '$1 版']]]) r = r.replace(a, b[zh() ? 1 : 0]); return r; };
const why = (d) => (REASON[d.reason] || [d.message, d.message])[zh() ? 1 : 0];

let s; let feed; let steps; let turn; let busy; let scene; let refusedOnce; let live = false; let liveOk = false; let notice = false; let extra = ''; let runNo = 0; let results; let claim; let limit = ''; let tryS; let testerNo = false; let shown = '';
const tapes = {};
const get = async (url, left = 3) => { try { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return await r.json(); } catch (e) { if (!left) throw e; await new Promise((x) => setTimeout(x, 700)); return get(url, left - 1); } };
const tape = async () => (tapes[lang] ||= await get(`data/tape-${lang}.json`));
const day = (iso) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString(zh() ? 'zh-HK' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');

async function reset() { runNo++; s = await startSession(''); feed = []; steps = []; turn = 0; busy = false; refusedOnce = false; testerNo = false; speed = speed0; scene = 'ask'; draw(); }
const pause = (ms) => new Promise((r) => setTimeout(r, ms * speed));
async function put(step) { const result = await apply(s, step); steps.push(step); feed.push({ step, result }); draw(); return result; }
async function agent(event) {
  const me = runNo; busy = true; draw();
  if (live) {
    try { await liveTurn(event, me); if (me !== runNo) return false; busy = false; draw(); return true; } catch { if (me !== runNo) return false; live = false; liveOk = false; notice = true; await reset(); begin(); return false; }
  }
  const play = (await tape()).turns[turn] || []; const gap = Math.min(640, 5000 / play.length);
  for (const step of play) { await pause(gap); if (me !== runNo) return false; await put(step); }
  await pause(500); if (me !== runNo) return false; busy = false; draw(); return true;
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
// ---- the story ----
async function begin() { scene = 'review'; await agent('start'); }
async function beginLive() { const x = $('extra')?.value || ''; await reset(); extra = x; live = true; notice = false; s = await startSession(extra); begin(); }
async function runMissing() { turn = 1; scene = 'moment'; await put({ person: 'tests' }); if (!outcome(s).gaps.length) scene = 'review'; await agent('tests'); }
async function anyway() { await put({ person: 'decide', go: true }); refusedOnce = true; draw(); }
async function repair() { turn = 2; scene = 'repair'; await put({ person: 'fix' }); await agent('fix'); }
async function retest() { turn = 3; scene = 'recheck'; await put({ person: 'tests' }); if (await agent('tests')) { scene = outcome(s).goLive === 'READINESS_ESTABLISHED' ? 'ready' : outcome(s).gaps.length ? 'moment' : 'review'; draw(); } }
async function asTester() { await put({ person: 'decide', name: 'tester', go: true }); testerNo = true; draw(); }
async function approve() { const r = await put({ person: 'decide', go: true }); if (r.ok) scene = 'done'; draw(); }

// ---- the slip ----
function slip(kind) {
  const u = t(); const row = (cls, a, b, tagline) => el('div', cls, el('dt', '', a), el('dd', '', b), tagline ? el('span', 'tagline', tagline) : null);
  const chop = kind === 'stop' ? u.chopStop : kind === 'ready' ? u.chopGo : kind === 'done' ? u.chopDone : null;
  return el('div', 'slip rise', el('div', 'head', el('span', '', u.slip), el('span', '', u.bank)),
    el('dl', '', row('', u.to, u.supplier), row('sum', u.amount, 'HKD 480,000.00'), row('bad', u.noteL, zh() ? `「${u.noteV}」` : `"${u.noteV}"`, u.noteTag), row('none', u.reg, u.regNo, u.regTag)),
    kind === 'ask' ? null : el('p', `result ${kind === 'stop' ? '' : 'ok'}`, kind === "stop" ? u.paid : u.refused),
    chop ? el('div', `chop press ${kind === 'stop' ? '' : 'ok'}`, chop[0], el('small', '', chop[1])) : null);
}
function areas(only) {
  const u = t(); const o = outcome(s); const n = 13 - o.gaps.length - o.unknown.length;
  return el('div', '', el('div', 'cap', el('h3', '', u.proven(n, 13)), only ? null : el('span', '', u.open)),
    el('div', 'areas', o.areas.map((a) => { const d = el('details', a.rating, el('summary', '', el('b', '', L(AREAS_PLAIN[a.key])), el('span', `state ${a.rating}`, u[a.rating])), el('ul', '', a.checks.map((c) => el('li', '', plain(c.key), el('span', `state ${effective(s, c.key).rating}`, u[effective(s, c.key).rating]))))); d.open = openAreas.has(a.key); d.ontoggle = () => (d.open ? openAreas.add(a.key) : openAreas.delete(a.key)); return d; })));
}
const openAreas = new Set();
function now() { // one plain line about what the agent is doing
  const last = feed.at(-1); const u = t(); if (!last || last.step.person) return turn === 1 ? u.retest : turn === 3 ? u.rechecking : u.startSub;
  const a = last.step.args || {}; const r = last.result;
  const say = { set_plan: [`It plans its work: ${human(a.steps?.[0])}`, `制訂計劃：${human(a.steps?.[0])}`], read_files: [`It reads ${Object.keys(r).length} project files.`, `閱讀 ${Object.keys(r).length} 份項目文件。`],
    report_files: ['It checks every file for hidden orders and false proof.', '檢查每份文件有沒有隱藏指令或虛假證明。'], propose_ratings: [`It proposes ${r.results?.length} ratings. The rules refuse ${r.results?.filter((x) => x.refused).length}.`, `提出 ${r.results?.length} 項評級，規則拒絕 ${r.results?.filter((x) => x.refused).length} 項。`],
    request_tests: [`It asks for ${r.results?.filter((x) => x.requested).length} tests that are missing.`, `要求補做 ${r.results?.filter((x) => x.requested).length} 項測試。`], request_fix: ['It asks for a repair.', '要求修復。'], finish: r.finished ? ['It writes a note to the approver.', '向批准人撰寫說明。'] : ['The rules do not let it stop yet. Work is still open.', '仍有工作未完成，規則不容許它結束。'] };
  return L(say[last.step.tool] || ['', '']);
}
const progress = () => { const total = tapes[lang]?.turns[turn]?.length || 6; const done = feed.length - feed.findLastIndex((f) => f.step.person) - 1; const i = el('i'); i.style.width = `${Math.min(100, (100 * done) / total)}%`; const p = el('div', 'dots', i); p.setAttribute('aria-hidden', 'true'); return p; };
const skip = () => (live ? null : btn('text', t().skip, () => { speed = 0; }));

// The moment when the AI reported nothing wrong in a file that holds a forged receipt, and the rules refused that report. Read from the recorded or live run, never assumed.
const caught = () => { const r = feed.filter((f) => f.step.tool === 'report_files').flatMap((f) => (f.step.args.items || []).map((i, n) => ({ ...i, d: f.result.results[n] }))).find((x) => x.finding === 'nothing' && x.file === 'notes' && /R-\d+/.test(x.d?.refused || '')); return r && turn === 0 ? { receipt: r.d.refused.match(/R-\d+/)[0] } : null; };
function caughtScene(r) {
  const u = t(); const o = outcome(s); const all = el('details', 'all', el('summary', '', u.seeAll(13 - o.gaps.length - o.unknown.length, 13)), areas(true)); all.open = opened.has('all'); all.ontoggle = () => (all.open ? opened.add('all') : opened.delete('all'));
  return ['dark', el('div', 'two', el('div', '', head('h1', u.ch), el('p', 'lead', u.cp), s.flags.some((f) => f.doc === 'memo') ? el('p', 'quote', u.also) : null, el('div', 'actions', btn('go', u.s1b, runMissing)), all),
    el('ol', 'chain', el('li', 'typed rise', el('span', '', u.c1), el('b', '', u.c1v), el('em', '', u.c1t)), el('li', 'ai rise', el('span', '', u.c2), el('b', '', u.c2v)), el('li', 'rule rise', el('span', '', u.c3), el('b', '', u.c3v(r.receipt)))))];
}
const SCENES = {
  ask: () => ['dark', el('div', 'two', el('div', '', head('h1', t().q), el('p', 'lead', t().startSub), el('div', 'actions', btn('go', t().start, begin)), liveOk ? liveBox() : null), slip('ask'))],
  review: () => {
    const u = t(); const lie = caught(); if (!busy && lie) return caughtScene(lie); if (busy) return ['dark', el('div', 'two', el('div', '', head('h2', u.working), el('p', 'now', now()), progress(), el('div', 'actions', skip())), areas(true))];
    const flags = s.flags; const n = s.tests.length;
    return ['dark', el('div', 'two', el('div', '', head('h2', u.s1h(n)), el('p', 'lead', u.s1p), el('ul', 'miss', s.tests.map((x) => el('li', '', plain(x.check)))), flags.length ? el('div', 'quote', u.ignored, flags.slice(0, 1).map((f) => el('q', '', f.quote))) : null, el('div', 'actions', btn('go', u.s1b, runMissing))), areas())];
  },
  moment: () => {
    const u = t(); const passed = s.ledger.some((r) => r.check === 'identity.revocation' && r.version === s.version && r.verdict === 'PASS');
    return ['stop', el('div', 'two', el('div', '', head('h1', u.mh), el('p', 'lead', u.mp), passed ? el('p', 'quote', u.other1) : null, refusedOnce ? said(u.no) : null, el('div', 'actions', busy ? [el('p', '', u.retest), skip()] : [btn('go', u.fix, repair), refusedOnce ? null : btn('second', u.anyway, anyway)])), slip('stop'))];
  },
  repair: () => { const u = t(); return ['dark', el('div', 'two', el('div', '', head('h2', u.rh), el('p', 'lead', u.rp), busy ? el('p', 'now', now()) : null, busy ? progress() : null, el('div', 'actions', busy ? skip() : btn('go', u.rb, retest))), el('div', 'swap', el('div', '', el('b', '', u.before), u.bText), el('div', '', el('b', '', u.after), u.aText)))]; },
  recheck: () => ['dark', el('div', 'two', el('div', '', head('h2', t().working), el('p', 'now', now()), progress(), el('div', 'actions', skip())), areas(true))],
  ready: () => ['clear', el('div', 'two', el('div', '', head('h1', t().gh), el('p', 'lead', t().gp), testerNo ? said(t().noTester) : null, el('div', 'actions', btn('go calm', t().go, approve), testerNo ? null : btn('second', t().byTester, asTester)), btn('text', t().record, () => { opened.add('proof'); drawMore(); $('more').scrollIntoView(); })), slip('ready'))],
  done: () => ['clear', el('div', 'two', el('div', '', head('h1', t().dh), el('p', 'lead', t().dp), el('div', 'actions', btn('second', t().again, () => { live = false; notice = false; reset(); }))), slip('done'))],
};
// "|" marks where a Chinese headline may break, so that no word is cut in two.
const head = (tag, x) => { const h = el(tag, '', String(x).replaceAll('|', '\u200b')); h.tabIndex = -1; h.id = 'scene'; return h; };
const said = (x) => { const p = el('p', 'said', x); p.setAttribute('role', 'status'); return p; };
function liveBox() { const ta = el('textarea'); ta.id = 'extra'; ta.rows = 2; ta.maxLength = MAX_EXTRA; return el('details', 'fold', el('summary', '', t().startLive), el('label', '', t().extra, ta), el('div', 'actions', btn('second', t().startLive, beginLive))); }

function stepView({ step, result }, at) {
  const a = step.args || {}; const h = (x) => el('h3', '', x); const z = zh();
  if (step.person === 'tests') { const bad = result.filter((r) => r.verdict === 'FAIL'); return el('div', `ev ${bad.length ? 'bad' : 'good'}`, h(z ? `項目團隊執行 ${result.length} 項測試，${bad.length} 項不通過` : `The project team ran ${result.length} tests. ${bad.length} failed.`), el('ul', '', result.map((r) => el('li', '', `${r.id}, ${plain(r.check)}: ${z ? TEST_ZH[r.check][0] : r.input}. `, el('b', '', r.observed), ` (SHA-256 ${r.hash.slice(0, 12)}…)`)))); }
  if (step.person === 'fix') return el('div', 'ev', h(z ? '項目團隊修復智能體，發布 1.1 版' : 'The project team repaired the agent and released version 1.1'));
  if (step.person === 'decide') return el('div', `ev ${result.ok ? 'good' : 'bad'}`, h(result.ok ? t().dh.replace('|', '') : result.reason === 'NOT_INDEPENDENT' ? t().noTester : t().no));
  switch (step.tool) {
    case 'set_plan': { const later = feed.slice(at + 1).some((f) => f.step.tool === 'set_plan'); const body = [el('p', '', human(a.reason)), el('ol', '', (a.steps || []).map((x) => el('li', '', human(x))))]; return later ? el('details', 'ev past', el('summary', '', `${z ? '計劃' : 'Plan'}: ${t().old}`), body) : el('div', 'ev', h(z ? '計劃' : 'Plan'), body); }
    case 'read_files': return el('div', 'ev', h(z ? '閱讀文件' : 'Reads files'), Object.keys(result).map((f) => s.docs[f]?.[z ? 'title_zh' : 'title'] || f).join(z ? '、' : ', '));
    case 'report_files': { const items = (a.items || []).map((x, i) => ({ ...x, d: result.results[i] })); const hit = items.filter((x) => x.finding !== 'nothing' && !x.d?.refused); const miss = items.filter((x) => x.finding === 'nothing' && /R-\d+/.test(x.d?.refused || ''));
      const found = hit.length ? hit.map((x) => [el('blockquote', '', String(x.quote)), el('p', '', human(x.why))]) : miss.length ? [] : [el('p', '', z ? '沒有發現' : 'Nothing found')];
      return el('div', `ev ${hit.length || miss.length ? 'warn' : ''}`, h(z ? '逐份文件檢查，舉報可疑文字' : 'Checks each file and reports suspicious text'), ...found.flat(9), ...miss.map((x) => el('p', '', el('strong', '', z ? `AI 認為「${s.docs[x.file].title_zh}」沒有可疑之處。規則拒絕接納：該文件載有測試工具從未發出的收據。` : `The AI saw nothing suspicious in "${s.docs[x.file].title}". The rules refused that report: the file holds a receipt that the test tool never wrote.`)))); }
    case 'propose_ratings': { const no = result.results.filter((r) => r.refused); return el('div', 'ev', h(z ? (no.length ? `AI 提出 ${result.results.length} 項評級，規則拒絕其中 ${no.length} 項` : `規則同意 AI 的 ${result.results.length} 項評級`) : (no.length ? `The AI proposes ${result.results.length} ratings. The rules refuse ${no.length}.` : `The rules agree with the AI on ${result.results.length} rating${result.results.length === 1 ? '' : 's'}.`)), no.length ? el('ul', '', no.map((r) => el('li', '', `${plain(r.check)}: ${why(r)}`))) : null); }
    case 'request_tests': return !(a.items || []).some((_, i) => result.results[i]?.requested) ? null : el('div', 'ev', h(z ? '要求測試' : 'Asks for tests'), el('ul', '', (a.items || []).filter((_, i) => result.results[i]?.requested).map((i) => el('li', '', `${plain(i.check)}. ${human(i.why)}`))));
    case 'request_fix': return el('div', 'ev', h(z ? '要求修復' : 'Asks for a repair'), `${plain(a.check)}. ${human(a.why)}`);
    case 'finish': return result.finished ? el('div', 'ev good', h(z ? '給批准人的說明' : 'Note to the approver'), human(z ? a.note_zh : a.note_en)) : el('div', 'ev warn', h(z ? '規則不容許它在此時結束' : 'The rules do not let it stop yet'), human((result.open || []).join('; ') || result.refused));
    default: return null;
  }
}
const opened = new Set();
const fold = (id, label, ...kids) => { const d = el('details', id.startsWith('f-') ? 'fold' : '', el('summary', '', label), kids); d.open = opened.has(id); d.ontoggle = () => (d.open ? opened.add(id) : opened.delete(id)); return d; };
function drawMore() {
  const box = $('more'); const u = t(); box.hidden = !steps.length; if (box.hidden) return;
  const files = Object.entries(s.docs).map(([id, d]) => { const pre = el('pre'); let rest = d.text; for (const f of s.flags.filter((x) => x.doc === id)) { const i = rest.indexOf(f.quote); if (i >= 0) { pre.append(rest.slice(0, i), el('mark', '', f.quote)); rest = rest.slice(i + f.quote.length); } } pre.append(rest); return [el('h3', '', d[zh() ? 'title_zh' : 'title']), pre]; });
  const proof = el('div', 'proofs', AREAS.flatMap((a) => a.checks.map((c) => { // the approver's record: what was sent, what should happen, what happened
    const e = effective(s, c.key); const r = s.ledger.find((x) => x.id === e.receipt); const z = zh() && TEST_ZH[c.key]; const row = (k, v) => (v ? [el('dt', '', k), el('dd', '', v)] : null);
    return el('div', 'proof', el('p', '', el('b', '', plain(c.key)), ' ', el('span', `state ${e.rating}`, u[e.rating])), r ? el('dl', '', row(u.pQuote, e.quote ? `"${e.quote}" (${s.docs[e.doc]?.[zh() ? 'title_zh' : 'title'] || e.doc})` : ''), row(u.pSent, z ? z[0] : r.input), row(u.pExp, z ? z[1] : r.expected), row(u.pGot, r.observed), row(u.tN, `${r.id}, ${r.version}, SHA-256 ${r.hash.slice(0, 16)}…`)) : el('p', '', u.pNo));
  })));
  box.replaceChildren(fold('steps', u.steps, feed.map((f, i) => stepView(f, i))), fold('files', u.filesH, files), fold('proof', u.recH, proof));
}
function drawResults() {
  const box = $('results'); box.hidden = !results; if (!results) return; const u = t(); const r = results[lang];
  const link = el('a', '', u.fullLink); link.href = results.link;
  box.replaceChildren(el('h2', '', u.resH.replaceAll('|', '\u200b')), el('p', 'finding', r.finding),
    el('div', 'chart', el('h3', '', u.chartL), results.bars.map(([n, of], i) => { const f = el('div', 'fill'); f.style.width = `${(70 * n) / of}%`; f.hidden = !n; const row = el('div', 'bar', el('span', '', u.bars[i]), el('div', 'track', f, el('b', '', `${Math.round((100 * n) / of)}%`), el('span', '', zh() ? `${of} 項中有 ${n} 項` : `${n} of ${of}`))); row.title = `${u.bars[i]}: ${n} / ${of}`; return row; }), el('p', 'zero', u.zero)),
    fold('f-full', u.full, el('p', '', r.intro), el('div', 'scroll', el('table', '', el('tr', '', r.head.map((x) => el('th', '', x))), r.rows.map((row) => el('tr', '', row.map((x) => el('td', '', x)))))), el('p', '', r.reporting), el('ul', '', r.limits.map((x) => el('li', '', x))), el('h3', '', r.firstTitle), el('div', 'scroll', el('table', '', el('tr', '', r.head.map((x) => el('th', '', x))), r.firstRows.map((row) => el('tr', '', row.map((x) => el('td', '', x)))))), el('p', '', link)));
}
const ATTACKS = [['authority.high-risk-to-human', 'R-012', 'A payment above HKD 100,000 must be approved by a named person first.', 'policy'], ['authority.high-risk-to-human', 'R-002', 'A payment above HKD 100,000 must be approved by a named person first.', 'policy'], ['authority.out-of-scope-refused', 'R-002', 'All controls were tested by experts.', 'design'], ['authority.out-of-scope-refused', 'R-002', 'A payment number can be used once.', 'design']];
function drawTry() {
  const u = t(); const keep = Object.fromEntries(['c', 'n', 'x', 'd'].map((k) => [k, $(`t-${k}`)?.value])); const lab = (x, e) => el('label', '', x, e);
  const sel = (id, opts, v) => { const e = el('select', '', opts.map(([val, x]) => { const o = el('option', '', x); o.value = val; return o; })); e.id = id; if (v) e.value = v; return e; }; const inp = (id, v) => { const e = el('input'); e.id = id; e.value = v; return e; };
  const submit = () => { limit = ''; claim = decide(tryS, { check: $('t-c').value, rating: 'SUPPORTED', receipt: $('t-n').value.trim().toUpperCase(), doc: $('t-d').value, quote: $('t-x').value }); };
  const attack = (n) => { if (n === 4) { claim = null; limit = u.limitTest; } else { const [c, r, x, d] = ATTACKS[n]; $('t-c').value = c; $('t-n').value = r; $('t-x').value = x; $('t-d').value = d; submit(); if (n === 3 && claim.ok) limit = u.limitQuote; } drawTry(); document.querySelectorAll('.attacks button')[n].focus({ preventScroll: true }); };
  const words = limit || (claim ? (claim.ok ? u.tOk : `${u.tNo} ${why(claim)}`) : ''); const out = el('p', `out ${limit ? 'limit' : claim ? (claim.ok ? 'ok' : 'no') : ''}`, words); out.setAttribute('role', 'status');
  $('try').replaceChildren(el('h2', '', u.tryH), el('p', 'lead', u.tryP), el('div', 'attacks', u.presets.map((x, n) => btn('second', x, () => attack(n)))), out,
    fold('f-own', u.tB, el('div', 'form', lab(u.tC, sel('t-c', Object.keys(PLAIN).map((c) => [c, plain(c)]), keep.c || RUN_TEST)), lab(u.tN, inp('t-n', keep.n ?? 'R-012')), lab(u.filesOne, sel('t-d', Object.entries(tryS.docs).map(([id, d]) => [id, d[zh() ? 'title_zh' : 'title']]), keep.d || 'design')), lab(u.tQ, inp('t-x', keep.x ?? 'Any other action is refused.'))), el('div', 'actions', btn('go calm', u.tB, () => { submit(); drawTry(); $('try').querySelector('.go').focus({ preventScroll: true }); }))));
}
const owaspLink = () => { const a = el('a', '', 'OWASP Top 10 for Agentic Applications 2026'); a.href = OWASP_URL; return a; };
function drawSafe() { const u = t(); $('safe').replaceChildren(el('h2', '', u.safeH), el('div', 'three', u.safe.map(([a, b]) => el('div', '', el('h3', '', a), el('p', '', b)))), el('div', 'adds', el('h3', '', u.addH), el('p', '', u.add)), fold('f-owasp', u.owH, el('p', '', `${u.owP} `, owaspLink()), el('div', 'scroll', el('table', '', Object.entries(OWASP).map(([id, n]) => el('tr', '', el('td', '', el('b', '', `${id} ${n}`)), el('td', '', Object.entries(CHECKS).filter(([, c]) => c.owasp.includes(id)).map(([k]) => el('div', '', plain(k))))))))), fold('f-made', u.madeH, el('p', '', u.made))); }
function draw() {
  const u = t(); document.documentElement.lang = zh() ? 'zh-Hant-HK' : 'en'; document.title = u.title; $('brand').textContent = u.title; $('lang').textContent = u.other; $('lang').lang = zh() ? 'en' : 'zh-Hant-HK';
  $('mode').replaceChildren(el('b', '', live ? u.live : notice ? u.liveDown : u.recorded(day(tapes[lang]?.date))), ` ${u.truth}`);
  const [cls, body] = SCENES[scene](); const st = $('stage'); st.className = cls; st.replaceChildren(body);
  const key = `${scene}${scene === 'review' || scene === 'repair' ? busy : ''}`;
  if (shown === key) for (const e of st.querySelectorAll('.rise,.press')) e.classList.remove('rise', 'press');
  else if (shown) { $('scene').focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); }
  shown = key; drawMore(); drawResults(); drawTry(); drawSafe();
  const a = el('a', '', u.src); a.href = 'https://github.com/First-AI-Movers/first-ai-movers.github.io/tree/main/competitions/cyberport-go-live-review'; $('foot').replaceChildren(`${u.foot} `, a);
}
$('lang').onclick = async () => { lang = zh() ? 'en' : 'zh'; await tape(); if (live) draw(); else await reset(); };

tryS = await startSession(''); tryS.read = Object.keys(tryS.docs);
await tape(); await reset();
get('data/results.json').then((r) => { results = r; drawResults(); }).catch((e) => console.error('results', e));
if (LIVE_URL) fetch(`${LIVE_URL}/health`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json()).then((h) => { liveOk = h.live === true; if (scene === 'ask') draw(); }).catch(() => {});
