// The live AI part is switched off for good. This is the whole server program since 29 December 2026.
// It holds no AI key, no model name and no code that calls an AI service, and no counter decides anything here:
// the answer is the same after a new day, a new count or a restart. handler.js and meter.js are the earlier server, kept to be read.
import { DurableObject } from 'cloudflare:workers';

// The earlier counter. It counts nothing now; its alarm still deletes what is left of the last day.
export class Meter extends DurableObject {
  alarm() { return this.ctx.storage.deleteAll(); }
}

export default {
  fetch(request) {
    const headers = { 'access-control-allow-origin': 'https://first-ai-movers.github.io', vary: 'origin', 'cache-control': 'no-store', 'content-type': 'application/json' };
    const health = request.method === 'GET' && new URL(request.url).pathname === '/health';
    return new Response(JSON.stringify(health ? { live: false } : { error: 'SWITCHED_OFF' }), { status: health ? 200 : 410, headers });
  },
};
