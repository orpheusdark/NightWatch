import { PRIMARY_REPOSITORY, TEST_REPOSITORY } from './github-issues.js';
import { appendFile, mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';
import { runOmegaInspection } from './omega-workflow.js';
import { RunStore } from './store.js';
import { saveMorningReport } from './agents.js';
import { MAX_UNOBSERVED_MS } from './shift-evidence.js';

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

async function load(path) {
  return readFile(path, 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
}

async function acquireLock(path) {
  try {
    const handle = await open(path, 'wx', 0o600);
    await handle.writeFile(String(process.pid));
    await handle.close();
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const owner = Number(await readFile(path, 'utf8'));
    if (!Number.isSafeInteger(owner) || owner <= 0) throw new Error('Watch lock is invalid; inspect the lock before retrying');
    try { process.kill(owner, 0); } catch (probe) {
      if (probe.code === 'ESRCH') {
        await unlink(path);
        return acquireLock(path);
      }
      throw probe;
    }
    throw new Error('A watch process already owns this shift');
  }
  return async () => { await unlink(path); };
}

export async function runWatch({ id, runRoot, target, durationMs, intervalMs, publishDrafts = false }) {
  if (!/^[a-zA-Z0-9_-]{1,55}$/.test(id)) throw new Error('Invalid shift ID');
  if (!Number.isFinite(durationMs) || durationMs <= 0 || !Number.isFinite(intervalMs) || intervalMs <= 0) throw new Error('Watch duration and interval must be positive');
  const directory = join(runRoot, 'shifts', id);
  await mkdir(directory, { recursive: true });
  const release = await acquireLock(join(directory, 'watch.lock'));
  const statePath = join(directory, 'state.json');
  const logPath = join(directory, 'night-shift.jsonl');
  let stopped = false;
  const stop = () => { stopped = true; };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  const event = (type, details = {}) => appendFile(logPath, JSON.stringify({ at: new Date().toISOString(), type, shiftId: id, ...details }) + '\n', { mode: 0o600 });
  try {
    const previous = await load(statePath);
    const state = previous ?? { id, target, repository: process.env.NIGHTWATCH_GITHUB_REPO===TEST_REPOSITORY?TEST_REPOSITORY:PRIMARY_REPOSITORY, durationMs, intervalMs, publishDrafts, startedAt: new Date().toISOString(), activeMs: 0, cycles: [], attemptedIssues: [], pendingCycle: null, status: 'running', nextCycleAt: 0 };
    if (state.target !== target || state.durationMs !== durationMs || state.intervalMs !== intervalMs || Boolean(state.publishDrafts) !== publishDrafts) throw new Error('Shift settings differ from the persisted run');
    if (state.status === 'completed') return state;
    state.status = 'running';
    let last = performance.now();
    async function checkpoint() {
      const current = performance.now();
      const delta = current - last;
      last = current;
      if (delta > MAX_UNOBSERVED_MS) {
        state.excludedMs = (state.excludedMs ?? 0) + delta;
        await event('clock_gap', { excludedMs: Math.round(delta), activeMs: Math.round(state.activeMs) });
      } else {
        state.activeMs += delta;
      }
      const temp = `${statePath}.${process.pid}.tmp`;
      await writeFile(temp, JSON.stringify(state, null, 2), { mode: 0o600 });
      await rename(temp, statePath);
    }
    await event(previous ? 'shift_resumed' : 'shift_started', { durationMs, intervalMs });
    if (previous && !state.pendingCycle && !state.retryCycle) {
      const failed = state.cycles.findLast(cycle => cycle.status === 'failed' && !cycle.recoveryAttempts);
      if (failed) {
        state.retryCycle = failed.cycleId;
        state.nextCycleAt = Date.now();
        await event('cycle_recovery_scheduled', { cycleId: failed.cycleId, reason: 'resume after model failure' });
      }
    }
    await checkpoint();

    while (!stopped && state.activeMs < durationMs) {
      if (Date.now() >= state.nextCycleAt || state.pendingCycle) {
        state.pendingCycle ??= state.retryCycle ?? `${id}-${String(state.cycles.length + 1).padStart(3, '0')}`;
        state.retryCycle = null;
        const cycleId = state.pendingCycle;
        const existingIndex = state.cycles.findIndex(cycle => cycle.cycleId === cycleId);
        const existing = state.cycles[existingIndex];
        let record;
        await checkpoint();
        await event(existing ? 'cycle_recovery_started' : 'cycle_started', { cycleId });
        try {
          const { state: cycle } = await runOmegaInspection({ root: target, id: cycleId, runRoot, live: true, skipIssueKeys: state.attemptedIssues, publishDrafts });
          await saveMorningReport(new RunStore(runRoot, cycleId), cycle);
          const candidate = cycle.results.scout?.candidate?.key;
          if (candidate && cycle.results.build && !state.attemptedIssues.includes(candidate)) state.attemptedIssues.push(candidate);
          record = { cycleId, status: cycle.status, failedStage: cycle.failedStage, gate: cycle.results.verify?.sonarQualityGate ?? cycle.results.scout?.gate?.qualityGate ?? 'unknown', openIssues: cycle.results.scout?.issues?.total ?? null,
            planTrace: cycle.results.plan?.modelReceipt?.traceId ?? null, reportTrace: cycle.results.report?.modelReceipt?.traceId ?? null };
        } catch {
          record = { cycleId, status: 'failed' };
        }
        if (existing) {
          record.recoveryAttempts = (existing.recoveryAttempts ?? 0) + 1;
          record.initialStatus = existing.initialStatus ?? existing.status;
          if (record.status === 'completed') record.recoveredAt = new Date().toISOString();
          state.cycles[existingIndex] = record;
        } else {
          state.cycles.push(record);
        }
        await event(existing ? 'cycle_recovery_finished' : 'cycle_finished', record);
        state.pendingCycle = null;
        const retry = record.status === 'failed' && !record.recoveryAttempts;
        if (retry) state.retryCycle = cycleId;
        state.nextCycleAt = Date.now() + (retry ? Math.min(intervalMs, 300_000) : intervalMs);
      }
      await checkpoint();
      if (stopped || state.activeMs >= durationMs) break;
      await pause(Math.max(1, Math.min(60_000, state.nextCycleAt - Date.now(), durationMs - state.activeMs)));
      await checkpoint();
      await event('heartbeat', { activeMs: Math.round(state.activeMs), cycles: state.cycles.length });
    }

    state.status = state.activeMs >= durationMs ? 'completed' : 'paused';
    await checkpoint();
    await event(`shift_${state.status}`, { activeMs: Math.round(state.activeMs), cycles: state.cycles.length });
    const completedCycles = state.cycles.filter(cycle => cycle.status === 'completed');
    const lines = ['# NightWatch — overnight handover', '', `Shift ${id} — ${state.status}`, `Active runtime: ${(state.activeMs / 3_600_000).toFixed(2)} hours`, `Completed cycles: ${completedCycles.length}/${state.cycles.length}`, '', '## Observations', ...state.cycles.map(cycle => `- ${cycle.cycleId}: ${cycle.status}; SonarQube ${cycle.gate ?? 'unknown'}; issues ${cycle.openIssues ?? 'unknown'}`), '', `Candidate issue keys attempted: ${state.attemptedIssues.join(', ') || 'none'}`];
    await writeFile(join(directory, 'morning-report.md'), lines.join('\n') + '\n', { mode: 0o600 });
    return state;
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    await release();
  }
}

if (process.argv[1] && process.argv[1].endsWith('watch.js')) {
  const id = arg('--id', 'night-shift');
  const durationMs = Number(arg('--hours', '6')) * 3_600_000;
  const intervalMs = Number(arg('--interval-minutes', '30')) * 60_000;
  const runRoot = resolve(process.env.NIGHTWATCH_RUNS_DIR || './runs');
  const target = resolve(process.env.NIGHTWATCH_TARGET_REPO || '.');
  runWatch({ id, runRoot, target, durationMs, intervalMs, publishDrafts: process.argv.includes('--publish-draft') }).then(state => {
    console.log(JSON.stringify({ shift: state.id, status: state.status, activeHours: state.activeMs / 3_600_000, cycles: state.cycles.length }));
  }).catch(error => { console.error('NightWatch:', error.message); process.exitCode = 1; });
}
