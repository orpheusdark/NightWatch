import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { AgentWorkflowRunner, FileWorkflowRunStore, OmegaRuntime, ToolRegistry, defineWorkflow, tool, toolStep } from '@future-agi/omega-core';
import { RunStore } from './store.js';
import { readSonarOpenIssues, readSonarQualityStatus } from './sonarqube.js';

const inspectionTool = (name, description, execute) => tool({
  name, description, inputSchema: { type: 'object', properties: {} }, execute
});

export async function runOmegaInspection({ root, id, runRoot = './runs', stopAfter = null }) {
  const mode = 'omega-inspection';
  const target = resolve(root);
  const store = new RunStore(runRoot, id);
  const previous = await store.load();
  if (previous && previous.mode !== mode) throw new Error('Refusing to resume a run with a different mode');
  if (stopAfter !== null && !['scout', 'triage'].includes(stopAfter)) throw new Error('Invalid Omega inspection stop stage');

  const checkpointDir = join(runRoot, 'omega', id);
  await mkdir(checkpointDir, { recursive: true });
  const checkpointPath = join(checkpointDir, 'checkpoint.json');
  const saved = await readFile(checkpointPath, 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (saved && saved.target !== target) throw new Error('Refusing to resume against a different repository');
  if (previous?.status === 'completed') return { state: previous };

  const state = previous ?? {
    id, mode, startedAt: new Date().toISOString(), status: 'running', completed: [], results: {},
    provenance: 'omega-workflow', target
  };
  await store.save(state);
  await store.event(saved ? 'run_resumed' : 'run_started', { mode });

  const tools = [
    inspectionTool('repository_inventory', 'Read-only repository inventory.', async () => {
      const entries = await readdir(target, { withFileTypes: true });
      return {
        target, entries: entries.filter(entry => !entry.name.startsWith('.') && entry.name !== 'node_modules').map(entry => entry.name).sort(),
        gitRepository: entries.some(entry => entry.name === '.git'), provenance: 'omega-tool'
      };
    }),
    inspectionTool('quality_triage', 'Read-only quality triage.', async () => {
      const signal = AbortSignal.timeout(15_000);
      const issues = await readSonarOpenIssues({ signal }).catch(() => ({ status: 'unknown', reason: 'SonarQube request failed' }));
      const gate = await readSonarQualityStatus({ signal }).catch(() => ({ status: 'unknown', reason: 'SonarQube request failed' }));
      return { tests: 'not executed', sonarQualityGate: gate.qualityGate ?? 'unknown', sonarIssues: issues, eligibleForPR: false, provenance: 'omega-tool' };
    })
  ];
  const registry = new ToolRegistry();
  for (const definition of tools) registry.register(definition);
  const workflow = defineWorkflow({
    id: 'nightwatch-readonly-inspection', name: 'NightWatch read-only inspection', version: '1',
    steps: [toolStep('scout', tools[0], { arguments: { taskId: 'scout' } }), toolStep('triage', tools[1], { arguments: { taskId: 'triage' } })]
  }).workflow;

  const drain = new AbortController();
  const events = [];
  const runner = new AgentWorkflowRunner({
    runtime: new OmegaRuntime({ tools: registry }),
    journal: false,
    onEvent: async event => {
      events.push(event);
      if (event.kind !== 'workflow.checkpointed') return;
      const checkpoint = event.checkpoint;
      if (checkpoint.phase === 'after_superstep') {
        await writeFile(`${checkpointPath}.tmp`, JSON.stringify({ target, checkpoint }), { mode: 0o600 });
        await rename(`${checkpointPath}.tmp`, checkpointPath);
        const stepResults = checkpoint.state.steps.filter(step => step.status === 'succeeded');
        for (const step of stepResults) {
          if (!['scout', 'triage'].includes(step.nodeId)) continue;
          const stage = step.nodeId === 'triage' ? 'verify' : 'scout';
          if (state.completed.includes(stage)) continue;
          state.completed.push(stage);
          state.results[stage] = step.output.content;
          await store.event('stage_completed', { stage, runtime: 'omega' });
        }
        await store.save(state);
        if (stopAfter && checkpoint.completedNodeIds.includes(stopAfter)) drain.abort();
      }
    }
  });
  // Only a new invocation requests a pause. A resumed run finishes the remaining steps.
  const storedInput = { input: { target, mode }, sessionId: `nightwatch-${id}`, metadata: { taskId: `nightwatch-${id}` } };
  const input = { ...storedInput, ...(saved ? {} : { drain: drain.signal }) };
  const output = saved
    ? await runner.resume(workflow, input, { checkpoint: saved.checkpoint })
    : await runner.run(workflow, input);
  const omegaStore = new FileWorkflowRunStore(join(checkpointDir, 'workflow-runs.json'));
  await omegaStore.save({ workflow, input: storedInput, run: output, streamEvents: events, metadata: { mode } });
  state.status = output.status === 'succeeded' ? 'completed' : output.status === 'waiting' ? 'paused' : 'failed';
  state.omegaRunId = output.id;
  state.checkpointCount = output.checkpoints.length;
  if (state.status === 'completed') state.finishedAt = new Date().toISOString();
  if (state.status === 'failed') state.failedStage = output.steps.find(step => step.status === 'failed')?.nodeId ?? 'omega';
  await store.save(state);
  await store.event(`run_${state.status}`, { omegaRunId: output.id });
  return { state, output };
}
