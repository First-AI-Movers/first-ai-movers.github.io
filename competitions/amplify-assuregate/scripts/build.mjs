import { mkdirSync, copyFileSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
copyFileSync('src/index.html', 'dist/index.html');
copyFileSync('src/triage.mjs', 'dist/triage.mjs');
console.log('Built dist/index.html and dist/triage.mjs for AWS Amplify.');
