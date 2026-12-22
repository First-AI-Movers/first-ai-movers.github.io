# Building AssureGate on AWS Amplify: Instant EU AI Act & Enterprise Assurance Triage for $0/Month

Every week, engineering teams and procurement leads receive 40-page AI vendor proposals, model cards, and deployment briefs—and struggle to answer one practical question before shipping: *Which assurance controls are actually evidenced, and which ones are missing?*

**AssureGate** is a fast, deterministic web application built for the AWS Amplify Your Ideas Hackathon (Workplace Efficiency / Commercial Potential category). Paste any AI system card, RFP response, or policy draft, and AssureGate immediately classifies its EU AI Act risk posture (Minimal/Limited, Annex III High-Risk Candidate, or Article 5 Prohibited signal), scores six core enterprise assurance controls out of 100 (Human Oversight, Data Governance, Audit Traceability, User Transparency, Cybersecurity/Robustness, and Post-Market Monitoring), highlights exact clause-level evidence, and exports a clean Markdown or JSON governance report.

## Why It Matters
Compliance reviews routinely stall product launches for weeks because reviewers start from a blank spreadsheet. By giving developers and buyers a 10-second pre-flight check before formal legal review, teams catch missing override mechanisms, GDPR retention gaps, or absent drift monitoring while the architecture is still cheap to fix.

## The "Aha" Moment
Our first instinct was to wire an LLM backend with vector storage and serverless queues. Halfway through scoping, we realized that **deterministic first-pass triage belongs in the browser**: zero data leaves the user's machine (critical for confidential vendor RFPs), latency drops from 15 seconds to 2 milliseconds, and every score is 100% reproducible and auditable. Pairing a zero-dependency ES-module engine (`src/triage.mjs`) with AWS Amplify's static hosting pipeline turned a multi-service architecture into a single `amplify.yml` build artifact.

## Community Tip That Helped
Keep the core domain logic in pure ES modules (`src/triage.mjs`) with Node's built-in `node --test` runner. The exact same file runs both in CI unit tests and directly inside the browser via `<script type="module">`, eliminating bundler drift and keeping cold builds under one second on AWS Amplify.

## What We Learned & Would Do Differently
Deterministic regex/rule engines excel at fast, zero-hallucination pre-flight checks, but nuanced policy clauses benefit from optional human annotations. Next, we would add customizable organization-specific control packs (ISO 42001, NIST AI RMF) and side-by-side diffing across vendor revisions.

## What It Costs to Run
**$0/month on the AWS Amplify Free Tier.** Because AssureGate compiles to two static files (`dist/index.html` and `dist/triage.mjs`, under 15 KB total) with zero runtime database or compute charges, it stays comfortably inside AWS Amplify's free build minutes, storage, and data transfer tier.
