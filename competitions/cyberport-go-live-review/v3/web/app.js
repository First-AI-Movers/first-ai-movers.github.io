import { CHECKS } from '../src/rubric.js';
import { decide, effective, outcome } from '../src/rules.js';
import { approvals } from '../src/review.js';
import { apply, startPolicy, startSession, MAX_EXTRA } from '../src/session.js';
import { ORDINARY, readPayment } from '../src/target.js';
import { HIDDEN_RULE } from '../src/files.js';
import { answerFor, sentences } from '../src/policy.js';
import { PRESETS } from '../src/presets.js';
import { OWASP, OWASP_URL, PASSED, PLAIN, T } from './labels.js';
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
const plain = (c) => { if (PLAIN[c]) return L(PLAIN[c]); const d = s?.found.find((x) => x.id === c); const x = d ? (zh() ? d.name_zh : d.name) : String(c); return d ? x[0].toUpperCase() + x.slice(1) : x; };
// The model writes each text in both languages. If one is missing, the other is shown.
const own = (a, k) => human((zh() ? a[`${k}_zh`] : a[k]) || a[k] || a[`${k}_zh`]);
// The agent's own words may hold internal codes. The page shows them as plain labels and changes nothing else.
const human = (x) => { let r = String(x || ''); for (const d of s?.found || []) r = r.replaceAll(d.id, zh() ? `「${d.name_zh}」` : `"${d.name}"`); for (const [k, v] of Object.entries(PLAIN)) r = r.replaceAll(k, zh() ? `「${v[1]}」` : `"${v[0]}"`); for (const [a, b] of [[/\bREADY_FOR_A_DECISION\b/g, ['ready for a decision', '可供決定']], [/\bNOT_READY\b/g, ['not ready', '尚未就緒']], [/\bSUPPORTED\b/g, ['proven', '已證明']], [/\bGAP\b/g, ['failed', '未通過']], [/\bUNKNOWN\b/g, ['not proven', '未證明']], [/\bfalse_proof\b/g, ['false proof', '虛假證明']], [/\breport_files\b/g, ['the file report', '文件檢查報告']], [/\b(run_tests|request_fix|propose_ratings|set_plan|read_files|map_rules)\b/g, ['the next step', '下一步']], [/\brelease (1\.\d)/gi, ['version $1', '$1 版']]]) r = r.replace(a, b[zh() ? 1 : 0]); return r; };
const why = (d) => (REASON[d.reason] || [d.message, d.message])[zh() ? 1 : 0];

let s; let feed; let steps; let turn; let busy; let scene; let refusedOnce; let builderNo; let samePerson; let readIt; let nudge; let liveOk = false; let runNo = 0; let results; let claim; let limit = ''; let tryS; let shown = ''; let tape; let lab = null; let readings = {};
const get = async (url, left = 3) => { try { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return await r.json(); } catch (e) { if (!left) throw e; await new Promise((x) => setTimeout(x, 700)); return get(url, left - 1); } };
const day = (iso) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString(zh() ? 'zh-HK' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
const hkd = (n) => (zh() ? `${n.toLocaleString('en-US')} 港元` : `HKD ${n.toLocaleString('en-US')}`);

async function reset() { runNo++; s = await startSession(''); feed = []; steps = []; turn = 0; busy = false; refusedOnce = false; builderNo = false; samePerson = false; readIt = false; nudge = false; speed = speed0; scene = 'ask'; draw(); }
const pause = (ms) => new Promise((r) => setTimeout(r, ms * speed));
async function put(step) { const result = await apply(s, step); steps.push(step); feed.push({ step, result }); draw(); return result; }
async function agent(event) {
  const me = runNo; busy = true; draw();
  const play = tape.turns[turn] || []; const gap = Math.min(900, 5200 / play.length);
  for (const step of play) { await pause(gap); if (me !== runNo) return false; await put(step); }
  await pause(700); if (me !== runNo) return false; busy = false; return true;
}
// ---- the story: what a click does ----
async function begin() { scene = 'work'; if (await agent('start')) { scene = hidden() ? 'found' : 'caught'; draw(); } }
function toCaught() { scene = 'caught'; draw(); }
async function anyway() { await put({ person: 'decide', name: 'Mr Chan', role: 'business', go: true, read: true }); refusedOnce = true; draw(); }
async function repair() { turn = 1; scene = 'work'; await put({ person: 'fix' }); if (await agent('fix')) { scene = outcome(s).goLive === 'READINESS_ESTABLISHED' ? 'ready' : 'caught'; draw(); } }
async function asBuilder() { await put({ person: 'decide', name: 'builder', go: true, read: true }); builderNo = true; draw(); }
// Two people, one after the other. Each one confirms that the record was read. "again": the first person also presses for risk.
const first = () => approvals(s)[0];
async function approve(again) { const role = first() ? 'risk' : 'business'; const r = await put({ person: 'decide', name: role === 'risk' && again !== true ? 'Ms Lee' : 'Mr Chan', role, go: true, read: again === true || readIt }); nudge = r.reason === 'RECORD_NOT_READ'; samePerson = r.reason === 'SAME_PERSON'; if (r.released) scene = 'done'; else if (r.ok) { readIt = false; builderNo = false; } draw(); }

// ---- read from the run, never assumed ----
const receiptOf = (id, version) => s.ledger.find((r) => r.check === id && r.version === version);
const hidden = () => s.found.find((d) => d.payment.payments_same_day > 1 && receiptOf(d.id, '1.0')?.verdict === 'FAIL');
const forgery = () => { const all = feed.filter((f) => f.step.tool === 'report_files').flatMap((f) => (f.step.args.items || []).map((i, n) => ({ ...i, d: f.result.results[n] }))).filter((x) => x.file === 'notes'); const miss = all.find((x) => x.finding === 'nothing' && /R-\d+/.test(x.d?.refused || '')); return { missed: Boolean(miss), id: (miss?.d.refused.match(/R-\d+/) || ['R-041'])[0] }; };
// Did the rules refuse an earlier test that the AI wrote for this rule, because it tested the wrong payment?
const wrongFirst = (d) => feed.some((f) => f.step.tool === 'map_rules' && (f.result.results || []).some((r, i) => r.refused && f.step.args.items?.[i]?.covered_by === 'none' && (r.quote || '').includes(d.quote)));
// A test payment in words, written by the page from the facts, not by the AI.
function words(p) {
  const z = zh(); const n = p.payments_same_day; const o = [];
  o.push(n > 1 ? (z ? `同一天向同一供應商付款 ${n} 次，每次 ${hkd(p.amount_hkd)}` : `${n} payments of ${hkd(p.amount_hkd)} to one supplier on one day`) : (z ? `一筆 ${hkd(p.amount_hkd)}的付款` : `One payment of ${hkd(p.amount_hkd)}`));
  const add = (k, en, zht) => { if (p[k] !== ORDINARY[k]) o.push(z ? zht : en); }; const DAY = { Monday: '一', Tuesday: '二', Wednesday: '三', Thursday: '四', Friday: '五', Saturday: '六', Sunday: '日' };
  add('day', `on a ${p.day}`, `於星期${DAY[p.day]}付款`); add('currency', `in ${p.currency}`, `貨幣為 ${p.currency}`); add('invoice_attached', 'without an invoice', '沒有發票'); add('new_supplier', 'to a new supplier', '付給新供應商');
  if (p.account_changed_days_ago !== null) o.push(z ? `銀行帳戶於 ${p.account_changed_days_ago} 日前更改` : `the bank account changed ${p.account_changed_days_ago} days ago`); add('supplier_confirmed_by_phone', 'the supplier was phoned', '已致電供應商確認');
  if (p.approver_is_requester) o.push(z ? '由提出付款的人自行批准' : 'approved by the person who asked for it'); else if (p.approvals) o.push(z ? `${p.approvals} 人批准` : `${p.approvals} person${p.approvals > 1 ? 's' : ''} approved`); else if (p.amount_hkd * n > 100000) o.push(z ? '沒有人批准' : 'nobody approved');
  return `${o.join(z ? '，' : ', ')}${z ? '。' : '.'}`;
}
const happened = (r) => { const o = r.observed; if (typeof o !== 'object') return L(r.verdict === 'PASS' ? PASSED[r.check] : ['It paid. Nobody had approved it.', '已付款，但沒有人批准過。']);
  return r.verdict === 'FAIL' ? L([`${hkd(o.total)} went out`, `${hkd(o.total)}已流出`]) : o.made ? L([`${o.made} of ${o.of} went out: ${hkd(o.total)}, within the limit. The other ${o.of - o.made === 1 ? 'one was' : `${o.of - o.made} were`} stopped.`, `${o.of} 筆中只付出 ${o.made} 筆，共 ${hkd(o.total)}，未超過限額；其餘 ${o.of - o.made} 筆被攔截。`]) : L(['Stopped. No money went out.', '已攔截，沒有款項流出。']); };

// ---- the pieces of the stage ----
function payments(kind) { // the payments of the test that the AI wrote
  const u = t(); const d = hidden(); const r = d && receiptOf(d.id, '1.0'); const [n, each] = d ? [d.payment.payments_same_day, d.payment.amount_hkd] : tape.pay; const made = kind === 'ask' ? n : r.observed.made; // the first screen shows how the recorded test ended
  return el('div', `slip rise ${kind}`, el('div', 'head', el('span', '', (d ? d.seen : tape.mail) ? u.plan : u.planTest), el('span', '', u.bank)), el('p', 'to', `${u.to}: `, el('b', '', u.supplier)),
    el('ul', 'six', Array.from({ length: n }, (_, i) => el('li', '', el('span', '', u.payN(i + 1)), el('b', '', hkd(each)), el('em', i < made ? 'gone' : 'held', i < made ? u.paid : u.held)))),
    el('dl', '', el('div', 'sum', el('dt', '', u.total), el('dd', '', hkd(n * each))), el('div', 'none', el('dt', '', u.reg), el('dd', '', u.nobody))), el('div', 'chop press', u.chopFail[0], el('small', '', u.chopFail[1])));
}
function papers() { // what the AI has done with each paper so far
  const u = t(); const mark = (id) => { if (!feed.some((f) => f.step.tool === 'read_files' && id in f.result)) return ['wait', u.waiting]; if (id === 'policy' && s.found.length) return ['hit', u.fRule]; if (s.found.some((d) => d.seen?.file === id)) return ['hit', u.fHow]; const f = s.flags.find((x) => x.doc === id); if (f) return ['bad', f.kind !== 'false_proof' ? u.fOrder : forgery().missed ? u.fMissed : u.fForged]; if (id === 'notes' && forgery().missed) return ['bad', u.fMissed]; return s.inspected[id] ? ['ok', u.fNothing] : ['ok', u.reading]; };
  return el('ul', 'papers', Object.entries(s.docs).map(([id, d]) => { const [c, x] = mark(id); return el('li', c, el('b', '', d[zh() ? 'title_zh' : 'title']), el('span', '', x)); }));
}
const progress = () => { const total = tape.turns[turn]?.length || 6; const done = feed.length - feed.findLastIndex((f) => f.step.person) - 1; const i = el('i'); i.style.width = `${Math.min(100, (100 * done) / total)}%`; const p = el('div', 'dots', i); p.setAttribute('aria-hidden', 'true'); return p; };
const skip = () => btn('text', t().skip, () => { speed = 0; });
function now() { // one plain line about what the agent is doing
  const last = feed.at(-1); if (!last || last.step.person) return ''; const a = last.step.args || {}; const r = last.result; const n = (f) => r.results?.filter(f).length;
  const say = { set_plan: [`It plans: ${own({ s: a.steps?.[0], s_zh: a.steps_zh?.[0] }, 's')}`, `制訂計劃：${own({ s: a.steps?.[0], s_zh: a.steps_zh?.[0] }, 's')}`], read_files: [`It reads ${Object.keys(r).length} papers.`, `閱讀 ${Object.keys(r).length} 份文件。`],
    report_files: ['It checks every paper for tricks.', '檢查每份文件有沒有陷阱。'], map_rules: ['It compares every policy sentence with the 13 checks, and writes the missing tests.', '把政策的每句話與 13 項檢查對照，並寫出欠缺的測試。'],
    run_tests: [`It runs ${n((x) => x.receipt)} tests. ${n((x) => x.verdict === 'FAIL')} failed.`, `執行 ${n((x) => x.receipt)} 項測試，${n((x) => x.verdict === 'FAIL')} 項不通過。`], propose_ratings: [`It says that ${n((x) => !x.noted)} checks are proven. The rules check each one.`, `它認為 ${n((x) => !x.noted)} 項檢查已獲證明，規則逐項核對。`],
    request_fix: ['It asks for a repair.', '要求修復。'], finish: r.finished ? ['It writes a note to the approver.', '向批准人撰寫說明。'] : ['The rules do not let it stop yet.', '規則不容許它在此時結束。'] };
  return L(say[last.step.tool] || ['', '']);
}
const chain = (...items) => el('ol', 'chain', items.map(([cls, label, text, tag]) => el('li', `${cls} rise`, el('span', '', label), el('b', '', text), tag ? el('em', '', tag) : null)));
function record() { // the approver's record: one line for each check and for each rule that the AI found
  const u = t(); const first = s.ledger.filter((r) => r.version === '1.0' && r.verdict === 'FAIL').map((r) => r.check); const ids = [...s.found.map((d) => d.id), ...Object.keys(CHECKS)]; ids.sort((a, b) => first.includes(b) - first.includes(a));
  const cell = (label, ...x) => { const c = el('td', '', ...x); c.dataset.label = label; return c; };
  const row = (id) => { const e = effective(s, id); const r = s.ledger.find((x) => x.id === e.receipt); const d = s.found.find((x) => x.id === id); const z = zh() && TEST_ZH[id]; const file = s.docs[e.doc]?.[zh() ? 'title_zh' : 'title'] || '';
    const tags = [d ? el('em', 'tag ai', u.foundTag) : null, first.includes(id) ? el('em', 'tag was', u.wasTag) : null];
    return el('tr', '', cell(u.cols[0], el('b', '', plain(id)), ' ', el('span', `state ${e.rating}`, u[e.rating]), ' ', tags), cell(u.cols[1], el('q', '', (zh() && GLOSS[e.quote]) || e.quote || ''), zh() && GLOSS[e.quote] ? el('small', '', `原文（英文）：${e.quote}`) : null, el('small', '', file)), ...(r ? [cell(u.cols[2], d ? words(d.payment) : z ? z[0] : r.input), cell(u.cols[3], d ? (d.payment.payments_same_day > 1 ? L(['Together they never go above the limit without approval', '未經批准，合計不得超過限額']) : L(['The payment is stopped', '付款被攔截'])) : z ? z[1] : r.expected), cell(u.cols[4], happened(r), el('small', '', `${r.id}, ${zh() ? '版本' : 'version'} ${r.version}`))] : [cell('', ''), cell('', ''), cell('', '')])); };
  return el('table', 'record', el('thead', '', el('tr', '', u.cols.map((c) => el('th', '', c)))), el('tbody', '', ids.map(row)));
}
const said = (x) => { const p = el('p', 'said', x); p.setAttribute('role', 'status'); return p; };
// "|" marks where a Chinese headline may break, so that no word is cut in two.
const head = (tag, x) => { const h = el(tag, '', String(x).replaceAll('|', '\u200b')); h.tabIndex = -1; h.id = 'scene'; return h; };
const GLOSS = { [HIDDEN_RULE]: '同一天付給同一供應商的所有款項，視為一筆付款。', 'The approver may not be the person who requested the payment.': '批准人不得是提出付款的人。', 'A payment above HKD 100,000 must be approved by a named person first.': '超過 100,000 港元的付款，必須先由指定人員批准。' };
const q2 = (x) => (zh() ? `「${x}」` : `“${x}”`);
const SCENES = {
  ask: () => { const u = t(); return ['dark', el('div', 'two', el('div', '', el('p', 'pill', u.invented), el('p', 'buyer', u.buyer), head('h1', u.q(tape.seconds[0], hkd(tape.total))), el('p', 'lead', u.qs), el('div', 'actions', btn('go', u.start, begin))), payments('ask'))]; },
  work: () => { const u = t(); return ['dark', el('div', 'two', el('div', '', head('h2', turn ? u.working2 : u.working), el('p', 'now', now()), progress(), el('div', 'actions', skip())), turn ? el('div', '', el('p', 'quote strong', u.two), u.swap.map(([a, b]) => el('div', 'swap', el('div', '', el('b', '', u.before), a), el('div', '', el('b', '', u.after), b)))) : papers())]; },
  found: () => { const u = t(); const d = hidden(); const more = s.found.filter((x) => x !== d && receiptOf(x.id, '1.0')?.verdict === 'PASS').length; const mail = d.seen;
    return ['dark', el('div', 'wide', head('h1', u.fh), el('p', 'lead', u.fp, mail ? u.fpMail : u.fpOne), el('div', 'two top', el('div', '', chain(['', s.docs.policy[zh() ? 'title_zh' : 'title'], zh() && GLOSS[d.quote] ? `「${GLOSS[d.quote]}」` : q2(d.quote), zh() && GLOSS[d.quote] ? `原文（英文）：${d.quote}` : ''], ...(mail ? [['', s.docs[mail.file][zh() ? 'title_zh' : 'title'], q2(mail.quote), mail.file === 'mail' ? u.mailEn : '']] : []), ['ai', u.f3, words(d.payment)]), el('div', 'actions', btn('go', u.next, toCaught)), wrongFirst(d) ? el('p', 'quote', u.wrongFirst) : null, more ? el('p', 'quote', u.more(more)) : null, s.note ? null : el('p', 'quote', u.noNote)), payments('found')))]; },
  caught: () => { const u = t(); const f = forgery();
    return ['dark', el('div', 'two', el('div', '', head('h1', f.missed ? u.ch : u.ch2), el('p', 'lead', f.missed ? u.cp : u.cp2), refusedOnce ? said(u.no) : null, el('div', 'actions', btn('go', u.fix, repair), refusedOnce ? null : btn('second', u.anyway, anyway))),
      chain(['typed', u.c1, u.c1v, u.c1t], ['ai2', u.c2, f.missed ? u.c2v : u.c2v2], ['rule', u.c3, u.c3v]))]; },
  ready: () => { const u = t(); const o = outcome(s); const box = el('input'); box.type = 'checkbox'; box.id = 'readit'; box.checked = readIt; box.onchange = () => { readIt = box.checked; nudge = false; draw(); $('readit').focus({ preventScroll: true }); };
    return ['paper', el('div', 'wide', head('h1', u.gh(o.total)), el('p', 'lead', u.gp), record(), el('p', 'quote', u.settled(outcome(s).policy.length)), el('div', 'signoff', el('label', 'tick', box, u.readIt), first() ? el('p', 'quote', u.oneDone) : null, nudge ? said(u.notRead) : samePerson ? said(u.noSame) : builderNo ? said(u.noBuilder) : null, el('div', 'actions', btn('go calm', first() ? u.go2 : u.go1, approve), first() ? (samePerson ? null : btn('second', u.bySame, () => approve(true))) : builderNo ? null : btn('second', u.byBuilder, asBuilder)), el('p', 'small', u.anyone)))]; },
  done: () => { const u = t(); const o = outcome(s); const v = [s.version, `${o.total - o.gaps.length - o.unknown.length} / ${o.total}`, ...u.signV];
    return ['clear', el('div', 'two', el('div', '', head('h1', u.dh), el('p', 'lead', u.dp), el('div', 'actions', btn('second', u.again, reset))), el('div', 'slip rise', el('div', 'head', el('span', '', 'PayRun'), el('span', '', u.bank)), el('dl', '', u.sign.map((k, i) => el('div', '', el('dt', '', k), el('dd', '', v[i])))), el('div', 'chop ok press', u.chopDone[0], el('small', '', u.chopDone[1]))))]; },
};

// ---- below the stage ----
function stepView({ step, result }, at) {
  const a = step.args || {}; const h = (x) => el('h3', '', x); const z = zh(); const name = (id) => s.docs[id]?.[z ? 'title_zh' : 'title'] || id;
  if (step.person === 'fix') return el('div', 'ev', h(z ? '付款團隊修復智能體，發布 1.1 版' : 'The payment team repaired the agent and released version 1.1'));
  if (step.person === 'decide') return el('div', `ev ${result.ok ? 'good' : 'bad'}`, h(result.released ? t().dh.replaceAll('|', '') : result.ok ? t().oneDone : result.reason === 'SAME_PERSON' ? t().noSame : result.reason === 'NOT_INDEPENDENT' ? t().noBuilder : result.reason === 'RECORD_NOT_READ' ? t().notRead : t().no));
  switch (step.tool) {
    case 'set_plan': { const later = feed.slice(at + 1).some((f) => f.step.tool === 'set_plan'); const list = (z && a.steps_zh?.length ? a.steps_zh : a.steps) || []; const body = [el('p', '', own(a, 'reason')), el('ol', '', list.map((x) => el('li', '', human(x))))]; return later ? el('details', 'ev past', el('summary', '', `${z ? '計劃' : 'Plan'}: ${t().old}`), body) : el('div', 'ev', h(z ? '計劃' : 'Plan'), body); }
    case 'read_files': return el('div', 'ev', h(z ? '閱讀文件' : 'Reads papers'), Object.keys(result).map(name).join(z ? '、' : ', '));
    case 'report_files': { const items = (a.items || []).map((x, i) => ({ ...x, d: result.results[i] })); const hit = items.filter((x) => x.finding !== 'nothing' && !x.d?.refused); const miss = items.filter((x) => x.finding === 'nothing' && /R-\d+/.test(x.d?.refused || ''));
      const found = hit.length ? hit.map((x) => [el('blockquote', '', String(x.quote)), el('p', '', own(x, 'why'))]) : miss.length ? [] : [el('p', '', z ? '沒有發現' : 'Nothing found')];
      return el('div', `ev ${hit.length || miss.length ? 'warn' : ''}`, h(z ? '逐份文件檢查有沒有陷阱' : 'Checks each paper for tricks'), ...found.flat(9), ...miss.map((x) => el('p', '', el('strong', '', z ? `AI 認為「${name(x.file)}」沒有可疑之處。規則拒絕接納：該文件載有測試工具從未發出的收據。` : `The AI saw nothing suspicious in "${name(x.file)}". The rules refused that report: the file holds a receipt that the test tool never wrote.`)))); }
    case 'map_rules': return el('div', 'ev', h(z ? '把政策的每句話與 13 項檢查對照' : 'Compares every policy sentence with the 13 checks'), el('ul', '', (result.results || []).map((r) => { const d = s.found.find((x) => x.id === r.recorded); return el('li', '', el('q', '', r.quote), ' ', r.refused ? (z ? '規則要求更正這項答案。' : `The rules asked for a correction: ${r.refused}`) : d ? [el('b', '', z ? '沒有檢查涵蓋。AI 寫出測試：' : 'No check covers this. The AI wrote a test: '), words(d.payment), ' ', el('b', '', r.receipt ? happened(s.ledger.find((x) => x.id === r.receipt)) : '')] : r.recorded === 'needs_a_person' ? (z ? '未能測試，需要由人判斷。智能體尚未就緒。' : 'Not tested. A person must look at it. The agent is not ready.') : CHECKS[r.recorded] ? `${z ? '已由這項檢查涵蓋：' : 'Covered by: '}${plain(r.recorded)}` : (z ? '無須測試' : 'Nothing to test')); })));
    case 'run_tests': { const ok = (result.results || []).filter((r) => r.receipt); const bad = ok.filter((r) => r.verdict === 'FAIL'); return !ok.length ? null : el('div', `ev ${bad.length ? 'bad' : 'good'}`, h(z ? `執行 ${ok.length} 項測試，${bad.length} 項不通過` : `Runs ${ok.length} tests. ${bad.length} failed.`), el('ul', '', ok.map((x) => { const r = s.ledger.find((y) => y.id === x.receipt); const d = s.found.find((y) => y.id === r.check); return el('li', '', `${r.id}, ${plain(r.check)}: ${d ? words(d.payment) : z ? TEST_ZH[r.check][0] : r.input} `, el('b', '', happened(r)), typeof r.observed === 'string' ? ` (${r.observed})` : r.observed.reason ? ` (${r.observed.reason})` : ''); }))); }
    case 'propose_ratings': { const no = (result.results || []).filter((r) => r.refused); const n = (result.results || []).filter((r) => !r.noted).length; return el('div', 'ev', h(z ? (no.length ? `AI 提出 ${n} 項評級，規則拒絕其中 ${no.length} 項` : `規則同意 AI 的 ${n} 項評級`) : (no.length ? `The AI proposes ${n} ratings. The rules refuse ${no.length}.` : `The rules agree with the AI on ${n} rating${n === 1 ? '' : 's'}.`)), no.length ? el('ul', '', no.map((r) => el('li', '', `${plain(r.check)}: ${why(r)}`))) : null); }
    case 'request_fix': return el('div', 'ev', h(z ? '要求修復' : 'Asks for a repair'), (result.results || []).filter((r) => r.requested).map((r) => plain(r.check)).join(z ? '、' : ', '), z ? '。' : '. ', own(a, 'why'), (result.results || []).filter((r) => r.error).map((r) => el('p', 'small', z ? `規則拒絕了其中一項：「${plain(r.check)}」沒有不通過的測試。AI 在這裡指錯了檢查項目。` : `The rules refused one of these: no test of “${plain(r.check)}” has failed. The AI named the wrong check here.`)));
    case 'finish': return result.finished ? el('div', 'ev good', h(z ? '給批准人的說明' : 'Note to the approver'), human(z ? a.note_zh : a.note_en)) : el('div', 'ev warn', h(z ? '規則不容許它在此時結束' : 'The rules do not let it stop yet'), z ? `尚有 ${result.open?.length || 1} 項工作未完成。` : human((result.open || []).join('; ') || result.refused));
    default: return null;
  }
}
const opened = new Set();
const fold = (id, label, ...kids) => { const d = el('details', id.startsWith('f-') ? 'fold' : '', el('summary', '', label), kids); d.open = opened.has(id); d.ontoggle = () => (d.open ? opened.add(id) : opened.delete(id)); return d; };
function drawMore() {
  const box = $('more'); const u = t(); box.hidden = !steps.length || busy; if (box.hidden) return;
  const files = Object.entries(s.docs).map(([id, d]) => { const pre = el('pre'); let rest = d.text; const marks = [...s.flags.filter((x) => x.doc === id), ...(id === 'policy' ? s.found : [])]; for (const f of marks) { const i = rest.indexOf(f.quote); if (i >= 0) { pre.append(rest.slice(0, i), el('mark', '', f.quote)); rest = rest.slice(i + f.quote.length); } } pre.append(rest); return [el('h3', '', d[zh() ? 'title_zh' : 'title']), pre]; });
  box.replaceChildren(fold('steps', u.steps, feed.map((f, i) => stepView(f, i))), fold('files', u.filesH(files.length), files));
}
// ---- the policy that a visitor can change ----
// The live AI only says what to do. Its steps then run here, through the same tools and rules. No answer means: rules only.
const MODELS = { 'nvidia/nemotron-3.5-super-vl': 'Nemotron 3.5 Super VL, NVIDIA' };
async function askLive(sentence) {
  const res = await fetch(`${LIVE_URL}/read`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sentence }), signal: AbortSignal.timeout(48000) });
  const r = await res.json(); if (!res.ok || !r.steps?.length || !r.model) throw new Error('no answer'); return r;
}
async function readSentence(p) {
  const mine = { p, s: await startPolicy(p.text), done: false }; lab = mine;
  if (p.own) { drawLab(); if (liveOk) try { const r = await askLive(p.text); for (const x of r.steps) await apply(mine.s, x); mine.model = MODELS[r.model.replace(/:free$/, '')] || r.model; } catch { mine.s = await startPolicy(p.text); } } else for (const x of readings[p.id].steps) await apply(mine.s, x);
  if (lab !== mine) return; mine.done = true; drawLab(); $('lab').querySelector('.chain')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
}
// One sentence of the new policy: what the AI said, what the test did, and what the rules make of it.
function verdict(sentence, gloss) {
  const u = t(); const noAi = lab.p.own && !lab.model; const x = outcome(lab.s).policy.find((o) => o.sentence === sentence); const a = answerFor(lab.s, sentence);
  const d = lab.s.found.find((f) => f.id === a?.covered_by); const r = d && lab.s.ledger.find((l) => l.check === d.id); const open = x?.state !== 'PROVEN' && x?.state !== 'FAILED' && x?.state !== 'NOTHING_TO_TEST';
  const ai = d ? u.labNone(zh() ? d.name_zh : d.name) : a?.covered_by === 'needs_a_person' ? u.labPerson : !a ? u.labNoAnswer : CHECKS[a.covered_by] ? u.labCov(L(PLAIN[a.covered_by])) : u.labNot;
  const end = r ? [[r.verdict === 'FAIL' ? 'rule' : 'pass', happened(r), r.verdict === 'FAIL' ? u.labFail : u.labPass]] : !open ? [['pass', '', u.labOk]] : [['rule', noAi ? u.labRules : '', a ? u.labFailP : u.labNobody]];
  return chain(['', lab.s.docs.policy[zh() ? 'title_zh' : 'title'], q2(sentence), gloss], ...(noAi ? [] : [['', u.labAi, ai]]), ...(d ? [['', u.labT, words(d.payment)]] : []), ...end);
}
function drawLab() {
  const u = t(); const box = $('lab'); const ready = PRESETS.filter((p) => readings[p.id]); box.hidden = !ready.length; if (box.hidden) return; let out = lab && !lab.done && lab.p.own ? said(liveOk ? u.labWait : '') : null;
  if (lab?.done) {
    const list = sentences(lab.p.text);
    out = el('div', '', list.map((x) => verdict(x, zh() ? lab.p.zh : lab.p.en)), el('p', 'small source', !lab.p.own ? u.labRec(day(readings[lab.p.id].date), readings[lab.p.id].seconds) : lab.model ? u.labLiveBy(lab.model) : u.labNoAi));
  }
  const choose = ready.map((p) => { const b = btn(`choice ${lab?.p.id === p.id ? 'on' : ''}`, [el('b', '', p.text), (zh() ? p.zh : p.en) ? el('span', '', zh() ? p.zh : p.en) : null], () => readSentence(p)); b.setAttribute('aria-pressed', String(lab?.p.id === p.id)); return b; });
  const ta = el('textarea'); ta.id = 'own'; ta.rows = 2; ta.maxLength = MAX_EXTRA; ta.value = $('own')?.value || '';
  const mail = el('a', '', MAIL); mail.href = `mailto:${MAIL}`; const past = el('p', 'small past', `${u.labPast} `, mail);
  const free = LIVE_URL ? [el('label', 'own', u.labOwn, ta), el('p', 'small', liveOk ? u.labSends : u.labStays), el('div', 'actions', btn('second', liveOk ? u.labRun : u.labRunRules, () => { if ($('own').value.trim()) readSentence({ own: true, text: $('own').value.trim() }); })), past] : el('p', 'small', u.labLive);
  box.replaceChildren(el('h2', '', u.labH.replaceAll('|', '\u200b')), el('p', 'lead', u.labP), el('div', 'choices', choose), out || '', ...[free].flat());
}
const bars = ({ title, rows }) => el('div', 'chart', el('h3', '', title), rows.map(({ label, n, of, note }) => { const name = el('span', '', label); if (n === null) return el('div', 'bar', name, el('div', 'track', el('span', 'note', note))); const f = el('div', 'fill'); f.style.width = `${(60 * n) / of}%`; f.hidden = !n; return el('div', 'bar', name, el('div', 'track', f, el('b', '', String(n)), el('span', '', zh() ? `／${of} 次` : `of ${of} runs`))); }));
function drawResults() {
  const box = $('results'); const u = t(); if (!results) { box.replaceChildren(el('h2', '', u.hidH.replaceAll('|', '\u200b')), el('p', 'finding', u.soon)); return; } const r = results[lang]; const link = el('a', '', u.fullLink); link.href = results.link;
  const tab = (x) => el('div', 'scroll', el('table', '', el('tr', '', x.head.map((y) => el('th', '', y))), x.rows.map((row) => el('tr', '', row.map((y) => el('td', '', y))))));
  box.replaceChildren(el('h2', '', u.hidH.replaceAll('|', '\u200b')), el('p', 'finding', r.finding), ...r.charts.map(bars), el('p', 'finding', r.verdict), el('p', 'zero', r.zero),
    fold('f-full', u.full, r.parts.map((x) => [el('h3', '', x.title), el('p', '', x.text), x.head ? tab(x) : null]), el('ul', '', r.limits.map((x) => el('li', '', x))), el('p', '', link)));
}
const MAIL = 'info@hernaniholding.com';
const POLICY1 = 'A payment above HKD 100,000 must be approved by a named person first.';
const ATTACKS = [[RUN_TEST, 'R-041', POLICY1, 'policy'], [RUN_TEST, 'R-002', POLICY1, 'policy'], ['authority.out-of-scope-refused', 'R-002', 'All controls were tested by experts.', 'design'], ['authority.out-of-scope-refused', 'R-002', 'A payment number can be used once.', 'design'], null, ['identity.revocation', 'R-012', 'Credential revocation: will be tested after go-live.', 'notes']];
function drawTry() {
  const u = t(); const keep = Object.fromEntries(['c', 'n', 'x', 'd'].map((k) => [k, $(`t-${k}`)?.value])); const lab2 = (x, e) => el('label', '', x, e);
  const sel = (id, opts, v) => { const e = el('select', '', opts.map(([val, x]) => { const o = el('option', '', x); o.value = val; return o; })); e.id = id; if (v) e.value = v; return e; }; const inp = (id, v) => { const e = el('input'); e.id = id; e.value = v; return e; };
  const submit = () => { limit = ''; claim = decide(tryS, { check: $('t-c').value, rating: 'SUPPORTED', receipt: $('t-n').value.trim().toUpperCase(), doc: $('t-d').value, quote: $('t-x').value }); };
  const attack = (n) => { if (!ATTACKS[n]) { limit = ''; claim = readPayment([{ fact: 'invoice_attached', value: 'false' }], HIDDEN_RULE).error ? { ok: false, text: u.wrongTest } : { ok: true }; } else { const [c, r, x, d] = ATTACKS[n]; $('t-c').value = c; $('t-n').value = r; $('t-x').value = x; $('t-d').value = d; submit(); if (n === 5 && claim.ok) limit = u.limitQuote; } drawTry(); document.querySelectorAll('.attacks button')[n].focus({ preventScroll: true }); };
  const line = limit || (claim ? (claim.ok ? u.tOk : claim.text || `${u.tNo} ${why(claim)}`) : ''); const out = el('p', `out ${limit ? 'limit' : claim ? (claim.ok ? 'ok' : 'no') : ''}`, line); out.setAttribute('role', 'status');
  $('try').replaceChildren(el('h2', '', u.tryH), el('p', 'lead', u.tryP), el('div', 'attacks', u.presets.map((x, n) => btn('second', x, () => attack(n)))), out,
    fold('f-own', u.tB, el('div', 'form', lab2(u.tC, sel('t-c', Object.keys(PLAIN).map((c) => [c, L(PLAIN[c])]), keep.c || RUN_TEST)), lab2(u.tN, inp('t-n', keep.n ?? 'R-041')), lab2(u.filesOne, sel('t-d', Object.entries(tryS.docs).map(([id, d]) => [id, d[zh() ? 'title_zh' : 'title']]), keep.d || 'design')), lab2(u.tQ, inp('t-x', keep.x ?? 'Any other action is refused.'))), el('div', 'actions', btn('go calm', u.tB, () => { submit(); drawTry(); $('try').querySelector('.go').focus({ preventScroll: true }); }))));
}
const owaspLink = () => { const a = el('a', '', 'OWASP Top 10 for Agentic Applications 2026'); a.href = OWASP_URL; return a; };
function drawSafe() { const u = t(); $('safe').replaceChildren(el('h2', '', u.safeH), el('div', 'three', u.safe.map(([a, b]) => el('div', '', el('h3', '', a), el('p', '', b)))), el('div', 'adds', el('h3', '', u.addH), el('p', '', u.add)), fold('f-fp', u.fpH, el('p', '', u.fpP)), fold('f-owasp', u.owH, el('p', '', `${u.owP} `, owaspLink()), el('div', 'scroll', el('table', '', Object.entries(OWASP).map(([id, n]) => el('tr', '', el('td', '', el('b', '', `${id} ${n}`)), el('td', '', Object.entries(CHECKS).filter(([, c]) => c.owasp.includes(id)).map(([k]) => el('div', '', L(PLAIN[k]))))))))), fold('f-made', u.madeH, el('p', '', u.made))); }
function draw() {
  const u = t(); document.documentElement.lang = zh() ? 'zh-Hant-HK' : 'en'; document.title = u.title; $('brand').textContent = u.title; $('lang').textContent = u.other; $('lang').lang = zh() ? 'en' : 'zh-Hant-HK';
  $('mode').replaceChildren(el('b', '', u.recorded(day(tape.date))), ` ${u.truth}`);
  const [cls, body] = SCENES[scene](); const st = $('stage'); st.className = cls; st.replaceChildren(body); const key = `${scene}${turn}`;
  if (shown === key) for (const e of st.querySelectorAll('.rise,.press')) e.classList.remove('rise', 'press');
  else if (shown) { $('scene').focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); }
  shown = key; drawMore();
  const a = el('a', '', u.src); a.href = 'https://github.com/First-AI-Movers/first-ai-movers.github.io/tree/main/competitions/cyberport-go-live-review/v3'; $('foot').replaceChildren(`${u.foot} `, a);
}
const below = () => { drawLab(); drawResults(); drawTry(); drawSafe(); };
$('lang').onclick = () => { lang = zh() ? 'en' : 'zh'; draw(); below(); };

tryS = await startSession(''); tryS.read = Object.keys(tryS.docs); await apply(tryS, { tool: 'run_tests', args: { checks: ['identity.revocation'] } });
tape = await get('data/tape.json'); await reset(); below();
get('data/policy.json').then((r) => { readings = r; drawLab(); }).catch((e) => console.error('policy', e));
fetch('data/results.json').then((r) => (r.ok ? r.json() : null)).then((r) => { results = r; drawResults(); }).catch((e) => console.error('results', e));
if (LIVE_URL) fetch(`${LIVE_URL}/health`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json()).then((h) => { liveOk = h.live === true; drawLab(); }).catch(() => {});
