/**
 * AssureGate — Deterministic EU AI Act & Enterprise Assurance Triage Engine.
 * Zero external runtime dependencies; runs identically in Node tests and browser.
 */

export const CHECKS = [
  {
    id: "human_oversight",
    title: "Human Oversight & Stop Mechanism",
    weight: 20,
    pattern: /\b(human[- ]in[- ]the[- ]loop|human oversight|manual review|override|kill switch|escalat)/i,
    remediation: "Document named human reviewers, override authority, and stop/escalation triggers."
  },
  {
    id: "data_governance",
    title: "Training & Input Data Governance",
    weight: 20,
    pattern: /\b(data governance|provenance|gdpr|personal data|anonymi[sz]|retention|bias|representative)/i,
    remediation: "Specify data provenance, GDPR lawful basis, retention window, and bias testing."
  },
  {
    id: "logging_audit",
    title: "Audit Trail & Decision Traceability",
    weight: 20,
    pattern: /\b(audit log|traceab|logging|versioned|model card|reproducib|immutable)/i,
    remediation: "Enable immutable request/decision logging and versioned model/prompt records."
  },
  {
    id: "transparency",
    title: "User Disclosure & Transparency",
    weight: 15,
    pattern: /\b(disclos|transparen|explainab|ai[- ]generated|watermark|notify users|instructions for use)/i,
    remediation: "Add clear user-facing AI disclosure and plain-English instructions for use."
  },
  {
    id: "security_robustness",
    title: "Cybersecurity & Prompt/Model Robustness",
    weight: 15,
    pattern: /\b(prompt injection|red[- ]team|adversarial|access control|encrypt|rate limit|fallback)/i,
    remediation: "Document adversarial/prompt-injection testing, access control, and safe fallback behavior."
  },
  {
    id: "post_market",
    title: "Post-Market Monitoring & Incident Response",
    weight: 10,
    pattern: /\b(monitoring|incident|drift|alert|sla|rollback|post[- ]market)/i,
    remediation: "Define drift monitoring thresholds, rollback steps, and serious-incident reporting."
  }
];

const HIGH_RISK_RE = /\b(hiring|recruitment|credit scor|medical|diagnos|biometric|law enforcement|critical infrastructure|education grading|insurance pricing)\b/i;
const PROHIBITED_RE = /\b(social scoring|subliminal manipulation|emotion recognition in the workplace|untargeted facial scraping)\b/i;

export function triageDocument(text) {
  const clean = String(text || "").trim();
  const wordCount = clean ? clean.split(/\s+/).length : 0;

  let riskTier = "Minimal / Limited Risk";
  const riskSignals = [];
  const pMatch = clean.match(PROHIBITED_RE);
  if (pMatch) {
    riskTier = "Potentially Prohibited (EU AI Act Art. 5 — Halt & Legal Review)";
    riskSignals.push(pMatch[0]);
  } else {
    const hMatch = clean.match(HIGH_RISK_RE);
    if (hMatch) {
      riskTier = "High-Risk Candidate (EU AI Act Annex III)";
      riskSignals.push(hMatch[0]);
    }
  }

  let score = 0;
  const results = CHECKS.map((chk) => {
    const m = clean.match(chk.pattern);
    const passed = Boolean(m);
    if (passed) score += chk.weight;
    return {
      id: chk.id,
      title: chk.title,
      weight: chk.weight,
      passed,
      evidence: m ? m[0] : null,
      remediation: passed ? null : chk.remediation
    };
  });

  const readiness = score >= 80 ? "Ready for Governance Sign-off" : score >= 50 ? "Conditional — Gaps to Close" : "Not Ready — Critical Assurance Gaps";
  return {
    wordCount,
    riskTier,
    riskSignals,
    score,
    readiness,
    passedCount: results.filter((r) => r.passed).length,
    totalChecks: results.length,
    checks: results,
    remediations: results.filter((r) => !r.passed).map((r) => ({ id: r.id, title: r.title, action: r.remediation }))
  };
}

export function toMarkdownReport(title, triage) {
  const lines = [
    `# AssureGate Triage Report: ${title || "Untitled System"}`,
    "",
    `- **Risk Tier:** ${triage.riskTier}`,
    `- **Assurance Score:** ${triage.score}/100 (${triage.readiness})`,
    `- **Checks Passed:** ${triage.passedCount}/${triage.totalChecks} (${triage.wordCount} words analyzed)`,
    "",
    "## Controls Matrix",
    ...triage.checks.map((c) => `- [${c.passed ? "x" : " "}] **${c.title}** (${c.weight} pts) — ${c.passed ? `evidence: "${c.evidence}"` : `MISSING: ${c.remediation}`}`),
    ""
  ];
  return lines.join("\n");
}
