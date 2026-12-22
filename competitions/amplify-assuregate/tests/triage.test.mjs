import test from 'node:test';
import assert from 'node:assert/strict';
import { triageDocument, toMarkdownReport } from '../src/triage.mjs';

test('classifies high-risk medical assistant and scores controls', () => {
  const r = triageDocument(
    'Medical triage system with human-in-the-loop review, GDPR data governance, immutable audit log, user disclosure, prompt injection red-team testing, and drift monitoring.'
  );
  assert.match(r.riskTier, /High-Risk Candidate/);
  assert.equal(r.score, 100);
  assert.equal(r.passedCount, 6);
  assert.equal(r.remediations.length, 0);
});

test('flags missing controls and prohibited patterns', () => {
  const r = triageDocument('We use emotion recognition in the workplace with no docs.');
  assert.match(r.riskTier, /Potentially Prohibited/);
  assert.equal(r.score, 0);
  assert.equal(r.remediations.length, 6);
});

test('generates clean markdown audit report', () => {
  const r = triageDocument('Human oversight and audit log enabled.');
  const md = toMarkdownReport('Demo AI', r);
  assert.match(md, /# AssureGate Triage Report: Demo AI/);
  assert.match(md, /40\/100/);
});
