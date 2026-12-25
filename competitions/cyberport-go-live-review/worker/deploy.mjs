// Deploys the Worker. Run it through the secrets guard, which supplies CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and
// GOLIVE_DEMO_OPENROUTER_KEY. No value is printed, and the key goes to wrangler on standard input only.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const need = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'GOLIVE_DEMO_OPENROUTER_KEY'];
const missing = need.filter((k) => !process.env[k]); if (missing.length) { console.error(`missing: ${missing.join(', ')}`); process.exit(2); }
const key = process.env.GOLIVE_DEMO_OPENROUTER_KEY;
const info = await (await fetch('https://openrouter.ai/api/v1/key', { headers: { authorization: `Bearer ${key}` } })).json();
if (info?.data?.limit !== 0) { console.error('refused: the demo key must have a spending limit of 0'); process.exit(3); }
const env = { ...process.env }; delete env.GOLIVE_DEMO_OPENROUTER_KEY;
const run = (args, input) => { const r = spawnSync('npx', ['--yes', 'wrangler@4', ...args], { cwd: fileURLToPath(new URL('.', import.meta.url)), env, input, stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] }); if (r.status) process.exit(r.status || 1); };
run(['deploy']); run(['secret', 'put', 'OPENROUTER_API_KEY'], key);
