// Each check says when it applies, which facts it needs, and what it finds. Every finding names its sources.
// status: OK (nothing to do) | ACTION (you must do this) | EXPERT (a person must decide) | OPTION (your choice)
const aed = (n) => 'AED ' + n.toLocaleString('en-US');
const RESTRICTED = [['security', /\b(security|defen[cs]e|military)\b/i], ['telecommunications', /telecom/i], ['banking, financing or insurance', /\b(bank\w*|exchange|financ\w*|insurance)\b/i], ['commercial agency', /commercial agenc/i], ['Hajj and Umrah', /hajj|umrah/i]];
const SUFFIX = /\b(LLC|L\.L\.C|EST|PJSC|PrJSC|FZE|FZCO|FZ[- ]?CO|FZ[- ]?LLC|DMCC)\.?$/i;
export const CHECKS = [
  { id: 'ownership', title: 'Foreign ownership', when: (f) => f.setup === 'mainland', needs: ['homeCountry', 'activity'], run(f) {
    const hit = RESTRICTED.find(([, re]) => re.test(f.activity));
    return hit ? { status: 'EXPERT', text: `Your activity ("${f.activity}") may fall in a restricted group: ${hit[0]}. Full foreign ownership may not be allowed. Ask the licensing authority before you continue.`, cites: ['own-restricted'] }
      : { status: 'OK', text: `Foreign investors can fully own a mainland company. "${f.activity}" does not match a restricted group on the official list.`, cites: ['own-100'] }; } },
  { id: 'licence', title: 'Activity and licence', when: (f) => f.setup === 'mainland', needs: ['activity'], run: (f) => ({ status: 'ACTION', text: `Find the official activity that matches "${f.activity}". It decides your legal form and licence type.`, cites: ['main-steps'] }) },
  { id: 'approval', title: 'Approval for foreign investors', when: (f) => f.setup === 'mainland', needs: ['homeCountry'], run: (f) => /emirates/i.test(f.homeCountry) ? { status: 'OK', text: 'This approval is asked of foreign investors only.', cites: ['main-gdrfa'] }
    : { status: 'ACTION', text: 'Get the residency authority’s approval first, then the initial approval. The initial approval alone does not let you start trading.', cites: ['main-gdrfa', 'main-initial'] } },
  { id: 'fz-entity', title: 'Company type in the free zone', when: (f) => f.setup === 'free zone', needs: [], run: () => ({ status: 'ACTION', text: 'Ask your free zone which company types it registers. The types differ per zone.', cites: ['fz-entity'] }) },
  { id: 'fz-mainland', title: 'Selling to the mainland from a free zone', when: (f) => f.setup === 'free zone', needs: ['mainlandCustomers'], run: (f) => f.mainlandCustomers ? { status: 'EXPERT', text: 'The free zone tax incentives are for businesses that do not conduct business set up on the mainland. You plan mainland customers, so ask a tax adviser before you rely on them.', cites: ['ct-fz'] }
    : { status: 'OK', text: 'You plan no mainland customers, which is one condition for the free zone tax incentives. The other regulatory requirements still apply.', cites: ['ct-fz'] } },
  { id: 'vat', title: 'VAT registration', when: () => true, needs: ['setup', 'suppliesAed'], run(f) {
    const n = f.suppliesAed, z = f.setup === 'free zone' ? ['vat-zones'] : [];
    if (f.setup === 'no company yet') return n > 0 ? { status: 'ACTION', text: 'A business outside the UAE must register for VAT whatever the amount, unless someone else in the UAE has to pay the tax on these sales.', cites: ['vat-foreign'] } : { status: 'OK', text: 'You expect no taxable sales in the UAE, so this rule does not apply yet.', cites: ['vat-foreign'] };
    if (n > 375000) return { status: 'ACTION', text: `You must register: ${aed(n)} is above the limit of AED 375,000 per year.`, cites: ['vat-uae', ...z] };
    if (n > 187500) return { status: 'OPTION', text: `You may register: ${aed(n)} is above AED 187,500 but not above AED 375,000.`, cites: ['vat-optional', 'vat-uae', ...z] };
    return { status: 'OK', text: `No registration needed at ${aed(n)}. Check again when you pass AED 187,500.`, cites: ['vat-optional', 'vat-uae', ...z] }; } },
  { id: 'corporate-tax', title: 'Corporate tax', when: () => true, needs: ['setup', 'profitAed'], run(f) {
    if (f.setup === 'no company yet') return { status: 'EXPERT', text: 'A foreign entity is taxed only if it does business in the UAE in an ongoing or regular manner. Whether that is your case needs a tax adviser.', cites: ['ct-foreign'] };
    const tax = Math.max(0, Math.round((f.profitAed - 375000) * 0.09)); const fz = f.setup === 'free zone';
    return { status: tax ? 'ACTION' : 'OK', text: `Standard rates on ${aed(f.profitAed)} give about ${aed(tax)} per year: 0% up to AED 375,000 and 9% above it.${fz ? ' Free zone incentives could change this.' : ''}`, cites: ['ct-zero', 'ct-nine', ...(fz ? ['ct-fz'] : [])] }; } },
  { id: 'tender', title: 'Federal government contracts', when: (f) => f.tender !== false, needs: ['tender'], run: (f) => ({ status: 'ACTION', text: `Register in the Federal Supplier Register before you bid.${f.setup === 'no company yet' ? ' Companies based outside the UAE can register too.' : ''} Activation takes up to 30 working days once your file is complete. Renew every year.`, cites: ['ten-register', 'ten-30', 'ten-renew', ...(f.setup === 'no company yet' ? ['ten-foreign'] : [])] }) },
  { id: 'hiring', title: 'Hiring staff', when: (f) => f.setup === 'mainland' && f.employees !== 0, needs: ['employees'], run: (f) => ({ status: 'ACTION', text: `Register the company with the labour ministry first. Plan bank guarantees of ${aed(3000 * f.employees)} for ${f.employees} ${f.employees === 1 ? 'person' : 'people'} (AED 3,000 each).`, cites: ['emp-file', 'emp-bond'] }) },
  { id: 'trade-name', title: 'Trade name', when: (f) => f.setup === 'mainland', needs: ['tradeName'], run(f) {
    const ok = SUFFIX.test(f.tradeName.trim());
    return { status: 'ACTION', text: ok ? `"${f.tradeName}" ends with a legal form, as required. Check with the authority that nobody has registered it.` : `"${f.tradeName}" does not end with a legal form such as LLC. Add it, then check that nobody has registered the name.`, cites: ['name-suffix', 'name-content'] }; } },
];
