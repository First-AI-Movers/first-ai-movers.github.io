/**
 * AssureGate — Deterministic EU AI Act & Enterprise Assurance Triage Engine.
 * Zero external runtime dependencies; runs identically in Node tests and browser.
 */

export const CHECKS = [
  {
    id: "human_oversight",
    title: "Human Oversight & Stop Mechanism",
    weight: 20,
    pattern: /\b(human[- ]in[- ]the[- ]loop|human oversight|human[- ]review(?:s|ed|ing)?|humans? (?:reviews?|reviewed|approv(?:e|es|ed))|manual review|override|kill switch|escalat)/i,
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

/**
 * Prefix negation cues appearing before a matched term inside the same clause.
 * Kept explicit and deterministic so reviewers can audit every rule.
 */
const PREFIX_NEGATION_RE = /\b(no|not|none|never|without|lack|lacks|lacking|lacked|absent|absence of|missing|zero|omit|omits|omitted|disable|disabled|disabling|unimplemented|untested|does not|do not|did not|cannot|can not|can't|won't|will not|has not|have not|hasn't|haven't|isn't|aren't|wasn't|weren't|don't|doesn't|didn't|not yet|no planned|no active|neither|nor)\b/i;

/**
 * Suffix negation cues appearing after a matched term inside the same clause
 * (e.g. "Human oversight: none", "Audit logging is not implemented", "Drift monitoring disabled").
 */
const SUFFIX_NEGATION_RE = /^(?:\s*(?::|-|\u2014|=)\s*(?:no|none|n\/a|na|false|missing|absent|disabled|unimplemented|not\s+(?:applicable|available|implemented|enabled|present|in\s+place|configured|planned|supported|provided|used|performed|enforced))\b|\s+(?:is|are|was|were|remains?|has\s+been|have\s+been|will\s+be|currently)?\s*(?:not\s+(?:implemented|enabled|present|in\s+place|configured|available|supported|provided|performed|enforced|active|used|planned|yet\s+(?:implemented|enabled|available|in\s+place))|missing|absent|disabled|omitted|unavailable|unimplemented|lacking|none|off)\b)/i;

/**
 * Split a document into auditable clauses so negation in one clause
 * (e.g. "No external API; human oversight is mandatory") does not bleed
 * across sentence, semicolon, newline, or contrast-conjunction boundaries.
 */
export function splitClauses(text) {
  const clean = String(text || "").trim();
  if (!clean) return [];
  const rawSegments = clean
    .split(/(?:[.!?\n;]+|\s*,\s*(?=(?:but|however|although|though|yet|whereas|while)\b)|\s+\b(?:but|however|although|though|whereas)\b\s+)/i)
    .map((s) => s.replace(/^[\s\-*\u2022]+/, "").trim())
    .filter(Boolean);
  return rawSegments;
}

function isNegatedMatch(clause, matchIndex, matchLength) {
  const before = clause.slice(0, matchIndex);
  const after = clause.slice(matchIndex + matchLength);

  // Check immediate suffix negation (e.g. "human oversight: none", "audit logging is disabled").
  if (SUFFIX_NEGATION_RE.test(after)) {
    return true;
  }

  // Check prefix negation in the same sub-clause (after the nearest comma if any,
  // unless the comma joins a negated list like "no human oversight, no audit log").
  const lastComma = before.lastIndexOf(",");
  const localBefore = lastComma >= 0 ? before.slice(lastComma + 1) : before;
  if (PREFIX_NEGATION_RE.test(localBefore)) {
    return true;
  }

  // Handle negated lists separated by commas/or where negation opens the clause,
  // e.g. "Without human oversight, audit logging, or drift monitoring", while
  // not bleeding across ", and <new independent clause>" (e.g. "No human oversight, and audit logging is enabled").
  if (lastComma >= 0 && !/^\s*and\b/i.test(localBefore)) {
    const clauseLead = before.slice(0, lastComma).trim();
    if (/^(?:there\s+(?:is|are)\s+)?(?:no|without|lacks?|lacking|missing|absent|zero|never(?:\s+\w+){0,2}|does\s+not\s+(?:have|include|provide|implement|support|perform|use)|do\s+not\s+(?:have|include|provide|implement|support|perform|use)|neither)\b/i.test(clauseLead)) {
      return true;
    }
  }

  return false;
}

function evaluatePatternAcrossClauses(clauses, pattern) {
  const globalRe = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
  const affirmative = [];
  const negated = [];

  for (const clause of clauses) {
    globalRe.lastIndex = 0;
    let match;
    while ((match = globalRe.exec(clause)) !== null) {
      const entry = { term: match[0], clause };
      // Patterns match word stems ("disclos", "traceab"); read negation from the end of the whole word.
      let end = match.index + match[0].length;
      while (end < clause.length && /\w/.test(clause[end])) end += 1;
      if (isNegatedMatch(clause, match.index, end - match.index)) {
        negated.push(entry);
      } else {
        affirmative.push(entry);
      }
      if (match[0].length === 0) {
        globalRe.lastIndex += 1;
      }
    }
  }

  return { affirmative, negated };
}

export function triageDocument(text) {
  const clean = String(text || "").trim();
  const wordCount = clean ? clean.split(/\s+/).length : 0;
  const clauses = splitClauses(clean);

  let riskTier = "Minimal / Limited Risk";
  const riskSignals = [];
  const prohibitedEval = evaluatePatternAcrossClauses(clauses, PROHIBITED_RE);
  if (prohibitedEval.affirmative.length > 0) {
    riskTier = "Potentially Prohibited (EU AI Act Art. 5 — Halt & Legal Review)";
    for (const item of prohibitedEval.affirmative) {
      if (!riskSignals.includes(item.term)) riskSignals.push(item.term);
    }
  } else {
    const highRiskEval = evaluatePatternAcrossClauses(clauses, HIGH_RISK_RE);
    if (highRiskEval.affirmative.length > 0) {
      riskTier = "High-Risk Candidate (EU AI Act Annex III)";
      for (const item of highRiskEval.affirmative) {
        if (!riskSignals.includes(item.term)) riskSignals.push(item.term);
      }
    }
  }

  let score = 0;
  const results = CHECKS.map((chk) => {
    const evaluated = evaluatePatternAcrossClauses(clauses, chk.pattern);
    const hasAff = evaluated.affirmative.length > 0;
    const hasNeg = evaluated.negated.length > 0;

    let status = "missing";
    let passed = false;
    let evidence = null;
    let matchedClause = null;
    let negatedEvidence = null;
    let remediation = chk.remediation;

    if (hasAff && !hasNeg) {
      status = "passed";
      passed = true;
      evidence = evaluated.affirmative[0].term;
      matchedClause = evaluated.affirmative[0].clause;
      remediation = null;
      score += chk.weight;
    } else if (hasNeg && !hasAff) {
      status = "negated";
      passed = false;
      negatedEvidence = evaluated.negated[0].clause;
      remediation = `Explicitly negated in text ("${evaluated.negated[0].clause}"). ${chk.remediation}`;
    } else if (hasAff && hasNeg) {
      status = "conflicting";
      passed = false;
      evidence = evaluated.affirmative[0].term;
      matchedClause = evaluated.affirmative[0].clause;
      negatedEvidence = evaluated.negated[0].clause;
      remediation = `Conflicting statements found ("${evaluated.affirmative[0].clause}" vs. "${evaluated.negated[0].clause}"). Resolve contradiction and confirm control is active.`;
    }

    return {
      id: chk.id,
      title: chk.title,
      weight: chk.weight,
      status,
      passed,
      evidence,
      matchedClause,
      negatedEvidence,
      remediation
    };
  });

  const readiness =
    score >= 80
      ? "Ready for Governance Sign-off"
      : score >= 50
        ? "Conditional — Gaps to Close"
        : "Not Ready — Critical Assurance Gaps";

  return {
    wordCount,
    riskTier,
    riskSignals,
    score,
    readiness,
    passedCount: results.filter((r) => r.passed).length,
    negatedCount: results.filter((r) => r.status === "negated").length,
    conflictingCount: results.filter((r) => r.status === "conflicting").length,
    totalChecks: results.length,
    checks: results,
    remediations: results
      .filter((r) => !r.passed)
      .map((r) => ({ id: r.id, title: r.title, status: r.status, action: r.remediation }))
  };
}

export function toMarkdownReport(title, triage) {
  const lines = [
    `# AssureGate Triage Report: ${title || "Untitled System"}`,
    "",
    `- **Risk Tier:** ${triage.riskTier}`,
    ...(triage.riskSignals.length ? [`- **Risk Signals:** ${triage.riskSignals.join(", ")}`] : []),
    `- **Assurance Score:** ${triage.score}/100 (${triage.readiness})`,
    `- **Checks Passed:** ${triage.passedCount}/${triage.totalChecks} (${triage.wordCount} words analyzed)`,
    ...(triage.negatedCount ? [`- **Explicitly Negated Controls:** ${triage.negatedCount}`] : []),
    ...(triage.conflictingCount ? [`- **Conflicting Control Claims:** ${triage.conflictingCount}`] : []),
    "",
    "## Controls Matrix",
    ...triage.checks.map((c) => {
      if (c.status === "passed") {
        return `- [x] **${c.title}** (${c.weight} pts) — PASSED (evidence: "${c.evidence}" in "${c.matchedClause}")`;
      }
      if (c.status === "negated") {
        return `- [ ] **${c.title}** (${c.weight} pts) — NEGATED ("${c.negatedEvidence}"): ${c.remediation}`;
      }
      if (c.status === "conflicting") {
        return `- [ ] **${c.title}** (${c.weight} pts) — CONFLICTING ("${c.matchedClause}" vs. "${c.negatedEvidence}"): ${c.remediation}`;
      }
      return `- [ ] **${c.title}** (${c.weight} pts) — MISSING: ${c.remediation}`;
    }),
    ""
  ];
  return lines.join("\n");
}
