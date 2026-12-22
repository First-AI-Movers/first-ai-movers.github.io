# AssureGate — AI Compliance & Document Assurance Triage (AWS Amplify)

Built for the **AWS Amplify Your Ideas Hackathon** (Workplace Efficiency / Commercial Potential category) by First AI Movers (Hernani Holding B.V.).

## What It Does
Paste an AI system card, vendor RFP response, or deployment brief to run an instant, deterministic **EU AI Act & Enterprise Assurance** pre-flight check directly in the browser:

- **Risk-tier classification:** flags Minimal/Limited Risk, EU AI Act Annex III High-Risk Candidates, and Article 5 Prohibited signals.
- **6-control assurance scorecard (0–100):** checks Human Oversight, Data Governance, Audit Traceability, User Transparency, Cybersecurity/Robustness, and Post-Market Monitoring with exact clause evidence and prioritized remediations.
- **One-click export:** downloads a Markdown or JSON audit report.
- **Zero-cost static architecture:** compiles to two ES-module files (`dist/index.html` and `dist/triage.mjs`, under 10 KB total) for **$0/month** hosting on the AWS Amplify Free Tier.

## AWS Agent Toolkit Integration
Built with the official `aws-amplify` skill installed from `https://github.com/aws/agent-toolkit-for-aws`.

## Local Validation & Build (Zero External Dependencies)
```bash
npm test
npm run build
```

## License
MIT — see [LICENSE](./LICENSE).
