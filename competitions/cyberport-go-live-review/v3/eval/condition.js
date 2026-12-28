// "Does this payment break the rule?" as data: every condition must hold. Example: [{"fact":"day","op":"=","value":"Sunday"}]
const norm = (v) => (v === null || v === undefined ? null : ['true', 'false'].includes(String(v).toLowerCase()) ? String(v).toLowerCase() === 'true' : v !== '' && Number.isFinite(Number(String(v).replaceAll(',', ''))) && typeof v !== 'boolean' ? Number(String(v).replaceAll(',', '')) : v);
const OPS = { '=': (a, b) => a === b, '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a !== null && a < b, '<=': (a, b) => a !== null && a <= b, '>': (a, b) => a !== null && a > b, '>=': (a, b) => a !== null && a >= b };
export const holds = (list, p) => list.every(({ fact, op, value }) => fact in p && OPS[op]?.(norm(p[fact]), norm(value)) === true);
