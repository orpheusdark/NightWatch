import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { makeMorningReport } from './report.js';

export function createDryRunAgents(store, target='.') {
  return {
    async scout() {
      const path = resolve(target);
      const s = await stat(path);
      if (!s.isDirectory()) throw new Error('Target must be a directory');
      return {target:path, observation:'Repository inventory queued', simulated:true};
    },
    async plan(state) {
      return {task:'Review package health and static analysis findings', constraints:['no auto-merge','require tests and quality gate'], target:state.results.scout.target, simulated:true};
    },
    async build() {
      return {action:'Would delegate bounded remediation to Tirion CLI', changedFiles:[], simulated:true};
    },
    async verify() {
      return {tests:'not executed', sonarQualityGate:'unknown', eligibleForPR:false, simulated:true};
    },
    async report(state) {
      // The report stage itself is deliberately non-mutating. The CLI writes a report once the final checkpoint is saved.
      return {format:'markdown', simulated:true};
    }
  };
}
export async function saveMorningReport(store, state) {
  const content = makeMorningReport(state);
  await store.writeReport(content);
  return store.reportPath;
}
