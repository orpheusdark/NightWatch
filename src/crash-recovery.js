import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

const id = `crash-proof-${Date.now()}`;
const root = resolve(process.env.NIGHTWATCH_RUNS_DIR || './runs');
const path = join(root, `${id}.json`);
const processArgs = ['src/cli.js', 'run', '--id', id, '--live'];
const before = spawn(process.execPath, processArgs, { stdio: 'ignore', windowsHide: true });
const exited = once(before, 'exit');
const deadline = Date.now() + 90_000;
let checkpoint;
try {
  while (Date.now() < deadline && before.exitCode === null) {
    checkpoint = await readFile(path, 'utf8').then(JSON.parse).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (checkpoint?.completed?.includes('scout') && !checkpoint.completed.includes('plan')) break;
    await pause(100);
  }
  assert(checkpoint?.completed?.includes('scout'), 'No saved scout checkpoint appeared');
  assert(!checkpoint.completed.includes('plan'), 'The workflow advanced before the interruption could be performed');
  assert.equal(before.exitCode, null, 'The workflow already exited');
  console.log(`Force-stopping ${id} after Scout checkpoint at ${new Date().toISOString()}`);
} finally {
  if (before.exitCode === null) before.kill('SIGKILL');
  await exited;
}

const restartedAt = new Date().toISOString();
const resumed = spawn(process.execPath, processArgs, { stdio: 'inherit', windowsHide: true });
const [status] = await once(resumed, 'exit');
assert.equal(status, 0, 'Recovery did not complete');
const state = JSON.parse(await readFile(path, 'utf8'));
const events = (await readFile(join(root, `${id}.jsonl`), 'utf8')).trim().split('\n').map(JSON.parse);
assert.equal(state.status, 'completed');
assert.equal(events.filter(event => event.type === 'stage_completed' && event.stage === 'scout').length, 1);
assert(events.some(event => event.type === 'run_resumed'));
const result = { kind: 'forced-process-stop', id, restartedAt, completed: state.completed, status: state.status, scoutExecutions: 1, omegaRunId: state.omegaRunId };
await writeFile(join(root, `${id}-evidence.json`), JSON.stringify(result, null, 2), { mode: 0o600 });
console.log(JSON.stringify(result, null, 2));
