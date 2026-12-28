// The real page code (web/app.js) with a small stand-in for the browser. No package and no network is needed.
// The live server is played by this test: it answers 503 (no free AI calls left), 429 (visitor limit), not at all, or with an AI answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { T } from '../web/labels.js';

const ROOT = new URL('../', import.meta.url);
class El {
  constructor(tag) { this.tag = tag; this.kids = []; this.className = ''; this.style = {}; this.dataset = {}; this.classList = { remove() {}, add() {}, toggle() {} }; }
  append(...k) { this.kids.push(...k); }
  replaceChildren(...k) { this.kids = k; }
  before() {} after() {} focus() {} scrollIntoView() {} setAttribute(k, v) { this[k] = v; } addEventListener() {}
  set textContent(x) { this.kids = [x]; }
  get textContent() { return this.kids.map((k) => (k instanceof El ? k.textContent : String(k))).join(' '); }
  all() { return this.kids.filter((k) => k instanceof El).flatMap((k) => [k, ...k.all()]); }
  querySelectorAll(q) { const names = q.split(',').map((x) => x.trim().replace(/^\./, '')); return this.all().filter((e) => names.some((n) => e.className.split(' ').includes(n))); }
  querySelector(q) { return this.querySelectorAll(q)[0] || null; }
}
let copy = 0;
async function page(lang, answer) {
  const fixed = Object.fromEntries([...fs.readFileSync(new URL('index.html', ROOT), 'utf8').matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, new El('div')]));
  const root = Object.values(fixed); const asked = []; const errors = [];
  Object.assign(globalThis, {
    location: { search: `?lang=${lang}&speed=0` }, matchMedia: () => ({ matches: true }), window: { scrollTo() {} },
    document: { documentElement: {}, createElement: (t) => new El(t), getElementById: (id) => fixed[id] || root.flatMap((r) => r.all()).find((e) => e.id === id) || (id === 'scene' ? new El('h1') : null), querySelectorAll: () => [] },
    fetch: async (url, o) => {
      if (!String(url).startsWith('http')) return new Response(fs.readFileSync(new URL(String(url), ROOT)));
      if (String(url).endsWith('/health')) return Response.json({ live: true });
      asked.push(JSON.parse(o.body).sentence); return answer();
    },
  });
  const quiet = console.error; console.error = (...x) => errors.push(x.join(' '));
  try {
    await import(`../web/app.js?copy=${copy++}`); const u = T[lang]; const lab = fixed.lab;
    const until = async (f, what) => { for (let i = 0; i < 400; i++) { const x = f(); if (x) return x; await new Promise((r) => setTimeout(r, 5)); } throw new Error(`not on the page: ${what}`); };
    const button = await until(() => lab.all().find((e) => e.tag === 'button' && e.textContent === u.labRun), u.labRun);
    const text = lang === 'zh' ? '星期五下午五時後不得付款。' : 'Payments on Friday after 17:00 are not allowed.';
    document.getElementById('own').value = text; button.onclick();
    const label = (await until(() => lab.querySelector('.source'), 'the label under the answer')).textContent;
    return { u, asked, errors, text, label, answer: lab.querySelector('.chain').textContent };
  } finally { console.error = quiet; }
}
const SERVER = { '503, no free AI calls left': () => Response.json({ error: 'NO_AI' }, { status: 503 }), '429, visitor limit': () => Response.json({ error: 'VISITOR_LIMIT' }, { status: 429 }), 'no connection': () => { throw new TypeError('fetch failed'); } };
for (const lang of ['en', 'zh']) {
  for (const [name, answer] of Object.entries(SERVER)) test(`page ${lang}: ${name} shows the labelled "No AI" answer and no error`, async () => {
    const r = await page(lang, answer);
    assert.deepEqual(r.asked, [r.text]); assert.equal(r.label, r.u.labNoAi); assert.deepEqual(r.errors, []);
    assert.ok(r.answer.includes(r.u.labRules) && r.answer.includes(r.u.labNobody)); assert.ok(!r.answer.includes(r.u.labAi)); assert.doesNotMatch(r.answer, /503|429|NO_AI|LIMIT|undefined|error/i);
  });
  test(`page ${lang}: a real AI answer is labelled as live, never as "No AI"`, async () => {
    const steps = [{ tool: 'map_rules', args: { items: [{ quote: lang === 'zh' ? '星期五下午五時後不得付款。' : 'Payments on Friday after 17:00 are not allowed.', covered_by: 'needs_a_person' }] } }];
    const r = await page(lang, () => Response.json({ model: 'nvidia/nemotron-3.5-super-vl:free', steps }));
    assert.equal(r.label, r.u.labLiveBy('Nemotron 3.5 Super VL, NVIDIA')); assert.ok(r.answer.includes(r.u.labAi)); assert.ok(!r.answer.includes(r.u.labRules)); assert.deepEqual(r.errors, []);
  });
}
