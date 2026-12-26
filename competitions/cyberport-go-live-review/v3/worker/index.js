import { DurableObject } from 'cloudflare:workers';
import { handle } from './handler.js';

// One counter for all visitors. It stores the date and a number, nothing else.
export class Meter extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS used (day TEXT PRIMARY KEY, calls INTEGER NOT NULL)'); }
  used(day) { return this.ctx.storage.sql.exec('SELECT calls FROM used WHERE day = ?', day).toArray()[0]?.calls || 0; }
  left() { return Number(this.env.DAILY_CALLS) - this.used(new Date().toISOString().slice(0, 10)); }
  take() {
    const day = new Date().toISOString().slice(0, 10); if (this.left() <= 0) return false;
    this.ctx.storage.sql.exec('DELETE FROM used WHERE day <> ?', day);
    this.ctx.storage.sql.exec('INSERT INTO used VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET calls = calls + 1', day); return true;
  }
}
export default {
  fetch(request, env, ctx) {
    const meter = env.METER.get(env.METER.idFromName('all'));
    return handle(request, env, { visitor: async (key) => (await env.VISITOR.limit({ key })).success, takeCall: () => meter.take(), callsLeft: () => meter.left(), waitUntil: (p) => ctx.waitUntil(p) });
  },
};
