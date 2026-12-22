const value = input => input ?? 'not recorded';
const duration = ms => Number.isFinite(ms) ? Math.floor(ms / 3_600_000) + 'h ' + Math.floor(ms / 60_000 % 60) + 'm ' + Math.floor(ms / 1000 % 60) + 's' : 'not recorded';

function usageLine(receipt) {
  const usage = receipt?.usage;
  return 'input ' + value(usage?.inputTokens) + ', output ' + value(usage?.outputTokens) +
    ', cached ' + value(usage?.cachedTokens) + ', priced USD ' + value(usage?.costUsd);
}

function shiftLines(shift) {
  const lines = [
    '### ' + shift.id, '',
    '- Status: ' + shift.status,
    '- Started: ' + value(shift.startedAt),
    '- Recorded active duration: ' + duration(shift.activeMs),
    '- Credited observed duration: ' + duration(shift.integrity?.creditedActiveMs ?? shift.activeMs),
    '- Continuity: ' + value(shift.integrity?.status) + ' | longest unobserved gap: ' + duration(shift.integrity?.longestGapMs),
    '- Target duration: ' + duration(shift.durationMs),
    '- Completed cycles: ' + shift.completedCycles + ' of ' + shift.cycles,
    '- Draft publishing enabled for this shift: ' + String(shift.publishDrafts),
    ''
  ];
  for (const cycle of shift.cycleRecords ?? []) {
    lines.push('- ' + cycle.cycleId + ': ' + cycle.status +
      ' | initial status: ' + value(cycle.initialStatus) + ' | recovery attempts: ' + cycle.recoveryAttempts +
      ' | recovered at: ' + value(cycle.recoveredAt) + ' | gate: ' + value(cycle.gate) +
      ' | open issues: ' + value(cycle.openIssues) + ' | plan trace: ' + value(cycle.planTrace) + ' | report trace: ' + value(cycle.reportTrace));
  }
  return lines;
}

function runLines(run) {
  const build = run.stages?.build;
  const test = run.verification;
  const lines = [
    '### ' + run.id, '',
    '- Repository: ' + value(run.repository),
    '- Mode: ' + run.mode + ' | Status: ' + run.status,
    '- Started: ' + value(run.startedAt) + ' | Finished: ' + value(run.finishedAt),
    '- Revision: ' + value(run.stages?.scout?.revision),
    '- Saved checkpoints: ' + run.completed.join(', '),
    '- Failure: ' + value(run.failedStage) + ' | ' + value(run.failureReason),
    '- Open SonarQube findings: ' + value(run.openIssues) + ' | Main gate: ' + value(run.mainGate),
    '- Forge: ' + value(build?.status) + ' | Files: ' + (build?.files?.join(', ') || 'not recorded'),
    '- Tests: ' + value(test?.tests) + ' | total: ' + value(test?.testEvidence?.total) +
      ' | passed: ' + value(test?.testEvidence?.passed) + ' | failed: ' + value(test?.testEvidence?.failed),
    '- Candidate diff hash: ' + value(test?.diffHash) + ' | Candidate gate: ' + value(test?.sonarQualityGate),
    '- Draft: ' + value(run.draft?.status) + ' | ' + value(run.draft?.url) + ' | eligible for review: ' + value(test?.eligibleForPR)
  ];
  for (const issue of run.issues ?? []) {
    lines.push('- Finding: ' + value(issue.rule) + ' | ' + value(issue.severity) + ' | ' + value(issue.component) +
      ':' + value(issue.line) + ' | ' + value(issue.message));
  }
  if (run.githubIssues) {
    lines.push('- Observed GitHub issues: ' + value(run.githubIssues.total) + ' | ' + run.githubIssues.status);
    for (const issue of run.githubIssues.issues ?? []) lines.push('- GitHub #' + issue.number + ': ' + issue.title + ' | ' + issue.url);
  }
  for (const trace of run.traces ?? []) {
    lines.push('- ' + value(trace.agent) + ' model ' + value(trace.model) + ' | trace ' + value(trace.traceId) +
      ' | ' + usageLine(trace));
  }
  if (build?.usage) lines.push('- Tirion usage: ' + usageLine(build));
  for (const event of run.events ?? []) {
    lines.push('- Event: ' + event.at + ' | ' + event.type + (event.stage ? ' | ' + event.stage : ''));
  }
  return lines;
}

export function renderEvidenceReport(data) {
  const lines = [
    '# NightWatch · The Raven’s Scroll', '',
    'Generated from the recorded local runtime at ' + data.generatedAt + '.', '',
    'Reported duration, tests, traces, costs and gates reflect available records. Missing measurements are explicitly marked.',
    'Model usage covers recorded receipts; account quotas and unpriced calls are unavailable.',
    '', '## Shift evidence', ''
  ];
  for (const shift of data.shifts) lines.push(...shiftLines(shift), '');
  if (!data.shifts.length) lines.push('No shift recorded.', '');
  lines.push('## Patrol evidence', '');
  for (const run of data.runs) lines.push(...runLines(run), '');
  const archive = data.historicalRepair;
  lines.push('## Historical isolated repair', '');
  if (archive) {
    lines.push('- Kind: ' + archive.kind, '- Revision: ' + value(archive.revision),
      '- Finding: ' + value(archive.issue?.rule) + ' | ' + value(archive.issue?.message),
      '- Files: ' + (archive.build.files.join(', ') || 'not recorded'),
      '- Tests: ' + value(archive.verification.tests),
      '- Candidate gate: ' + value(archive.verification.sonarQualityGate),
      '- Trace: ' + value(archive.trace.traceId),
      '- Status: ' + value(archive.verification.reason),
      '- Archived reconstruction is separate from current patrol admission.');
  } else lines.push('No historical isolated repair recorded.');
  lines.push('', 'The JSON evidence download includes the bounded recorded candidate diffs and structured machine-readable records.', '');
  return lines.join('\n');
}