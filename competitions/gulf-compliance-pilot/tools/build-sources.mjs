// Turns saved official pages into short, dated quotes. Fails if any quote is not word for word on its page.
import { readFileSync, writeFileSync } from 'node:fs';
const pages = JSON.parse(readFileSync(process.argv[2] ?? 'corpus/pages.json', 'utf8'));
const M = '/business/Doing-business/doing-business-on-the-mainland/', F = '/business/Doing-business/doing-business-in-free-zones/', T = '/finance-and-investment/taxation/';
const Q = {
  'own-100': [M + 'full-foreign-ownership-of-commercial-companies', 'allowing foreign investors to fully own onshore (mainland) companies established in the UAE'],
  'own-restricted': [M + 'full-foreign-ownership-of-commercial-companies', 'security and defence activities and activities of a military nature'],
  'main-steps': [M + 'steps-to-start-a-business-on-the-mainland', 'It is important to identify the business activity you want to conduct as it is the basis for selecting the legal form and type of licence'],
  'main-gdrfa': [M + 'steps-to-start-a-business-on-the-mainland', 'obtain the approval of the General Directorate of Residency and Foreigners’ Affairs'],
  'main-initial': [M + 'steps-to-start-a-business-on-the-mainland', 'It does not, however, grant the authority to run or practice the business activity.'],
  'name-suffix': [M + 'steps-to-start-a-business-on-the-mainland', 'be followed by the business structure acronym (legal form of the company)'],
  'name-content': [M + 'steps-to-start-a-business-on-the-mainland', 'not contain names of any religion, or governing authority, nor names or logos of any external bodies'],
  'fz-entity': [F + 'starting-a-business-in-a-free-zone', 'All free zones might not register all types of companies.'],
  'vat-uae': [T + 'vat/valueaddedtaxvat', 'If the taxable supplies and imports of a UAE-based business exceed AED 375,000 per annum'],
  'vat-foreign': [T + 'vat/valueaddedtaxvat', 'If a non UAE-based business makes taxable supplies in the UAE, regardless of its value'],
  'vat-optional': [T + 'vat/valueaddedtaxvat', 'VAT is optional for businesses whose supplies and imports exceed AED 187,500 per annum'],
  'vat-zones': [T + 'vat/valueaddedtaxvat', 'may still need to register for VAT provided the criteria for registration is met'],
  'ct-zero': [T + 'corporate-tax', '0 per cent for taxable income up to AED 375,000'],
  'ct-nine': [T + 'corporate-tax', '9 per cent for taxable income above AED 375,000'],
  'ct-fz': [T + 'corporate-tax', 'that do not conduct business set up in the UAE’s mainland'],
  'ct-foreign': [T + 'corporate-tax', 'Foreign entities and individuals only if they conduct a trade or business in the UAE in an ongoing or regular manner'],
  'ten-register': ['/business/Managing-and-growing-your-business/ppp/government-tendering-and-awarding', 'is the first step to working and contracting with UAE federal government entities'],
  'ten-foreign': ['/business/Managing-and-growing-your-business/ppp/government-tendering-and-awarding', 'foreign companies based outside the UAE'],
  'ten-30': ['/business/Managing-and-growing-your-business/ppp/government-tendering-and-awarding', 'the account will be activated within 30 working days'],
  'ten-renew': ['/business/Managing-and-growing-your-business/ppp/government-tendering-and-awarding', 'Suppliers must renew their registration in the Federal Supplier Register every year'],
  'emp-file': [M + 'recruiting-on-the-mainland-', 'the employer must apply to MoHRE to officially register the establishment'],
  'emp-bond': [M + 'recruiting-on-the-mainland-', 'The ministry requires a bank guarantee of AED 3,000 for each registered employee'],
};
const flat = (s) => s.replace(/\s+/g, ' ');
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const iso = (s) => { const [d, m, y] = s.split(' '); const i = MONTHS.findIndex((n) => n.startsWith(m.slice(0, 3))); return `${y}-${String(i + 1).padStart(2, '0')}-${d.padStart(2, '0')}`; };
const out = {}, bad = [];
for (const [id, [path, quote]] of Object.entries(Q)) {
  const p = pages.find((x) => x.url.toLowerCase().endsWith(path.toLowerCase()));
  if (!p) { bad.push(`${id}: page not saved`); continue; }
  const t = flat(p.text);
  if (!t.includes(flat(quote))) { bad.push(`${id}: quote not on page`); continue; }
  const u = t.match(/Updated on:? (\d{1,2} \w+ 20\d\d)/);
  out[id] = { id, url: p.url, title: t.split(' | ')[0].trim(), publisher: 'The Official Platform of the UAE Government', quote, pageUpdated: u ? iso(u[1]) : null, readAt: p.read_at, pageSha256: p.sha256 };
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
writeFileSync('data/sources.json', JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out).length} quotes verified from ${new Set(Object.values(out).map((s) => s.url)).size} pages; without a page date: ${Object.values(out).filter((s) => !s.pageUpdated).map((s) => s.id).join(', ') || 'none'}`);
