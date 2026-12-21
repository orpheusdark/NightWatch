import test from 'node:test';
import assert from 'node:assert/strict';
import { publishDraft } from '../src/github.js';
import { readSonarQualityStatus } from '../src/sonarqube.js';

test('draft publishing skips a missing or untested candidate', async () => {
  const result = await publishDraft({ build: { status: 'skipped' }, verification: { tests: 'passed' } });
  assert.equal(result.status, 'skipped');
  const failed = await publishDraft({ build: { status: 'candidate' }, verification: { tests: 'failed' } });
  assert.equal(failed.status, 'skipped');
});

test('SonarQube looks up the precise pull request rather than main', async (t) => {
  let requested;
  t.mock.method(globalThis, 'fetch', async url => {
    requested = new URL(url);
    return { ok: true, json: async () => ({ projectStatus: { status: 'OK', conditions: [] } }) };
  });
  const result = await readSonarQualityStatus({ pullRequest: 42 });
  assert.equal(requested.searchParams.get('pullRequest'), '42');
  assert.equal(requested.searchParams.has('branch'), false);
  assert.equal(result.qualityGate, 'OK');
});
