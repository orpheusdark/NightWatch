import { now } from './clock.js';

export const STAGES = Object.freeze(['scout','plan','build','verify','report']);

export async function executeWorkflow({store, handlers, mode='dry-run', stopAfter=null}) {
  if (mode !== 'dry-run' && mode !== 'live') throw new Error('Invalid execution mode');
  let state = await store.load();
  if (state && state.mode !== mode) throw new Error('Refusing to resume a run with a different mode');
  if (!state) {
    state = {id:store.id, mode, startedAt:now(), completed:[], results:{}, status:'running'};
    await store.save(state);
    await store.event('run_started', {mode});
  } else {
    await store.event('run_resumed', {from:state.completed.at(-1) ?? null});
  }
  for (const stage of STAGES) {
    if (state.completed.includes(stage)) continue;
    const handler = handlers[stage];
    if (typeof handler !== 'function') throw new Error('Missing handler for stage: ' + stage);
    await store.event('stage_started', {stage});
    try {
      const result = await handler(Object.freeze({...state, results:{...state.results}}));
      state.results[stage] = result;
      state.completed.push(stage);
      await store.save(state);
      await store.event('stage_completed', {stage});
    } catch (error) {
      state.status = 'failed';
      state.failedStage = stage;
      await store.save(state);
      await store.event('stage_failed', {stage, message:String(error.message ?? error)});
      throw error;
    }
    if (stage === stopAfter) {
      await store.event('run_paused', {after:stage});
      return state;
    }
  }
  state.status = 'completed';
  state.finishedAt = now();
  delete state.failedStage;
  await store.save(state);
  await store.event('run_completed');
  return state;
}
