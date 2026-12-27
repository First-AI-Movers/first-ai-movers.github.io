// Deploys the Worker. Run it through the secrets guard, which supplies CF_WORKERS_DEPLOY_CYBERPORT_DEMO and
// OPENROUTER_CYBERPORT_DEMO_ZERO_SPEND. No value is printed, and the key goes to wrangler on standard input only.
// node worker/deploy.mjs [log file]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const need = ['CF_WORKERS_DEPLOY_CYBERPORT_DEMO', 'OPENROUTER_CYBERPORT_DEMO_ZERO_SPEND'];
const missing = need.filter((k) => !process.env[k]); if (missing.length) { console.error(`missing: ${missing.join(', ')}`); process.exit(2); }
const key = process.env.OPENROUTER_CYBERPORT_DEMO_ZERO_SPEND;
const info = await (await fetch('https://openrouter.ai/api/v1/key', { headers: { authorization: `Bearer ${key}` } })).json();
if (info?.data?.limit !== 0) { console.error('refused: the demo key must have a spending limit of 0'); process.exit(3); }
// The deploy token must see exactly one account. The worker goes there.
const seen = await (await fetch('https://api.cloudflare.com/client/v4/accounts', { headers: { authorization: `Bearer ${process.env.CF_WORKERS_DEPLOY_CYBERPORT_DEMO}` } })).json();
if (seen?.result?.length !== 1) { console.error('refused: the deploy token must see exactly one account'); process.exit(4); }
const log = process.argv[2] ? fs.openSync(process.argv[2], 'a') : 'inherit';
const env = { ...process.env, CLOUDFLARE_API_TOKEN: process.env.CF_WORKERS_DEPLOY_CYBERPORT_DEMO, CLOUDFLARE_ACCOUNT_ID: seen.result[0].id }; delete env.OPENROUTER_CYBERPORT_DEMO_ZERO_SPEND; delete env.CF_WORKERS_DEPLOY_CYBERPORT_DEMO;
const run = (args, input) => { const r = spawnSync('npx', ['--yes', 'wrangler@4', ...args], { cwd: fileURLToPath(new URL('.', import.meta.url)), env, input, stdio: [input ? 'pipe' : 'ignore', log, log] }); if (r.status) process.exit(r.status || 1); };
run(['deploy']); run(['secret', 'put', 'OPENROUTER_API_KEY'], key);
