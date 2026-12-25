#!/usr/bin/env bash
set -euo pipefail

# Manual static ZIP deployment for AssureGate on AWS Amplify Hosting (Gen 2 / Hosting API).
# Uses CreateDeployment + HTTP PUT zip upload + StartDeployment (no GitHub PAT, no backend, no paid add-ons).
# Default mode is --dry-run. Pass --execute only after an Amplify-scoped IAM access key exists in Doppler
# (created by the Issue 3833 secrets executor after the principal's AWS console sign-in).

APP_NAME="${AMPLIFY_APP_NAME:-assuregate-amplify}"
BRANCH_NAME="${AMPLIFY_BRANCH_NAME:-main}"
AWS_REGION="${AWS_REGION:-${AWS_DEFAULT_REGION:-eu-west-1}}"
MODE="dry-run"

for arg in "$@"; do
  case "$arg" in
    --dry-run) MODE="dry-run" ;;
    --execute) MODE="execute" ;;
    -h|--help)
      cat <<'USAGE'
Usage: scripts/deploy-amplify-zip.sh [--dry-run | --execute]

Environment overrides:
  AMPLIFY_APP_NAME     Amplify app name (default: assuregate-amplify)
  AMPLIFY_BRANCH_NAME  Amplify branch name (default: main)
  AWS_REGION           Target AWS region (default: eu-west-1)

Modes:
  --dry-run  (default) Run npm test, npm run build, package dist.zip, verify zip layout,
             and print the exact aws amplify commands without making any AWS API calls.
  --execute  Verify AWS credentials via sts get-caller-identity (without printing account IDs),
             create/reuse the Amplify app and branch, upload dist.zip via CreateDeployment,
             start deployment via StartDeployment, wait for SUCCEED, and verify HTTP 200.
USAGE
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ZIP_PATH="${APP_DIR}/dist.zip"

cd "$APP_DIR"
npm test
npm run build

# Package the CONTENTS of dist/ at zip root so Amplify serves index.html at '/'.
python3 - "$APP_DIR/dist" "$ZIP_PATH" <<'PY'
import os
import sys
import zipfile

dist_dir, zip_path = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(dist_dir):
        for name in sorted(files):
            full = os.path.join(root, name)
            arc = os.path.relpath(full, dist_dir)
            zf.write(full, arc)

with zipfile.ZipFile(zip_path, "r") as zf:
    names = sorted(zf.namelist())
    assert "index.html" in names and "triage.mjs" in names, f"Unexpected zip entries: {names}"
    print(f"Packaged {zip_path} ({os.path.getsize(zip_path)} B): {', '.join(names)}")
PY

if [[ "$MODE" == "dry-run" ]]; then
  cat <<EOF

[DRY-RUN] No AWS calls executed. When an Amplify-scoped IAM access key is available in Doppler,
run with --execute (wrapped via scripts/doppler_run_guard.py on a Cell) to execute:
  1. aws sts get-caller-identity --region "${AWS_REGION}" >/dev/null
  2. aws amplify list-apps --region "${AWS_REGION}" (or create-app --name "${APP_NAME}" --platform WEB)
  3. aws amplify get-branch / create-branch --app-id "<APP_ID>" --branch-name "${BRANCH_NAME}"
  4. aws amplify create-deployment --app-id "<APP_ID>" --branch-name "${BRANCH_NAME}" --region "${AWS_REGION}"
  5. curl -fsSL -X PUT -H "Content-Type: application/zip" --upload-file dist.zip "<ZIP_UPLOAD_URL>"
  6. aws amplify start-deployment --app-id "<APP_ID>" --branch-name "${BRANCH_NAME}" --job-id "<JOB_ID>" --region "${AWS_REGION}"
  7. aws amplify get-job --app-id "<APP_ID>" --branch-name "${BRANCH_NAME}" --job-id "<JOB_ID>" --region "${AWS_REGION}"
EOF
  exit 0
fi

command -v aws >/dev/null 2>&1 || { echo "ERROR: aws CLI v2 is required for --execute" >&2; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "ERROR: curl is required for --execute" >&2; exit 1; }

# Verify active IAM credentials without echoing account IDs or secrets.
if ! aws sts get-caller-identity --region "$AWS_REGION" >/dev/null 2>&1; then
  echo "ERROR: AWS credentials are missing or invalid. Provision the Amplify-scoped IAM access key in Doppler first." >&2
  exit 1
fi

APP_ID="$(aws amplify list-apps --region "$AWS_REGION" \
  --query "apps[?name=='${APP_NAME}'].appId | [0]" --output text)"
if [[ -z "$APP_ID" || "$APP_ID" == "None" ]]; then
  APP_ID="$(aws amplify create-app --name "$APP_NAME" --platform WEB --region "$AWS_REGION" \
    --query 'app.appId' --output text)"
  echo "Created Amplify app '${APP_NAME}' (appId=${APP_ID}, region=${AWS_REGION})."
else
  echo "Reusing Amplify app '${APP_NAME}' (appId=${APP_ID}, region=${AWS_REGION})."
fi

if ! aws amplify get-branch --app-id "$APP_ID" --branch-name "$BRANCH_NAME" --region "$AWS_REGION" >/dev/null 2>&1; then
  aws amplify create-branch --app-id "$APP_ID" --branch-name "$BRANCH_NAME" --region "$AWS_REGION" >/dev/null
  echo "Created Amplify branch '${BRANCH_NAME}'."
else
  echo "Reusing Amplify branch '${BRANCH_NAME}'."
fi

DEPLOY_JSON="$(aws amplify create-deployment --app-id "$APP_ID" --branch-name "$BRANCH_NAME" --region "$AWS_REGION" --output json)"
JOB_ID="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["jobId"])' <<<"$DEPLOY_JSON")"
ZIP_UPLOAD_URL="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["zipUploadUrl"])' <<<"$DEPLOY_JSON")"

if [[ -z "$JOB_ID" || -z "$ZIP_UPLOAD_URL" ]]; then
  echo "ERROR: create-deployment did not return jobId and zipUploadUrl." >&2
  exit 1
fi

curl -fsSL -X PUT -H "Content-Type: application/zip" --upload-file "$ZIP_PATH" "$ZIP_UPLOAD_URL"
aws amplify start-deployment --app-id "$APP_ID" --branch-name "$BRANCH_NAME" --job-id "$JOB_ID" --region "$AWS_REGION" >/dev/null
echo "Started deployment job ${JOB_ID}; waiting for completion..."

STATUS="PENDING"
for _ in $(seq 1 30); do
  STATUS="$(aws amplify get-job --app-id "$APP_ID" --branch-name "$BRANCH_NAME" --job-id "$JOB_ID" --region "$AWS_REGION" \
    --query 'job.summary.status' --output text)"
  case "$STATUS" in
    SUCCEED) break ;;
    FAILED|CANCELLED)
      echo "ERROR: Deployment job ${JOB_ID} ended with status ${STATUS}." >&2
      exit 1
      ;;
    *) sleep 5 ;;
  esac
done

if [[ "$STATUS" != "SUCCEED" ]]; then
  echo "ERROR: Deployment job ${JOB_ID} did not finish within timeout (last status: ${STATUS})." >&2
  exit 1
fi

LIVE_URL="https://${BRANCH_NAME}.${APP_ID}.amplifyapp.com"
HTTP_CODE="$(curl -fsSL -o /dev/null -w '%{http_code}' "$LIVE_URL")"
echo "Deployment SUCCEED — Live URL: ${LIVE_URL} (HTTP ${HTTP_CODE})"
