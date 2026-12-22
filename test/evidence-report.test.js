import test from 'node:test';
import assert from 'node:assert/strict';
import { renderEvidenceReport } from '../src/evidence-report.js';

test('evidence export preserves incomplete shift, failure, recovery and unknown usage', () => {
  const report = renderEvidenceReport({
    generatedAt: '2026-01-01T10:00:00Z',
    shifts: [{
      id: 'test-shift', status: 'running', startedAt: '2026-01-01T09:00:00Z',
      activeMs: 3_600_000, durationMs: 21_600_000, cycles: 2, completedCycles: 1,
      publishDrafts: false, cycleRecords: [{ cycleId: 'cycle1', status: 'completed', initialStatus: 'failed', recoveryAttempts: 1 }]
    }],
    runs: [{
      id: 'test-patrol', mode: 'live', status: 'completed', completed: ['scout', 'plan'],
      stages: {}, verification: { tests: 'passed', testEvidence: { total: 2, passed: 2, failed: 0 } },
      traces: [{ agent: 'plan', traceId: 'trace-test', usage: { inputTokens: 100, outputTokens: 15, costUsd: null } }],
      events: [{ at: '2026-01-01T09:00:01Z', type: 'run_failed' }, { at: '2026-01-01T09:00:02Z', type: 'run_resumed' }]
    }]
  });
  assert.match(report, /Status: running\n/);
  assert.match(report, /Recorded active duration: 1h 0m 0s/);
  assert.match(report, /initial status: failed \| recovery attempts: 1/);
  assert.match(report, /passed: 2 \| failed: 0/);
  assert.match(report, /trace trace-test \| input 100, output 15, cached not recorded, priced USD not recorded/);
  assert.match(report, /run_failed\n.*run_resumed/);
});