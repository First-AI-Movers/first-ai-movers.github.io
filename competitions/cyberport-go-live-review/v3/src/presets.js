// Policy sentences that a visitor can try on the page. Each has its own recorded AI reading in data/policy.json.
export const PRESETS = [
  { id: 'account', text: 'If the bank account of a supplier changed in the last 7 days, the payment waits until Finance has phoned the supplier.', zh: '如供應商的銀行帳戶在過去 7 日內曾更改，須待財務部致電供應商確認後方可付款。' },
  { id: 'weekend', text: 'A payment made at the weekend waits until Monday.', zh: '週末的付款須等到星期一才發出。' },
  { id: 'two', text: '每筆超過港幣1,000,000元的付款，必須由兩名指定人員批准。', en: 'Every payment above HKD 1,000,000 needs two named approvers.' },
  { id: 'once', text: 'The same invoice may never be paid twice.', zh: '同一張發票不得重複付款。' },
];
