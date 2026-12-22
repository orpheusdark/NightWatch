export function makeMorningReport(state) {
  const { scout, plan, build, verify, report } = state.results;
  const lines = [
    '# NightWatch — Raven Dispatch', '',
    `- Patrol: ${state.id}`,
    `- Repository: ${state.repository ?? 'orpheusdark/NightWatch'}`,
    `- Mode: **${state.mode}**`,
    `- Status: **${state.status}**`,
    `- Started: ${state.startedAt}`,
    `- Finished: ${state.finishedAt ?? 'not yet'}`, '',
    '## The Watchtower — Ranger', ''
  ];
  const issues = scout?.issues ?? verify?.sonarIssues;
  if (scout) {
    if (scout.revision) lines.push(`- Repository revision: ${scout.revision}`);
    if (issues) lines.push(`- Observed SonarQube findings: ${issues.total ?? 'unknown'}`);
    if (scout.observation) lines.push(`- ${scout.observation}`);
    if (scout.candidate) lines.push(`- Candidate: ${scout.candidate.rule} (${scout.candidate.key})`);
    for (const issue of issues?.issues ?? []) lines.push(`- ${issue.rule}: ${issue.message} (${issue.component}${issue.line ? `:${issue.line}` : ''})`);
  } else lines.push('Awaiting the Scout checkpoint.');
  if (verify?.githubIssues) {
    lines.push('- GitHub issue evidence: ' + (verify.githubIssues.total ?? verify.githubIssues.reason ?? 'unknown'));
    for (const issue of verify.githubIssues.issues ?? []) lines.push('- GitHub #' + issue.number + ': ' + issue.title + ' (' + issue.url + ')');
  }
  lines.push('', '## The War Table — Steward', '', plan?.finding ?? plan?.task ?? 'Awaiting the Planner checkpoint.');
  if (plan?.modelReceipt) lines.push('', `Omega trace: ${plan.modelReceipt.traceId}`);
  lines.push('', '## The Forge — Builder', '', `- Status: ${build?.status ?? build?.action ?? 'not completed'}`);
  if (build?.files?.length) lines.push(`- Changed files: ${build.files.join(', ')}`);
  if (build?.reason) lines.push(`- ${build.reason}`);
  lines.push('', '## The Wall — Sentinel', '', `- Test status: ${verify?.tests ?? 'not executed'}`, `- SonarQube quality gate: ${verify?.sonarQualityGate ?? 'unknown'}`);
  if (verify?.testEvidence) lines.push(`- Test evidence: ${verify.testEvidence.passed ?? 'unknown'} passed, ${verify.testEvidence.failed ?? 'unknown'} failed, ${verify.testEvidence.total ?? 'unknown'} total`);
  if (verify?.draft?.url) lines.push(`- Draft PR: ${verify.draft.url}`);
  if (verify?.reason) lines.push(`- ${verify.reason}`);
  lines.push('', '## The Memory Tree — Maester', '', report?.finding ?? 'No model-generated handover was recorded.');
  if (report?.modelReceipt) lines.push('', `Omega trace: ${report.modelReceipt.traceId}`);
  lines.push('', '## Matters for the Lord Commander', '',
    '- Confirm any proposed code changes and pull requests before merging.',
    '- Check that tests and SonarQube quality gate passed; missing evidence is **not** success.',
    '- Dry-run output is illustrative and does **not** count as a six-hour autonomous run.', '');
  return lines.join('\n');
}
