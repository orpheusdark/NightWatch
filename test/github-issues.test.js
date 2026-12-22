import test from 'node:test';
import assert from 'node:assert/strict';
import { readGitHubIssueEvidence, TEST_REPOSITORY } from '../src/github-issues.js';

test('GitHub issue inspection excludes pull requests and retains genuine issue provenance', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.ok(url.includes(TEST_REPOSITORY));
    return new Response(JSON.stringify([
      { number: 1, state: 'open', title: 'Search defect', body: 'Reproduce with lowercase query', user: { login: 'reporter' } },
      { number: 2, state: 'open', title: 'Draft repair', pull_request: {} }
    ]));
  });
  const data = await readGitHubIssueEvidence();
  assert.equal(data.status, 'observed');
  assert.equal(data.total, 1);
  assert.equal(data.issues[0].url, 'https://github.com/' + TEST_REPOSITORY + '/issues/1');
  assert.equal(data.issues[0].author, 'reporter');
});