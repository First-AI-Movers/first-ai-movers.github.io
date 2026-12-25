# AWS Amplify Hosting Deployment Runbook (Manual Static ZIP)

This runbook follows the AWS Agent Toolkit `aws-amplify` skill (`aws-core@claude-plugins-official`, v1.4.0):

- Because this project uses `amplify.yml` (pure static web frontend, no `amplify.jsonc` and no backend), it uses the **AWS Amplify Hosting CLI (`aws amplify`)** and never mixes `aws amplifygen3` commands.
- No backend resources, databases, IAM service roles, custom WAF Web ACLs, or paid add-ons are created.
- Cost posture: hosting allowances depend on the AWS account's Amplify plan — inspect the live [AWS Amplify Pricing](https://aws.amazon.com/amplify/pricing/) page before deploying; do not hardcode or guess account billing tiers.

## Prerequisites & Hard Gate

**Do NOT deploy until an Amplify-scoped IAM access key for the First AI Movers AWS account exists in Doppler.**

1. **Human boundary (principal):** Sign in to the First AI Movers AWS Console (never type passwords, pass AWS security checks, accept terms, or create accounts from an agent session).
2. **Secrets executor (Issue #3833):** Mint a narrowly scoped IAM access key restricted to Amplify Hosting (`amplify:CreateApp`, `amplify:ListApps`, `amplify:GetApp`, `amplify:CreateBranch`, `amplify:GetBranch`, `amplify:CreateDeployment`, `amplify:StartDeployment`, `amplify:GetJob`, plus `sts:GetCallerIdentity`) — **never a root access key** — and store it in Doppler.
3. **Prerequisites on the executing Development Cell:** `node` (>= 18.19 / 22+), `python3`, `curl`, and AWS CLI v2 (`aws --version`).

## Step 1 — Dry-Run Verification (Safe Without AWS Credentials)

From `competitions/amplify-assuregate/`:

```bash
bash scripts/deploy-amplify-zip.sh --dry-run
```

This runs `npm test` (8 unit tests), runs `npm run build` (`dist/index.html` + `dist/triage.mjs`), packages the contents of `dist/` at archive root into `dist.zip`, verifies both files exist at root, and prints the exact AWS CLI commands without calling AWS.

## Step 2 — Execute Free-Tier Static ZIP Deployment

Once the Amplify-scoped IAM key exists in Doppler, run on a Development Cell through the Doppler runtime guard (never printing secret values or AWS account IDs):

```bash
bash scripts/deploy-amplify-zip.sh --execute
```

### Exact AWS API Sequence Executed

1. **Credential check (silent):** `aws sts get-caller-identity --region "$AWS_REGION" >/dev/null`
2. **Create or reuse app:** `aws amplify create-app --name assuregate-amplify --platform WEB --region "$AWS_REGION"`
3. **Create or reuse `main` branch:** `aws amplify create-branch --app-id "$APP_ID" --branch-name main --region "$AWS_REGION"`
4. **Create manual deployment slot:** `aws amplify create-deployment --app-id "$APP_ID" --branch-name main --region "$AWS_REGION"` -> returns `jobId` and pre-signed `zipUploadUrl`.
5. **Upload `dist.zip`:** `curl -fsSL -X PUT -H "Content-Type: application/zip" --upload-file dist.zip "$ZIP_UPLOAD_URL"`
6. **Start deployment:** `aws amplify start-deployment --app-id "$APP_ID" --branch-name main --job-id "$JOB_ID" --region "$AWS_REGION"`
7. **Verify job & live HTTPS readback:** poll `aws amplify get-job` until `SUCCEED`, then verify HTTP `200` on `https://main.<app-id>.amplifyapp.com`.

## Step 3 — Post-Deploy Checks Before Recording the Demo Video

1. Open the live `https://main.<app-id>.amplifyapp.com` URL in a real browser.
2. Confirm all three sample presets work:
   - **High-Risk Compliant** scores `100/100` (`High-Risk Candidate (EU AI Act Annex III)`).
   - **Negated Vendor Claims** scores `0/100` with `6 explicitly negated` controls (including `"No human oversight is configured today."`).
   - **Prohibited Art. 5 Signal** flags `Potentially Prohibited (EU AI Act Art. 5 — Halt & Legal Review)`.
3. Verify Markdown and JSON report downloads work cleanly.
4. Record the demo video against the live running URL only (see `VIDEO-SCRIPT.md`), then update `README.md` and `ARTICLE-BUILDER-CENTER.md` with the verified live URL.
