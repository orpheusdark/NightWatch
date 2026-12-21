#!/usr/bin/env node
import { RunStore } from './store.js';
import { createDryRunAgents, saveMorningReport } from './agents.js';
import { executeWorkflow } from './workflow.js';
import { runOmegaInspection } from './omega-workflow.js';

function value(args, name, fallback) { const i=args.indexOf(name); return i === -1 ? fallback : args[i+1]; }
async function main() {
  const [command='run',...args] = process.argv.slice(2);
  const id = value(args,'--id','demo');
  const root = process.env.NIGHTWATCH_RUNS_DIR || './runs';
  const store = new RunStore(root, id);
  if (command === 'report') {
    const state = await store.load();
    if (!state) throw new Error('Run does not exist: ' + id);
    console.log(await saveMorningReport(store,state)); return;
  }
  if (command !== 'run') throw new Error('Usage: node src/cli.js run|report [--id ID] [--dry-run|--omega] [--stop-after STAGE]');
  if (args.includes('--dry-run')) {
    const handlers = createDryRunAgents(store,process.env.NIGHTWATCH_TARGET_REPO || '.');
    const state = await executeWorkflow({store,handlers,stopAfter:value(args,'--stop-after',null)});
    await saveMorningReport(store,state);
    console.log(JSON.stringify({runId:id,status:state.status,completed:state.completed,log:store.logPath,report:store.reportPath},null,2));
    return;
  }
  if (!args.includes('--omega')) throw new Error('Pass --dry-run or --omega for read-only Omega inspection.');
  const result = await runOmegaInspection({id, root:process.env.NIGHTWATCH_TARGET_REPO || '.', runRoot:root, stopAfter:value(args,'--stop-after',null)});
  const state = result.state;
  await saveMorningReport(store,state);
  console.log(JSON.stringify({runId:id,status:state.status,completed:state.completed,log:store.logPath,report:store.reportPath,provenance:state.provenance},null,2));
  if (state.status === 'failed') process.exitCode = 1;
}
main().catch(error=>{ console.error('NightWatch:',error.message); process.exitCode=1; });
