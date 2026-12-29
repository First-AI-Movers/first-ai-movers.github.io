// The live part has ended (29 December 2026): do not run this script. It asks for no AI key and sets none.
// If it is run, the secrets guard supplies CF_WORKERS_DEPLOY_CYBERPORT_DEMO. No value is printed.
// node worker/deploy.mjs [log file]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const need = ['CF_WORKERS_DEPLOY_CYBERPORT_DEMO'];
const missing = need.filter((k) => !process.env[k]); if (missing.length) { console.error(`missing: ${missing.join(', ')}`); process.exit(2); }
// The deploy token must see exactly one account. The worker goes there.
const seen = await (await fetch('https://api.cloudflare.com/client/v4/accounts', { headers: { authorization: `Bearer ${process.env.CF_WORKERS_DEPLOY_CYBERPORT_DEMO}` } })).json();
if (seen?.result?.length !== 1) { console.error('refused: the deploy token must see exactly one account'); process.exit(4); }
const log = process.argv[2] ? fs.openSync(process.argv[2], 'a') : 'inherit';
const env = { ...process.env, CLOUDFLARE_API_TOKEN: process.env.CF_WORKERS_DEPLOY_CYBERPORT_DEMO, CLOUDFLARE_ACCOUNT_ID: seen.result[0].id }; delete env.CF_WORKERS_DEPLOY_CYBERPORT_DEMO;
const run = (args) => { const r = spawnSync('npx', ['--yes', 'wrangler@4', ...args], { cwd: fileURLToPath(new URL('.', import.meta.url)), env, stdio: ['ignore', log, log] }); if (r.status) process.exit(r.status || 1); };
run(['deploy']);
