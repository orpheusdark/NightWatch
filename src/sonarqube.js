const base = () => process.env.NIGHTWATCH_SONAR_URL || 'https://sonarcloud.io';
const project = () => process.env.NIGHTWATCH_SONAR_PROJECT || 'orpheusdark_NightWatch';
const headers = () => process.env.NIGHTWATCH_SONAR_TOKEN ? { Authorization: `Bearer ${process.env.NIGHTWATCH_SONAR_TOKEN}` } : {};

export async function readSonarOpenIssues({ signal } = {}) {
  const response = await fetch(`${base().replace(/\/$/, '')}/api/issues/search?componentKeys=${encodeURIComponent(project())}&resolved=false&branch=main`, { headers: headers(), signal });
  if (!response.ok) return { status: 'unknown', reason: `SonarQube HTTP ${response.status}` };
  const data = await response.json();
  return { status: 'observed', total: data.total ?? null, issues: (data.issues ?? []).map(({ key, rule, severity, type, impacts, component, message, line }) => ({ key, rule, severity, type: type ?? null, impacts: Array.isArray(impacts) ? impacts : [], component, message, line })) };
}

export async function readSonarQualityStatus({ signal, pullRequest } = {}) {
  const response = await fetch(`${base().replace(/\/$/, '')}/api/qualitygates/project_status?projectKey=${encodeURIComponent(project())}&${pullRequest === undefined ? 'branch=main' : 'pullRequest=' + encodeURIComponent(pullRequest)}`, { headers: headers(), signal });
  if (!response.ok) return { status: 'unknown', reason: `SonarQube HTTP ${response.status}` };
  const data = await response.json();
  return { status: 'observed', qualityGate: data.projectStatus?.status ?? 'unknown', conditions: data.projectStatus?.conditions ?? [] };
}
