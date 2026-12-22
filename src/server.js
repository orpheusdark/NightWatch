import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderEvidenceReport } from './evidence-report.js';
import { PRIMARY_REPOSITORY, TEST_REPOSITORY } from './github-issues.js';
import { inspectShiftIntegrity } from './shift-evidence.js';

const root = resolve(process.env.NIGHTWATCH_RUNS_DIR || './runs');
const repo = fileURLToPath(new URL('../', import.meta.url));
const web = join(repo, 'web');
const modules = join(repo, 'node_modules');
const vendor = join(modules, 'three', 'build');
const assets = {
  '/chronicle.js': [join(web, 'chronicle.js'), 'text/javascript'],
  '/watch-world.js': [join(web, 'watch-world.js'), 'text/javascript'],
  '/winter-light.js': [join(web, 'winter-light.js'), 'text/javascript'],
  '/motion.js': [join(web, 'motion.js'), 'text/javascript'],
  '/performance.js': [join(web, 'performance.js'), 'text/javascript'],
  '/assets/black-knight.glb': [join(web, 'assets', 'black-knight.glb'), 'model/gltf-binary'],
  '/assets/knight-commander.glb': [join(web, 'assets', 'knight-commander.glb'), 'model/gltf-binary'],
  '/assets/plate-armour-knight.glb': [join(web, 'assets', 'plate-armour-knight.glb'), 'model/gltf-binary'],
  '/assets/winter.hdr': [join(web, 'assets', 'winter.hdr'), 'application/octet-stream'],
  '/assets/motion.json': [join(web, 'assets', 'motion.json'), 'application/json'],
  '/addons/loaders/GLTFLoader.js': [join(modules, 'three', 'examples', 'jsm', 'loaders/GLTFLoader.js'), 'text/javascript'],
  '/addons/loaders/HDRLoader.js': [join(modules, 'three', 'examples', 'jsm', 'loaders/HDRLoader.js'), 'text/javascript'],
  '/addons/utils/SkeletonUtils.js': [join(modules, 'three', 'examples', 'jsm', 'utils/SkeletonUtils.js'), 'text/javascript'],
  '/addons/utils/BufferGeometryUtils.js': [join(modules, 'three', 'examples', 'jsm', 'utils/BufferGeometryUtils.js'), 'text/javascript'],
  '/': [join(web, 'index.html'), 'text/html; charset=utf-8'],
  '/style.css': [join(web, 'style.css'), 'text/css'],
  '/watch-evidence.js': [join(web, 'watch-evidence.js'), 'text/javascript'],
  '/cinematic.js': [join(web, 'cinematic.js'), 'text/javascript'],
  '/app.js': [join(web, 'app.js'), 'text/javascript'],
  '/terrain.js': [join(web, 'terrain.js'), 'text/javascript'],
  '/ranger.js': [join(web, 'ranger.js'), 'text/javascript'],
  '/exploration.js': [join(web, 'exploration.js'), 'text/javascript'],
  '/dispatch.js': [join(web, 'dispatch.js'), 'text/javascript'],
  '/scene.js': [join(web, 'scene.js'), 'text/javascript'],
  '/fortress-world.js': [join(web, 'fortress-world.js'), 'text/javascript'],
  '/vendor/three.module.js': [join(vendor, 'three.module.js'), 'text/javascript'],
  '/vendor/three.core.js': [join(vendor, 'three.core.js'), 'text/javascript'],
  '/assets/stone-diffuse.jpg': [join(web, 'assets', 'stone-diffuse.jpg'), 'image/jpeg'],
  '/assets/stone-nor_gl.jpg': [join(web, 'assets', 'stone-nor_gl.jpg'), 'image/jpeg'],
  '/assets/stone-rough.jpg': [join(web, 'assets', 'stone-rough.jpg'), 'image/jpeg'],
  '/assets/timber-diffuse.jpg': [join(web, 'assets', 'timber-diffuse.jpg'), 'image/jpeg'],
  '/assets/timber-nor_gl.jpg': [join(web, 'assets', 'timber-nor_gl.jpg'), 'image/jpeg'],
  '/assets/timber-rough.jpg': [join(web, 'assets', 'timber-rough.jpg'), 'image/jpeg'],
  '/assets/snow-diffuse.jpg': [join(web, 'assets', 'snow-diffuse.jpg'), 'image/jpeg'],
  '/assets/snow-nor_gl.jpg': [join(web, 'assets', 'snow-nor_gl.jpg'), 'image/jpeg'],
  '/assets/snow-rough.jpg': [join(web, 'assets', 'snow-rough.jpg'), 'image/jpeg'],
  '/assets/fortress.webp': [join(web, 'assets', 'fortress.webp'), 'image/webp'],
  '/assets/tollymore.webp': [join(web, 'assets', 'tollymore.webp'), 'image/webp'],
  '/assets/banner.webp': [join(web, 'assets', 'banner.webp'), 'image/webp'],
  '/assets/memory-tree.webp': [join(web, 'assets', 'memory-tree.webp'), 'image/webp'],
  '/assets/forge.webp': [join(web, 'assets', 'forge.webp'), 'image/webp'],
  '/assets/warroom.webp': [join(web, 'assets', 'warroom.webp'), 'image/webp'],
  '/assets/instrument-serif.woff2': [join(modules, '@fontsource', 'instrument-serif', 'files', 'instrument-serif-latin-400-normal.woff2'), 'font/woff2'],
  '/assets/manrope.woff2': [join(modules, '@fontsource-variable', 'manrope', 'files', 'manrope-latin-wght-normal.woff2'), 'font/woff2']
};
let manualPatrol = null;

async function listDirectory(path) {
  return readdir(path).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
}

async function readState(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

function summarizeRun(state) {
  const results = state.results ?? {};
  const sonar = results.scout?.issues ?? results.verify?.sonarIssues;
  const traces = ['plan', 'report'].flatMap(agent => results[agent]?.modelReceipt ? [{ agent, ...results[agent].modelReceipt }] : []);
  const advisory = value => value ? { text: value.finding, model: value.modelReceipt?.model, traceId: value.modelReceipt?.traceId } : null;
  const { scout, build, verify } = results;
  const stages = {
    scout: scout ? { revision: scout.revision, candidate: scout.candidate, reason: scout.issues?.reason ?? scout.observation } : null,
    plan: advisory(results.plan),
    build: build ? { model: build.model ?? build.usage?.model, status: build.status, files: build.files ?? [], diff: build.diff ?? null, diffHash: build.diffHash ?? null, diffTruncated: Boolean(build.diffTruncated), usage: build.usage ?? null, reason: build.reason, issueKey: build.issueKey } : null,
    verify: verify ? { reason: verify.reason, eligibleForPR: verify.eligibleForPR } : null,
    report: advisory(results.report)
  };
  return {
    id: state.id, repository: state.repository ?? PRIMARY_REPOSITORY, githubIssues: verify?.githubIssues ?? scout?.githubIssues ?? null, mode: state.mode, status: state.status, startedAt: state.startedAt, finishedAt: state.finishedAt,
    activity: state.status==='running' && Date.now()-Date.parse(state.activity?.at)<30000 ? state.activity : null,
    publishDrafts: Boolean(state.publishDrafts), completed: state.completed, failedStage: state.failedStage, failureReason: state.failureReason ?? null, stages,
    verification: verify ? { tests: verify.tests, sonarQualityGate: verify.sonarQualityGate, testEvidence: verify.testEvidence ?? null, diffHash: verify.diffHash ?? null, eligibleForPR: verify.eligibleForPR ?? false, reason: verify.reason ?? null } : null,
    mainGate: scout?.gate?.qualityGate ?? (state.mode === 'omega-inspection' ? verify?.sonarQualityGate : null),
    openIssues: sonar?.total ?? null, issues: sonar?.issues ?? [], report: results.report?.finding ?? null, reason: build?.reason ?? null, traces,
    draft: verify?.draft ? { status: verify.draft.status ?? null, reason: verify.draft.reason ?? null, number: verify.draft.number ?? null, url: verify.draft.url ?? null, isDraft: verify.draft.isDraft ?? null, state: verify.draft.state ?? null, headRefOid: verify.draft.headRefOid ?? null, sonarQualityGate: verify.draft.sonarQualityGate ?? verify.sonarQualityGate ?? null, eligibleForPR: verify.draft.eligibleForPR ?? verify.eligibleForPR ?? false } : null
  };
}

function safeEvents(text, runId) {
  const types = new Set(['run_started', 'stage_completed', 'run_resumed', 'run_failed', 'run_completed', 'run_paused', 'run_recovered', 'recovery_attempted']);
  const stages = new Set(['scout', 'plan', 'build', 'verify', 'report']);
  return text.split(/\r?\n/).flatMap(line => {
    try {
      const event = JSON.parse(line);
      if (event?.runId !== runId || !types.has(event.type) || !Number.isFinite(Date.parse(event.at))) return [];
      if (event.type === 'stage_completed' && !stages.has(event.stage)) return [];
      return [{ type: event.type, stage: stages.has(event.stage) ? event.stage : null, at: event.at }];
    } catch { return []; }
  });
}

function budget() {
  const positive = key => { const value = Number(process.env[key]); return Number.isFinite(value) && value > 0 ? value : null; };
  const tokenLimit = positive('NIGHTWATCH_TOKEN_BUDGET');
  const costLimitUsd = positive('NIGHTWATCH_COST_BUDGET_USD');
  return tokenLimit || costLimitUsd ? { tokenLimit, costLimitUsd } : null;
}

function cycleEvidence(cycle) {
  return { cycleId: cycle.cycleId, status: cycle.status, initialStatus: cycle.initialStatus ?? null, recoveryAttempts: cycle.recoveryAttempts ?? 0, recoveredAt: cycle.recoveredAt ?? null, gate: cycle.gate ?? null, openIssues: cycle.openIssues ?? null, planTrace: cycle.planTrace ?? null, reportTrace: cycle.reportTrace ?? null };
}

async function historicalRepair() {
  const dir = join(root, 'repair-admission');
  const evidence = await readState(join(dir, 'evidence.json'));
  if (!evidence) return null;
  const patch = await readFile(join(dir, 'candidate.patch'), 'utf8').catch(() => null);
  const { scout, build, verify, plan } = evidence;
  return {
    kind: evidence.kind ?? 'historical-repair',
    revision: scout?.revision ?? null,
    issue: scout?.candidate ?? null,
    build: { status: build?.status ?? null, files: build?.files ?? [], diff: patch ? patch.slice(0, 100_000) : null },
    verification: { tests: verify?.tests ?? null, sonarQualityGate: verify?.sonarQualityGate ?? null, eligibleForPR: verify?.eligibleForPR ?? false, reason: verify?.reason ?? null },
    trace: { traceId: plan?.modelReceipt?.traceId ?? null, model: plan?.modelReceipt?.model ?? null },
    usage: plan?.modelReceipt?.usage ?? null
  };
}

async function snapshot() {
  const runs = [];
  const names = await listDirectory(root);
  for (const name of names.filter(n => /^[a-zA-Z0-9_-]{1,80}\.json$/.test(n))) {
    const state = await readState(join(root, name));
    if (!state || typeof state.id !== 'string' || !Number.isFinite(Date.parse(state.startedAt)) || !Array.isArray(state.completed)) continue;
    const eventName = names.find(candidate => candidate === name.replace(/\.json$/, '.jsonl'));
    const run = summarizeRun(state);
    run.events = eventName ? safeEvents(await readFile(join(root, eventName), 'utf8'), state.id) : [];
    runs.push(run);
  }
  const shifts = [];
  const shiftNames = await listDirectory(join(root, 'shifts'));
  for (const id of shiftNames.filter(name => /^[a-zA-Z0-9_-]{1,55}$/.test(name))) {
    const state = await readState(join(root, 'shifts', id, 'state.json'));
    if (!state || !Array.isArray(state.cycles)) continue;
    const log = await readFile(join(root, 'shifts', id, 'night-shift.jsonl'), 'utf8').catch(() => '');
    const integrity = inspectShiftIntegrity(log, state);
    shifts.push({ id, pendingCycle: state.pendingCycle ?? null, repository: state.repository ?? PRIMARY_REPOSITORY, integrity, status: state.status, startedAt: state.startedAt, activeMs: state.activeMs, durationMs: state.durationMs, nextCycleAt: state.nextCycleAt ?? null, publishDrafts: Boolean(state.publishDrafts), cycles: state.cycles.length, completedCycles: state.cycles.filter(cycle => cycle.status === 'completed').length, cycleRecords: state.cycles.map(cycleEvidence) });
  }
  const byStart = (a, b) => String(b.startedAt).localeCompare(String(a.startedAt));
  const generatedAt = new Date().toISOString();
  return { updatedAt: generatedAt, generatedAt, budget: budget(), runs: runs.sort(byStart).slice(0, 200), shifts: shifts.sort(byStart), historicalRepair: await historicalRepair() };
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function startPatrol(req, res, port) {
  const allowed = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
  if (!allowed.includes(req.headers.origin) || !String(req.headers['content-type']).startsWith('application/json')) {
    return json(res, 403, { error: 'Patrol controls require the local dashboard.' });
  }
  if (manualPatrol) return json(res, 409, { error: 'A manually launched patrol is already on duty.' });
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 2_048) return json(res, 413, { error: 'Request is too large.' });
  }
  const data = JSON.parse(raw);
  if (!['inspection', 'live'].includes(data.mode)) return json(res, 400, { error: 'Invalid patrol mode.' });
  const target = data.target ?? 'nightwatch';
  if (!['nightwatch', 'test'].includes(target)) return json(res, 400, { error: 'Unknown patrol repository.' });
  if (target === 'test' && data.mode !== 'inspection') return json(res, 400, { error: 'The test repository currently supports read-only inspection.' });
  const environment = { ...process.env, NIGHTWATCH_RUNS_DIR: root };
  if (target === 'test') {
    environment.NIGHTWATCH_TARGET_REPO = resolve(repo, '..', 'Test_repo_nightwatch');
    environment.NIGHTWATCH_SONAR_PROJECT = 'orpheusdark_Test_repo_nightwatch';
    environment.NIGHTWATCH_GITHUB_REPO = TEST_REPOSITORY;
  }
  if (manualPatrol) return json(res, 409, { error: 'A manually launched patrol is already on duty.' });
  const id = `patrol-${Date.now()}`;
  const child = spawn(process.execPath, ['src/cli.js', 'run', '--id', id, data.mode === 'live' ? '--live' : '--omega'], {
    cwd: repo, env: environment, stdio: 'ignore', windowsHide: true
  });
  manualPatrol = child;
  child.once('exit', () => { manualPatrol = null; });
  child.once('error', () => { manualPatrol = null; });
  await once(child, 'spawn');
  return json(res, 202, { id, mode: data.mode, target });
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob:; connect-src 'self' blob:; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'POST' && path === '/api/patrols') return await startPatrol(req, res, server.address().port);
    if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
    if (path === '/api/runs') return json(res, 200, await snapshot());
    if (path === '/api/evidence.json') {
      res.setHeader('Content-Disposition', 'attachment; filename="nightwatch-evidence.json"');
      return json(res, 200, await snapshot());
    }
    if (path === '/api/evidence') {
      const report = renderEvidenceReport(await snapshot());
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': 'attachment; filename="nightwatch-evidence.md"' });
      return res.end(report);
    }
    const download = /^\/api\/run\/([a-zA-Z0-9_-]{1,80})\/(report|events)$/.exec(path);
    if (download) {
      const [, id, kind] = download;
      const extension = kind === 'report' ? 'md' : 'jsonl';
      const expectedName = `${id}.${extension}`;
      const filename = (await listDirectory(root)).find(name => name === expectedName);
      if (!filename) { res.writeHead(404); return res.end('No recorded evidence'); }
      const file = await readFile(join(root, filename));
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.end(file);
    }
    if (!Object.hasOwn(assets, path)) { res.writeHead(404); return res.end('Not found'); }
    const [file, type] = assets[path];
    res.setHeader('Content-Type', type);
    if(path.startsWith('/addons/')){
      const addon=await readFile(file,'utf8');
      return res.end(addon.replaceAll("from 'three'", "from '/vendor/three.module.js'"));
    }
    res.end(await readFile(file));
  } catch {
    json(res, 500, { error: 'The local Watch runtime could not complete the request.' });
  }
});
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => console.log(`NightWatch command center: http://127.0.0.1:${server.address().port}`));
