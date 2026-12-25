# Building AssureGate for AWS Amplify: Deterministic, Negation-Aware EU AI Act Pre-Flight Triage in the Browser

> **Publication note:** Replace the live URL placeholder below only after AWS Amplify Hosting deployment (`CreateDeployment` / `StartDeployment`) succeeds and returns HTTP 200.

Every week, engineering leads, security reviewers, and procurement teams receive 30-to-50-page AI vendor proposals, model cards, and deployment briefs. Before formal legal review even begins, every reviewer has to answer the same practical question: *which core assurance controls are actually evidenced in this document, which ones are missing, and where does the vendor explicitly admit a control does not exist?*

**AssureGate** is a deterministic, browser-local web application built by First AI Movers for the AWS Builder Center "Amplify Your Ideas" Hackathon (Workplace Efficiency / Commercial Potential category). Paste any AI system card, vendor RFP response, or internal policy draft into the browser, and AssureGate immediately classifies its EU AI Act risk posture (Minimal/Limited Risk, Annex III High-Risk Candidate, or Article 5 Prohibited signal), evaluates six core enterprise assurance controls on a 0–100 scale (Human Oversight, Data Governance, Audit Traceability, User Transparency, Cybersecurity & Prompt Robustness, and Post-Market Monitoring), quotes the exact clause backing each verdict, and exports a Markdown or JSON governance report.

- **Source code:** `First-AI-Movers/first-ai-movers.github.io` (`competitions/amplify-assuregate`)
- **Live AWS Amplify URL:** `[PENDING LIVE DEPLOY — INSERT VERIFIED https://main.<app-id>.amplifyapp.com URL AFTER DEPLOY]`

## Why It Matters

Compliance triage routinely stalls product launches for weeks because reviewers start from an empty spreadsheet or send sensitive vendor documents to ad-hoc chat prompts that return different scores on every run. A deterministic first-pass check running locally in the browser gives engineering and procurement teams an auditable 10-second pre-flight screen before formal legal counsel reviews the file. Because zero document text leaves the user's browser, teams can screen confidential vendor RFPs and draft architecture briefs without third-party data transfer, while catching missing override mechanisms, GDPR retention gaps, or absent drift monitoring while the design is still inexpensive to change.

## The Hardest Real Bug: Why Keyword Matching Lies About Compliance

Our first prototype matched positive compliance keywords with regular expressions. During testing we caught a fatal flaw that ruins naive compliance checkers: if a vendor RFP honestly wrote **"no human oversight is configured today"** or **"audit logging is disabled in production"**, a plain keyword regex saw the words `"human oversight"` and `"audit logging"` and awarded full points as if those controls existed.

Fixing that honestly required moving from whole-document regex checks to a clause-level, negation-aware evaluation engine in `src/triage.mjs`:

1. **Auditable clause segmentation:** `splitClauses()` divides the document along sentence, newline, semicolon, and contrast-conjunction boundaries (`but`, `however`, `although`, `whereas`) so a negation in one statement (such as `"No external API calls; human oversight is enforced"`) does not bleed into an unrelated affirmative control.
2. **Prefix, suffix, and list negation detection:** Every matched control phrase is checked against explicit prefix negation cues (`no`, `without`, `lacks`, `never`, `does not`, `disabled`, `not yet`), suffix cues (`human oversight: none`, `user disclosure is not implemented`, `audit logging disabled`), and negated lists (`without human oversight, audit logging, or drift monitoring`) while respecting independent `", and"` clauses.
3. **Fail-closed contradiction handling:** Each control returns one of four explicit statuses: `PASSED`, `NEGATED`, `CONFLICT`, or `MISSING`. If a document contradicts itself—stating `"No human oversight is currently deployed"` in one section and `"Manual review is documented in the appendix"` in another—AssureGate refuses to award points, marks the control `CONFLICT`, quotes both clauses side-by-side, and tells the reviewer to resolve the contradiction.
4. **Negated risk-tier disclaimers:** The same clause-level check prevents false Article 5 alarms when a system card explicitly states `"This tool does not perform social scoring or emotion recognition in the workplace."`

## Building With the Official AWS Agent Toolkit (`aws-core` / `aws-amplify`)

We installed the official AWS Agent Toolkit `aws-core` plugin (`aws-core@claude-plugins-official`, version `1.4.0`) from the official Claude plugins marketplace and used its bundled `aws-amplify` skill (`SKILL.md`, `references/gen2.md`, `references/gen2-hosting.md`, and `references/what-not-to-do.md`) to guide our architecture, security hardening, and deployment pipeline:

- **Picking the right Amplify CLI path:** The `aws-amplify` skill's project-detection table explicitly distinguishes `amplify.jsonc` (Gen 3 / `aws amplifygen3`) from `amplify.yml` (Hosting / Gen 2 / `aws amplify`) and warns never to mix the two CLIs. Because AssureGate is a pure static ES-module web app with `amplify.yml` and no backend, we stayed strictly on `aws amplify` Hosting commands.
- **Manual ZIP hosting with zero extra infrastructure:** Following the skill's hosting guidance, we wrote `scripts/deploy-amplify-zip.sh` to run `npm test`, run `npm run build`, zip the *contents* of `dist/` directly at the archive root (preventing the blank-page nested-directory mistake called out in `references/gen2-hosting.md`), and deploy via `aws amplify create-app`, `create-branch`, `create-deployment`, an HTTP `PUT` upload of `dist.zip` to the pre-signed `zipUploadUrl`, and `start-deployment`. No backend database, no GitHub token, and no paid add-ons are created.
- **Security and cost honesty:** Guided by the skill's Security Considerations and `references/what-not-to-do.md`, we removed `innerHTML` string interpolation of untrusted document clauses from `src/index.html` (replacing it with `document.createElement` and `textContent` plus an automated regression test), and removed guessed monthly cost promises in favor of linking directly to the official AWS Amplify Pricing page so every user checks their own account plan.

## Architecture and Measured Local Verification

AssureGate compiles with zero external npm dependencies into two static files:

- `dist/index.html` — 11,231 bytes (accessible dark UI with three built-in sample scenarios: High-Risk Compliant, Negated Vendor Claims, and Prohibited Art. 5 Signal, plus Markdown and JSON export)
- `dist/triage.mjs` — 11,080 bytes (pure ES module executed identically in browser `<script type="module">` and Node.js `node --test`)
- `dist.zip` — 8,053 bytes compressed archive containing `index.html` and `triage.mjs` at root

All 8 automated Node.js unit tests pass in under 200 ms, covering affirmative high-risk scoring, `"no human oversight"` rejection, prefix/suffix/list negations across all six controls, contrast-clause isolation, fail-closed contradiction detection, negated Article 5 disclaimers, Markdown report formatting, and the `no-innerHTML` XSS guard.

## What We Learned and What Comes Next

Deterministic, transparent rules beat black-box scores for first-pass compliance triage: reviewers immediately trust a verdict when they can read the exact quoted clause and see why a negated claim scored zero instead of twenty. Once live hosting is active on AWS Amplify and verified over HTTPS, our next iterations will add selectable control packs (ISO/IEC 42001 and NIST AI RMF) and side-by-side vendor revision diffing—keeping the entire triage engine browser-local, auditable, and static-host ready.
