# AssureGate — AI Compliance & Document Assurance Triage (AWS Amplify)

Built for the **AWS Builder Center "Amplify Your Ideas" Hackathon** (Workplace Efficiency / Commercial Potential category) by First AI Movers (Hernani Holding B.V.).

## What It Does
Paste an AI system card, vendor RFP response, or deployment brief to run an instant, deterministic, **browser-local EU AI Act & Enterprise Assurance** pre-flight check (no document text leaves your browser):

- **Risk-tier classification (negation-aware):** flags Minimal/Limited Risk, EU AI Act Annex III High-Risk Candidates, and Article 5 Prohibited signals while ignoring negated disclaimers (e.g. `"does not perform social scoring"`).
- **Negation-aware 6-control assurance scorecard (0–100):** evaluates Human Oversight, Data Governance, Audit Traceability, User Transparency, Cybersecurity/Robustness, and Post-Market Monitoring. Explicitly negated controls (e.g. `"no human oversight"`, `"audit logging is disabled"`, `"data governance: none"`) score **0 points** and are flagged as `NEGATED`; contradictory documents fail closed as `CONFLICT`.
- **Safe DOM rendering & one-click export:** renders all untrusted user text via `textContent` (no `innerHTML`), includes three built-in sample scenarios, and exports Markdown or JSON triage reports.
- **Zero-dependency static build:** compiles to two ES-module files (`dist/index.html` at 11,231 B and `dist/triage.mjs` at 11,080 B — 22,311 B uncompressed; 8,053 B zipped in `dist.zip`) prepared for manual static ZIP hosting on AWS Amplify (`CreateDeployment` + `StartDeployment`). Hosting allowances depend on your AWS account plan; see [AWS Amplify Pricing](https://aws.amazon.com/amplify/pricing/).

## AWS Agent Toolkit Integration (Verified)
- Installed `aws-core@claude-plugins-official` (`1.4.0`) from the official Claude plugins marketplace (`anthropics/claude-plugins-official`) and consulted its bundled `aws-amplify` skill (`SKILL.md`, `references/gen2.md`, `references/gen2-hosting.md`, `references/what-not-to-do.md`, `references/getting-started.md`, `references/core-app.md`, `references/deployment-deploy.md`).
- Full sanitized installation output, installed skill SHA-256 digests, and skill-driven architectural changes are recorded in [AWS-TOOLKIT-PROOF.md](./AWS-TOOLKIT-PROOF.md).

## Current Deployment Status
- **Local tests & build:** verified (`8/8` passing in `node --test`, `dist/` built and dry-run zip packaged via `scripts/deploy-amplify-zip.sh --dry-run`).
- **Live AWS Amplify deployment:** **not yet deployed.** Deployment is gated on an Amplify-scoped IAM access key in Doppler (provisioned by the Issue #3833 secrets executor after the principal's AWS Console sign-in). See [AMPLIFY-DEPLOY-RUNBOOK.md](./AMPLIFY-DEPLOY-RUNBOOK.md) for the exact manual ZIP deployment sequence (`CreateDeployment` / `StartDeployment`).
- **Demo video:** **not yet recorded** (will be recorded only against the live running Amplify app once deployed; see [VIDEO-SCRIPT.md](./VIDEO-SCRIPT.md)).

## Local Validation, Build & Deploy Dry-Run (Zero External Dependencies)
```bash
npm test
npm run build
bash scripts/deploy-amplify-zip.sh --dry-run
```

## License
MIT — see [LICENSE](./LICENSE).
