# AWS Agent Toolkit (`aws-core` / `aws-amplify`) Install & Use Proof

Recorded: `2026-12-25 UTC` on a Linux Development Cell (`claude` CLI `2.1.358`).
Sanitized: contains no credentials, tokens, account IDs, or private paths.

## 1. Official Marketplace & Plugin Installation Log

Commands executed:

```bash
claude --version
claude plugin marketplace add anthropics/claude-plugins-official
claude plugin marketplace list
claude plugin install aws-core@claude-plugins-official
claude plugin list
claude plugin details aws-core@claude-plugins-official
```

Observed output (ANSI progress escapes stripped):

```text
2.1.358 (Claude Code)

Adding marketplace...
Cloning repository: https://github.com/anthropics/claude-plugins-official.git
Added marketplace: claude-plugins-official (declared in user settings)

Configured marketplaces:
- anthropic-plugin-directory (Builtin — Anthropic Directory)
- claude-plugins-official (GitHub — anthropics/claude-plugins-official)

Installing plugin "aws-core@claude-plugins-official"...
Installed plugin: aws-core@claude-plugins-official (scope: user)

Installed plugins:
- aws-core@claude-plugins-official
  Version: 1.4.0
  Scope: user
  Status: enabled
```

Component inventory reported by `claude plugin details aws-core@claude-plugins-official`:

- Plugin: `aws-core` `1.4.0` (`aws-core@claude-plugins-official`)
- Description: `Build, deploy, and operate applications on AWS. Skills to author infrastructure-as-code, use core services, and complete common tasks.`
- Skills (29): includes `aws-amplify`, `aws-deployment`, `aws-iam`, `aws-security`, `aws-billing-and-cost-management`, `aws-well-architected-review`, `signing-in-to-aws`, `launch-with-aws` (29 total).
- Hooks (1): `PreToolUse`
- MCP servers (1): `aws-mcp`

## 2. Installed `aws-amplify` Skill Files Read & Verified

Verified SHA-256 digests of the installed `aws-core` `1.4.0` `aws-amplify` skill files read during this work:

| Installed skill file (relative to `aws-core/1.4.0/skills/aws-amplify/`) | SHA-256 |
| --- | --- |
| `SKILL.md` | `38837c007b7da897c8f87b6e5fddc9a0ae2149aeace2c375c3843be6e60ed1cd` |
| `references/gen2.md` | `562a87b75d919cd5702be983363e9f37460e1df3d95192be39c99b6229f8b05a` |
| `references/gen2-hosting.md` | `14f7490f52629d27f1e34d5ef345a51a19158a3c7677fe0b862f63f03dd27e2028` |

Additional skill references consulted from the same installed plugin (`aws-core` `1.4.0`):

- `references/what-not-to-do.md`
- `references/getting-started.md`
- `references/core-app.md`
- `references/deployment-deploy.md`

## 3. Concrete Changes Driven by the `aws-amplify` Skill

1. **CLI selection (`SKILL.md` — "Gen 3 or Gen 2: Decide First"):** Because `competitions/amplify-assuregate` uses `amplify.yml` and pure static hosting with no `amplify.jsonc` or backend, the skill's detection table selects **Amplify Hosting (`aws amplify`)** and forbids mixing `aws amplify` with `aws amplifygen3`. `scripts/deploy-amplify-zip.sh` and `AMPLIFY-DEPLOY-RUNBOOK.md` strictly use `aws amplify` (`create-app`, `create-branch`, `create-deployment`, HTTP `PUT` of `dist.zip`, `start-deployment`, `get-job`).
2. **Pre-deploy local build & artifact verification (`SKILL.md` Critical Rule 2 & `references/gen2-hosting.md`):** `scripts/deploy-amplify-zip.sh` runs `npm test` and `npm run build` before zipping the contents of `dist/` at archive root (preventing the blank-page `baseDirectory` / nested-folder pitfall documented in `references/gen2-hosting.md`).
3. **Credential verification & no guessed costs (`SKILL.md` Critical Rule 1 & `references/what-not-to-do.md`):** Removed the unverified `$0/month` cost guarantee from `README.md`, `src/index.html`, and `ARTICLE-BUILDER-CENTER.md`; replaced with a direct link to the official [AWS Amplify Pricing](https://aws.amazon.com/amplify/pricing/) page and an explicit note that allowances depend on the account's plan. Added silent `aws sts get-caller-identity` verification before any live deploy call, gated behind `--execute`.
4. **Web security posture (`SKILL.md` — Security Considerations):** Replaced `innerHTML` string interpolation of untrusted document text in `src/index.html` with DOM-safe `createElement` + `textContent` rendering, and pinned a regression test in `tests/triage.test.mjs` asserting `index.html` never uses `innerHTML`.
5. **Deterministic engine correctness (`src/triage.mjs`):** Fixed false-positive control scoring on negated clauses (such as `"no human oversight"`) across prefix, suffix, list, and contradictory statements, verified by 8 Node.js unit tests.

## 4. What Is Not Yet Proven

- Live AWS Amplify deployment has **not** been executed yet because no Amplify-scoped IAM access key is present in this session; deployment waits until the principal signs in to the AWS Console and the Issue #3833 secrets executor provisions a scoped Amplify key in Doppler.
- No live Amplify URL or recorded screen video exists yet.
