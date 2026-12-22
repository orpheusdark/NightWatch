export const TEST_REPOSITORY = 'orpheusdark/Test_repo_nightwatch';
export const PRIMARY_REPOSITORY = 'orpheusdark/NightWatch';

export async function readGitHubIssueEvidence({ signal } = {}) {
  const response = await fetch('https://api.github.com/repos/' + TEST_REPOSITORY + '/issues?state=open&per_page=100', {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'NightWatch' }, signal
  });
  if (!response.ok) return { status: 'unknown', reason: 'GitHub HTTP ' + response.status, total: null, issues: [] };
  const records = await response.json();
  const issues = records.filter(item => !item.pull_request && item.state === 'open').map(item => ({
    number: item.number, title: item.title, body: String(item.body ?? '').slice(0, 8000),
    author: item.user?.login ?? null, createdAt: item.created_at, updatedAt: item.updated_at,
    url: 'https://github.com/' + TEST_REPOSITORY + '/issues/' + item.number
  }));
  return { status: 'observed', repository: TEST_REPOSITORY, total: response.headers.get('link')?.includes('rel="next"') ? null : issues.length, issues };
}