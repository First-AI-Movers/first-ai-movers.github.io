# AssureGate — Demo Video Script (Target: ~1:55)

> **Recording gate (mandatory):** Record this video **only** against the real, live running AWS Amplify URL (`https://main.<app-id>.amplifyapp.com`) after deployment succeeds and returns HTTP 200. Do **not** record mockups, slides pretending to be live hosting, or unverified screens.

## Pre-Recording Checklist

- Open the live deployed AWS Amplify URL in a clean browser window (1920x1080, zoom 100%, bookmarks bar hidden).
- Verify the address bar clearly shows the live `*.amplifyapp.com` HTTPS URL.
- Confirm all three sample presets (`High-Risk Compliant`, `Negated Vendor Claims`, `Prohibited Art. 5 Signal`) and both export buttons (`Download Markdown Report`, `Download JSON`) work before pressing Record.
- Keep narration crisp, plain English, zero fabricated metrics or unverified cost guarantees.

---

## Scene-by-Scene Script

### 0:00–0:20 — Hook & Problem (Live App Landing Screen)
- **Visual:** Show the live AssureGate page on `https://main.<app-id>.amplifyapp.com`, default sample loaded (`Clinical Intake Triage Assistant v1.2`, `High-Risk Candidate (EU AI Act Annex III)`, `100/100 · Ready for Governance Sign-off`).
- **Narration:**
  > "Engineering and procurement teams review dozens of AI vendor RFPs and model cards before launch, and compliance checks usually start from a blank spreadsheet. This is AssureGate—a deterministic, browser-local EU AI Act and enterprise assurance triage tool hosted as a pure static app on AWS Amplify. Nothing you paste here ever leaves your browser."

### 0:20–0:55 — Live Demo 1: Why Negation Awareness Matters
- **Visual:** Click **`Negated Vendor Claims (0/100)`** sample button. Scroll slowly over the textarea showing `"No human oversight is configured today. Audit logging is disabled in production. Without GDPR data governance..."`, then point to the results card: `High-Risk Candidate (EU AI Act Annex III)`, `0/100 · Not Ready — Critical Assurance Gaps`, `6 explicitly negated`, and red `NEGATED` tags quoting each exact clause.
- **Narration:**
  > "Naive compliance checkers fail on one simple trap: if a vendor writes 'no human oversight' or 'audit logging is disabled,' plain keyword matching awards full points anyway. Watch what happens when we load an unready hiring screener RFP. AssureGate parses every clause for prefix, suffix, and list negations. Instead of crediting 'no human oversight,' it scores zero, marks all six controls explicitly NEGATED, and quotes the exact admission so reviewers see the gap in seconds."

### 0:55–1:15 — Live Demo 2: Fail-Closed Contradictions & Prohibited Signals
- **Visual:** Click **`Prohibited Art. 5 Signal`** (`emotion recognition in the workplace` -> `Potentially Prohibited (EU AI Act Art. 5 — Halt & Legal Review)`). Then edit one line live to demonstrate contradiction handling (paste `"Manual review is in the appendix."` below `"Human oversight is not in place"` and click **`Run Assurance Triage`** -> Human Oversight switches to amber `CONFLICT`, still 0 points).
- **Narration:**
  > "It also flags EU AI Act Article 5 prohibited signals like workplace emotion recognition—while ignoring negated disclaimers such as 'does not perform social scoring.' And if a vendor contradicts itself in the same document, AssureGate fails closed as CONFLICT until a human resolves the discrepancy."

### 1:15–1:35 — Live Demo 3: Exportable Audit Artifact
- **Visual:** Click **`High-Risk Compliant (100/100)`**, then click **`Download Markdown Report`** and briefly open the downloaded `.md` file showing the structured Controls Matrix with quoted clause evidence.
- **Narration:**
  > "When the system card evidences all six controls, teams export a clean Markdown or JSON governance report with one click—ready to attach to a pull request, procurement ticket, or formal legal review."

### 1:35–1:55 — Built With AWS Agent Toolkit & Amplify Hosting
- **Visual:** Switch briefly to the repository view (`competitions/amplify-assuregate`) showing `src/triage.mjs`, `tests/triage.test.mjs`, `scripts/deploy-amplify-zip.sh`, and `AWS-TOOLKIT-PROOF.md`, then return to the live Amplify URL.
- **Narration:**
  > "We built and hardened AssureGate using the official AWS Agent Toolkit `aws-core` plugin and its `aws-amplify` skill—keeping the entire app a two-file, zero-dependency static build deployed via AWS Amplify Hosting's `CreateDeployment` and `StartDeployment` pipeline, with DOM-safe rendering and automated Node tests. Thanks for watching."
