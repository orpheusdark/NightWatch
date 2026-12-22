import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectShiftIntegrity } from '../src/shift-evidence.js';

test('a long unobserved heartbeat jump is excluded from credited duration', () => {
  const shift = { id: 'gap', status: 'completed', activeMs: 25_200_000 };
  const log = [
    { shiftId: 'gap', type: 'heartbeat', at: '2026-01-01T12:00:00Z', activeMs: 18_000_000 },
    { shiftId: 'gap', type: 'heartbeat', at: '2026-01-01T14:00:00Z', activeMs: 25_200_000 }
  ].map(JSON.stringify).join('\n');
  const result = inspectShiftIntegrity(log, shift);
  assert.equal(result.status, 'interrupted');
  assert.equal(result.creditedActiveMs, 18_000_000);
  assert.equal(result.longestGapMs, 7_200_000);
});