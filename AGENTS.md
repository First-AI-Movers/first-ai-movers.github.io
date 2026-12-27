# AGENTS.md — `first-ai-movers.github.io`

Instruction surface for any AI coding agent working in this repository. It is
deliberately thin: `README.md` already carries this repository's scope discipline,
file inventory and validation checklist, and restating them here would create two
owners for one fact. Read it.

## The two things the README does not say

**A merge deploys.** This repository *is* the live site at
<https://first-ai-movers.github.io/>. A push to `main` publishes through GitHub
Pages — there is no staging step and no build to fail first. A broken link, a
malformed `sitemap.xml` or an invalid JSON-LD block is live the moment it merges,
so run the README's **Validation** list before you commit, not after.

**This is a public repository, and its whole job is a boundary.** The README's
**Scope discipline** section is the load-bearing rule: this bridge links only to
public, verified surfaces, and the organization's private repositories are
deliberately not linked from it. Adding a link is not a formatting change — it is
a disclosure decision. The same applies to `llms.txt`, which is read by AI answer
engines and is where an internal detail would travel furthest.

## PR lifecycle

Open the PR ready through the machine route (`scripts/machine_pr/publish.py` in
`First-AI-Movers/agent-toolkit`), arm squash auto-merge in the same step while
the gate is still pending (GitHub refuses to arm an already-mergeable PR), and
request the check (`python3 scripts/admission_judge/__main__.py ask --pr <N>`).
Do not request review, do not wait. `aeos-merge-judge` (GitHub App 5453110) is
the one merge-blocking check. End every commit message with the canonical
attribution trailer from `First-AI-Movers/agent-toolkit/AGENTS.md`.

An admitted Issue is the authorization for the work it describes. There are no
authorization levels and no per-turn approval phrases. Mechanical domain or DNS
work within that authority follows the existing procedure. A new domain, wider
authority, new legal or financial commitment, or a publication or disclosure
decision that has not been made remains a principal decision. Follow the
`AUTONOMOUS-MAIN-2031` continuation rules in
`First-AI-Movers/agent-toolkit/AGENTS.md` (a pending PR, gate, or review is
never a session terminal; successors reconstruct from GitHub and `main`).

## Constraints the stack imposes

Static HTML and CSS. **No JavaScript, no build system, no framework, no external
dependency, system fonts only.** That is a deliberate property of a bridge page,
not an omission waiting to be fixed — adding a bundler or a font CDN would be a
regression. Keep one `<h1>` and a monotonic heading order.

## Where durable canon lives

Live work state — what is planned, blocked or done — is in GitHub Issues, not in
this repository. Organization-wide contribution and security defaults come from
`First-AI-Movers/.github`.
