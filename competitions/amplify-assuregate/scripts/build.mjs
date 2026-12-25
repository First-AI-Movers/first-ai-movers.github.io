import { mkdirSync, copyFileSync, statSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
copyFileSync('src/index.html', 'dist/index.html');
copyFileSync('src/triage.mjs', 'dist/triage.mjs');

const htmlBytes = statSync('dist/index.html').size;
const jsBytes = statSync('dist/triage.mjs').size;
console.log(
  `Built dist/index.html (${htmlBytes} B) and dist/triage.mjs (${jsBytes} B) — total ${htmlBytes + jsBytes} B for AWS Amplify.`
);
