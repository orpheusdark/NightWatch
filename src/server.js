import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.NIGHTWATCH_RUNS_DIR || './runs');
const web = fileURLToPath(new URL('../web/', import.meta.url));
const vendor = fileURLToPath(new URL('../node_modules/three/build/', import.meta.url));
const assets = {
  '/': [join(web, 'index.html'), 'text/html; charset=utf-8'],
  '/style.css': [join(web, 'style.css'), 'text/css'],
  '/app.js': [join(web, 'app.js'), 'text/javascript'],
  '/scene.js': [join(web, 'scene.js'), 'text/javascript'],
  '/vendor/three.module.js': [join(vendor, 'three.module.js'), 'text/javascript'],
  '/vendor/three.core.js': [join(vendor, 'three.core.js'), 'text/javascript']
};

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

async function snapshot() {
  const runs = [];
  const names = await listDirectory(root);
  for (const name of names.filter(n => /^[a-zA-Z0-9_-]{1,80}\.json$/.test(n))) {
    const state = await readState(join(root, name));
    if (!state || typeof state.id !== 'string' || !Number.isFinite(Date.parse(state.startedAt)) || !Array.isArray(state.completed)) continue;
    const results = state.results ?? {};
    const sonar = results.scout?.issues ?? results.verify?.sonarIssues;
    const traces = ['plan', 'report'].flatMap(agent => results[agent]?.modelReceipt ? [{ agent, ...results[agent].modelReceipt }] : []);
    runs.push({
      id: state.id, mode: state.mode, status: state.status, startedAt: state.startedAt, finishedAt: state.finishedAt,
      completed: state.completed, failedStage: state.failedStage, verification: results.verify ? { tests: results.verify.tests, sonarQualityGate: results.verify.sonarQualityGate } : null,
      openIssues: sonar?.total ?? null, issues: sonar?.issues ?? [], report: results.report?.finding ?? null, reason: results.build?.reason ?? null, traces
    });
  }
  const shifts = [];
  const shiftNames = await listDirectory(join(root, 'shifts'));
  for (const id of shiftNames.filter(name => /^[a-zA-Z0-9_-]{1,55}$/.test(name))) {
    const state = await readState(join(root, 'shifts', id, 'state.json'));
    if (!state || !Array.isArray(state.cycles)) continue;
    shifts.push({ id, status: state.status, startedAt: state.startedAt, activeMs: state.activeMs, durationMs: state.durationMs, cycles: state.cycles.length, completedCycles: state.cycles.filter(cycle => cycle.status === 'completed').length });
  }
  const byStart = (a, b) => String(b.startedAt).localeCompare(String(a.startedAt));
  return { runs: runs.sort(byStart).slice(0, 200), shifts: shifts.sort(byStart), updatedAt: new Date().toISOString() };
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/api/runs') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(await snapshot())); }
    if (!Object.hasOwn(assets, path)) { res.writeHead(404); return res.end('Not found'); }
    const [file, type] = assets[path];
    res.setHeader('Content-Type', type);
    res.end(await readFile(file));
  } catch {
    res.writeHead(500);
    res.end('Unable to load local run data');
  }
});
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => console.log(`NightWatch command center: http://127.0.0.1:${server.address().port}`));
