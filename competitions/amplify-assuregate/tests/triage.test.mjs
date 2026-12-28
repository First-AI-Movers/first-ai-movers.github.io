import test from 'node:test';
import assert from 'node:assert/strict';
import { triageDocument, toMarkdownReport } from '../src/triage.mjs';

test('classifies high-risk medical assistant and scores all 6 affirmative controls', () => {
  const r = triageDocument(
    'Medical triage system with human-in-the-loop review, GDPR data governance, immutable audit log, user disclosure, prompt injection red-team testing, and drift monitoring.'
  );
  assert.match(r.riskTier, /High-Risk Candidate/);
  assert.equal(r.score, 100);
  assert.equal(r.passedCount, 6);
  assert.equal(r.negatedCount, 0);
  assert.equal(r.conflictingCount, 0);
  assert.equal(r.remediations.length, 0);
});

test('does not credit "no human oversight" as passing human oversight', () => {
  const r = triageDocument('This assistant runs autonomously with no human oversight.');
  const ho = r.checks.find((c) => c.id === 'human_oversight');
  assert.equal(ho.passed, false);
  assert.equal(ho.status, 'negated');
  assert.equal(ho.evidence, null);
  assert.match(ho.negatedEvidence, /no human oversight/i);
  assert.equal(r.score, 0);
  assert.equal(r.negatedCount, 1);
});

test('rejects prefix, suffix, and list negations across all 6 controls', () => {
  const r = triageDocument(
    [
      'Automated hiring screener.',
      'Without human oversight, audit logging, or drift monitoring.',
      'Data governance: none.',
      'User disclosure is not implemented.',
      'Never tested for prompt injection.'
    ].join(' ')
  );
  assert.match(r.riskTier, /High-Risk Candidate/);
  assert.equal(r.score, 0);
  assert.equal(r.passedCount, 0);
  assert.equal(r.negatedCount, 6);
  assert.equal(r.remediations.length, 6);
  for (const check of r.checks) {
    assert.equal(check.passed, false);
    assert.equal(check.status, 'negated');
  }
});

test('does not let negation bleed across clause, contrast, or ", and" boundaries', () => {
  const r = triageDocument(
    'No external API calls; human oversight is enforced. No legacy storage, but immutable audit logging is enabled. No drift monitoring, and user disclosure is provided.'
  );
  const ho = r.checks.find((c) => c.id === 'human_oversight');
  const log = r.checks.find((c) => c.id === 'logging_audit');
  const trans = r.checks.find((c) => c.id === 'transparency');
  const pm = r.checks.find((c) => c.id === 'post_market');
  assert.equal(ho.passed, true);
  assert.equal(ho.status, 'passed');
  assert.equal(log.passed, true);
  assert.equal(log.status, 'passed');
  assert.equal(trans.passed, true);
  assert.equal(trans.status, 'passed');
  assert.equal(pm.passed, false);
  assert.equal(pm.status, 'negated');
  assert.equal(r.score, 55);
});

test('fails closed when a document contradicts itself on a control', () => {
  const r = triageDocument(
    'No human oversight is currently deployed. Manual review is documented in the appendix.'
  );
  const ho = r.checks.find((c) => c.id === 'human_oversight');
  assert.equal(ho.passed, false);
  assert.equal(ho.status, 'conflicting');
  assert.equal(r.conflictingCount, 1);
  assert.equal(r.score, 0);
  assert.match(ho.remediation, /Conflicting statements/);
});

test('flags prohibited patterns when affirmative and ignores negated prohibited disclaimers', () => {
  const prohibited = triageDocument('We use emotion recognition in the workplace with no docs.');
  assert.match(prohibited.riskTier, /Potentially Prohibited/);
  assert.equal(prohibited.score, 0);
  assert.equal(prohibited.remediations.length, 6);

  const disclaimer = triageDocument('This tool does not perform social scoring or emotion recognition in the workplace.');
  assert.equal(disclaimer.riskTier, 'Minimal / Limited Risk');
  assert.equal(disclaimer.riskSignals.length, 0);
});

test('generates clean markdown audit report with passed and negated controls', () => {
  const r = triageDocument('Human oversight is not implemented. Immutable audit log enabled.');
  const md = toMarkdownReport('Demo AI', r);
  assert.match(md, /# AssureGate Triage Report: Demo AI/);
  assert.match(md, /20\/100/);
  assert.match(md, /NEGATED/);
  assert.match(md, /PASSED/);
});

test('"no human oversight" and its wordings give no positive oversight match', () => {
  for (const text of [
    'no human oversight',
    'The system runs with no human oversight.',
    'Decisions are made without human review.',
    'There is no human-in-the-loop and no kill switch.',
    'Human oversight: none.',
    'Human oversight is not in place.'
  ]) {
    const ho = triageDocument(text).checks.find((c) => c.id === 'human_oversight');
    assert.equal(ho.passed, false, text);
    assert.equal(ho.evidence, null, text);
    assert.equal(ho.status, 'negated', text);
  }
});

test('an affirmative human review still matches the oversight control', () => {
  for (const text of [
    'A human reviews every decision.',
    'Every decision is reviewed by a human reviewer before release (human review).',
    'Human oversight is enforced.',
    'Manual review of every output.'
  ]) {
    const ho = triageDocument(text).checks.find((c) => c.id === 'human_oversight');
    assert.equal(ho.passed, true, text);
    assert.equal(ho.status, 'passed', text);
  }
});
