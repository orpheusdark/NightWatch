export function makeMorningReport(state) {
  const lines = [
    '# NightWatch — Morning Handover',
    '',
    '- Run ID: ' + state.id,
    '- Mode: **' + state.mode + '**',
    '- Status: **' + state.status + '**',
    '- Started: ' + state.startedAt,
    '- Finished: ' + (state.finishedAt ?? 'not yet'),
    '',
    '## Stage results',
    ''
  ];
  for (const stage of ['scout','plan','build','verify','report']) {
    const result = state.results[stage];
    lines.push('- **' + stage + '**: ' + (result ? JSON.stringify(result) : 'not completed'));
  }
  lines.push('', '## Needs human review', '',
    '- Confirm any proposed code changes and pull requests before merging.',
    '- Check that tests and SonarQube quality gate passed; missing evidence is **not** success.',
    '- Dry-run output is illustrative and does **not** count as a six-hour autonomous run.', '');
  return lines.join('\n');
}
