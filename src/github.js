import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { readSonarOpenIssues, readSonarQualityStatus } from './sonarqube.js';

const exec = promisify(execFile);
const repository = 'orpheusdark/NightWatch';
const remote = `https://github.com/${repository}.git`;
const gh = process.env.NIGHTWATCH_GH_BIN || (process.platform === 'win32' ? 'C:\\Program Files\\GitHub CLI\\gh.exe' : 'gh');

async function command(program, args, cwd) {
  const { stdout } = await exec(program, args, { cwd, timeout: 120_000, maxBuffer: 2_000_000, windowsHide: true });
  return stdout.trimEnd();
}

async function remoteHead(branch, cwd) {
  const output = await command('git', ['ls-remote', '--heads', remote, `refs/heads/${branch}`], cwd);
  return output ? output.split('\t')[0] : null;
}

export async function publishDraft({ id, target, checkpointDir, scout, build, verification }) {
  if (build.status !== 'candidate' || verification.tests !== 'passed') return { status: 'skipped', reason: 'No tested candidate' };
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error('Invalid draft run ID');
  const workspace = resolve(checkpointDir, 'candidate');
  if (resolve(build.workspace) !== workspace || build.files.length !== 1) throw new Error('Unexpected repair workspace or file scope');
  const source = await command('git', ['remote', 'get-url', 'origin'], target);
  if (source.toLowerCase().replace(/\.git$/, '') !== remote.toLowerCase().replace(/\.git$/, '')) throw new Error('Draft publishing requires the linked NightWatch repository');

  const signal = AbortSignal.timeout(15_000);
  const actual = await readSonarOpenIssues({ signal });
  if (actual.status !== 'observed' || !actual.issues.some(issue => issue.key === build.issueKey)) {
    return { status: 'skipped', reason: 'The observed SonarQube issue is no longer open' };
  }
  if (await remoteHead('main', workspace) !== scout.revision) return { status: 'skipped', reason: 'Main has advanced since the candidate was prepared' };
  const permission = JSON.parse(await command(gh, ['repo', 'view', repository, '--json', 'viewerPermission'], target));
  if (!['ADMIN', 'MAINTAIN', 'WRITE'].includes(permission.viewerPermission)) throw new Error('GitHub account lacks NightWatch write access');

  const branch = `nightwatch/${id}`;
  const current = await command('git', ['rev-parse', 'HEAD'], workspace);
  if (current === scout.revision) {
    const changes = await command('git', ['status', '--porcelain=v1', '--untracked-files=all'], workspace);
    const files = changes.split(/\r?\n/).filter(Boolean).map(line => line.slice(3));
    if (files.length !== 1 || files[0] !== build.files[0]) throw new Error('Candidate changed after verification');
    const actualDiff = createHash('sha256').update(await command('git', ['diff', '--binary', 'HEAD'], workspace)).digest('hex');
    if (actualDiff !== verification.diffHash) throw new Error('Candidate diff changed after verification');
    if ((await command('git', ['branch', '--show-current'], workspace)) !== branch) await command('git', ['switch', '-c', branch], workspace);
    await command('git', ['diff', '--check'], workspace);
    await command('git', ['add', '--', build.files[0]], workspace);
    await command('git', ['commit', '-m', `fix: resolve ${scout.candidate.rule} in ${build.files[0]}`], workspace);
  } else {
    const parent = await command('git', ['rev-parse', 'HEAD^'], workspace);
    const changed = await command('git', ['show', '--format=', '--name-only', 'HEAD'], workspace);
    const actualDiff = createHash('sha256').update(await command('git', ['diff', '--binary', 'HEAD^', 'HEAD'], workspace)).digest('hex');
    if (parent !== scout.revision || changed !== build.files[0] || (await command('git', ['branch', '--show-current'], workspace)) !== branch) {
      throw new Error('Cannot reconcile an existing candidate commit');
    }
    if (actualDiff !== verification.diffHash) throw new Error('Existing candidate commit differs from verified diff');
  }
  const revision = await command('git', ['rev-parse', 'HEAD'], workspace);
  const existingHead = await remoteHead(branch, workspace);
  if (existingHead && existingHead !== revision) throw new Error('Existing remote branch has a different revision');
  if (!existingHead) await command('git', ['push', remote, `HEAD:refs/heads/${branch}`], workspace);

  const query = ['pr', 'list', '--repo', repository, '--head', branch, '--state', 'all', '--json', 'number,url,isDraft,state,headRefOid'];
  let pullRequest = JSON.parse(await command(gh, query, target))[0];
  if (!pullRequest) {
    const bodyPath = resolve(checkpointDir, 'draft-pr-body.md');
    const body = `## NightWatch remediation\n\nSonarQube issue: ${build.issueKey}\n\nRule: ${scout.candidate.rule}\n\nChanged file: ${build.files[0]}\n\nLocal tests: passed.\n\nThis draft requires SonarQube analysis of the candidate and human review before promotion.\n`;
    await writeFile(bodyPath, body, { mode: 0o600 });
    await command(gh, ['pr', 'create', '--repo', repository, '--base', 'main', '--head', branch, '--draft', '--title', `NightWatch: ${scout.candidate.rule} remediation`, '--body-file', bodyPath], target);
    pullRequest = JSON.parse(await command(gh, query, target))[0];
  }
  if (!pullRequest?.isDraft || pullRequest.state !== 'OPEN' || pullRequest.headRefOid !== revision) throw new Error('The existing pull request does not match the expected open draft');
  const gate = await readSonarQualityStatus({ pullRequest: pullRequest.number, signal: AbortSignal.timeout(15_000) }).catch(() => ({ status: 'unknown' }));
  return { status: 'draft', ...pullRequest, sonarQualityGate: gate.qualityGate ?? 'unknown', eligibleForPR: gate.qualityGate === 'OK' };
}
