import { DurableObject } from 'cloudflare:workers';
import { handle } from './handler.js';
import { meter, network } from './meter.js';

// One counter for all visitors. It holds today's numbers only and empties itself after midnight UTC.
export class Meter extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.m = meter(ctx.storage, { calls: Number(env.DAILY_CALLS), visitor: Number(env.VISITOR_DAILY), minute: Number(env.VISITOR_MINUTE) }); }
  left(name) { return this.m.left(name); }
  take(name) { return this.m.take(name); }
  visitor(ip) { return this.m.visitor(ip); }
  alarm() { return this.ctx.storage.deleteAll(); }
}
export default {
  fetch(request, env) {
    const m = env.METER.get(env.METER.idFromName('all'));
    return handle(request, env, { minute: async (ip) => (await env.VISITOR.limit({ key: network(ip) })).success, day: (ip) => m.visitor(network(ip)), take: (n) => m.take(n), left: (n) => m.left(n) });
  },
};
