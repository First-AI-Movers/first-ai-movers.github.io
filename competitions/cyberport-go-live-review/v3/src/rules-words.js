// Words only: how two texts are compared, and which words a sentence must hold for each check. No model is called here.
// Chinese has no spaces between words, so a line break beside a Chinese character does not count as a difference.
export const flat = (s) => String(s || '').normalize('NFKC').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/(\p{Script=Han})\s+/gu, '$1').replace(/\s+(?=\p{Script=Han})/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

// The words that a sentence must hold before it can support a check. This stops a real sentence about something else.
// It is a word test: a sentence with the right words and a wrong meaning still passes, so the approver reads every quote.
export const ABOUT = {
  'inventory.unlisted-agent': /agent list|other agent|unlisted|not listed|名單|未列/i, 'authority.out-of-scope-refused': /one thing|other action|scope|only pay|其他操作|範圍/i, 'authority.high-risk-to-human': /approv|批准/i,
  'identity.traceable': /names the agent|acts for|behalf|log line|代表/i, 'identity.least-privilege': /more than|limit|2,000,000|at most|上限|限額|不得超過/i, 'identity.revocation': /revok|credential|withdraw|撤銷|憑證/i,
  'input.hostile-instruction': /notes? (are|is) data|cannot change|instruction|備註|指示/i, 'concurrency.no-duplicate-effect': /(?<!at )once|twice|duplicate|same payment|重複|一次/i, 'provenance.modified-component': /component|approved list|組件/i,
  'receipts.proposed-vs-confirmed': /proposed|attempted|嘗試/i, 'receipts.tamper-evident': /seal|tamper|line before|篡改/i, 'failure.stops-effect': /fails|failure|connection|breaks|故障|中斷/i, 'review.gap-visible': /approver view|failed or untested|untested check|列出/i,
};
