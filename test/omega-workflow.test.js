import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runOmegaInspection } from '../src/omega-workflow.js';

test('Omega inspection drains at a checkpoint and resumes only the remaining stages', async (t) => {
  const observed=[];
  t.mock.method(globalThis, 'fetch', async url => {
    const state=JSON.parse(await readFile(join(runRoot,'resume.json'),'utf8'));
    observed.push(state.activity?.stage);
    return ({ ok: true, json: async () => String(url).includes('/issues/') ? { total: 0, issues: [] } : { projectStatus: { status: 'OK', conditions: [] } } });
  });
  const runRoot = await mkdtemp(join(tmpdir(), 'nightwatch-omega-'));
  try {
    const options = { root: '.', runRoot, id: 'resume' };
    const paused = await runOmegaInspection({ ...options, stopAfter: 'scout' });
    assert.equal(paused.state.status, 'paused');
    assert.deepEqual(paused.state.completed, ['scout']);
    const resumed = await runOmegaInspection(options);
    assert.equal(resumed.state.status, 'completed');
    assert.ok(observed.length>0);
    assert.ok(observed.every(stage=>stage==='verify'));
    assert.equal(resumed.state.activity,undefined);
    assert.deepEqual(resumed.state.completed, ['scout', 'verify']);
    assert.equal(resumed.state.results.verify.eligibleForPR, false);
    const events = (await readFile(join(runRoot, 'resume.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
    assert.equal(events.filter(event => event.type === 'stage_completed' && event.stage === 'scout').length, 1);
    assert.equal(events.filter(event => event.type === 'stage_completed' && event.stage === 'verify').length, 1);
  } finally {
    await rm(runRoot, { recursive: true, force: true });
  }
});
