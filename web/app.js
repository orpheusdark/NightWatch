const $ = id => document.getElementById(id);
const stations = {
  scout: { number: '01', title: 'The Watchtower', role: 'Ranger · Scout', description: 'Ranges across the repository and reports actual threats detected by SonarQube.' },
  plan: { number: '02', title: 'The War Table', role: 'Steward · Planner', description: 'Omega examines the Ranger’s findings and records the proposed course of action.' },
  build: { number: '03', title: 'The Forge', role: 'Builder · Tirion', description: 'Tirion forges a scoped repair in an isolated checkout when a supported threat is present.' },
  verify: { number: '04', title: 'The Wall', role: 'Sentinel · Verifier', description: 'Tests and SonarQube quality checks determine whether the code is protected.' },
  report: { number: '05', title: 'The Memory Tree', role: 'Maester · Handover', description: 'Preserves the Watch’s checkpoints and delivers an evidence-backed raven dispatch.' }
};
const order = Object.keys(stations);
let snapshot = { runs: [], shifts: [] };
let selectedRun = null;
let selectedStage = 'scout';
let listSignature = '';
let refreshing = false;
let requestedRun = null;

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function appendInline(node, text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**')) node.append(element('strong', part.slice(2, -2)));
    else if (part.startsWith('`') && part.endsWith('`')) node.append(element('code', part.slice(1, -1)));
    else node.append(document.createTextNode(part));
  }
}

function renderProse(container, text) {
  container.replaceChildren();
  let list = null;
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) { list = null; continue; }
    if (/^[-*]\s/.test(line)) {
      if (!list) { list = element('ul', ''); container.append(list); }
      const item = element('li', ''); appendInline(item, line.slice(2)); list.append(item);
    } else {
      list = null;
      const paragraph = element('p', ''); appendInline(paragraph, line.replace(/^#{1,6}\s+/, '')); container.append(paragraph);
    }
  }
}

function gateLabel(gate) { return ({ OK: 'Holding', ERROR: 'Breached', WARN: 'Warning', NONE: 'Not computed' })[gate] ?? 'Unknown'; }
function gateFact(gate) { return ({ OK: 'Passed', ERROR: 'Failed', WARN: 'Warning', NONE: 'Not computed' })[gate] ?? 'Unknown'; }
function displayDate(value) { return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—'; }
function duration(ms) {
  if (!Number.isFinite(ms)) return '—';
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${String(minutes % 60).padStart(2,'0')}m`;
}
function statusLabel(status) {
  return ({ completed: 'Checkpoint saved', active: 'On watch', failed: 'Failed', skipped: 'Standby', waiting: 'Awaiting turn' })[status] ?? 'Unknown';
}
function currentRun() { return snapshot.runs.find(run => run.id === selectedRun) ?? snapshot.runs[0] ?? null; }

function statesFor(run) {
  const next = order.find(stage => !run?.completed?.includes(stage));
  return Object.fromEntries(order.map(stage => {
    if (run?.failedStage === stage) return [stage, 'failed'];
    if (run?.completed?.includes(stage)) return [stage, stage === 'build' && run.stages?.build?.status === 'skipped' ? 'skipped' : 'completed'];
    return [stage, run?.status === 'running' && stage === next ? 'active' : 'waiting'];
  }));
}

function addFact(container, label, value) {
  const row = element('div', '');
  row.append(element('dt', label), element('dd', value == null || value === '' ? '—' : String(value)));
  container.append(row);
}

function addAction(container, label, href, external = false) {
  const link = element('a', label);
  link.href = href;
  if (external) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
  container.append(link);
}

function renderStation(run, states) {
  const stage = stations[selectedStage];
  const evidence = run?.stages?.[selectedStage];
  const facts = $('station-facts');
  const actions = $('station-action');
  facts.replaceChildren(); actions.replaceChildren();
  $('station-number').textContent = `${stage.number} / 05`;
  $('station-title').textContent = stage.title;
  $('station-role').textContent = stage.role;
  $('station-description').textContent = stage.description;
  $('stage-state').textContent = statusLabel(states[selectedStage]);
  $('stage-state').dataset.state = states[selectedStage];
  let detail = 'This station has not completed a checkpoint for the selected patrol.';

  if (selectedStage === 'scout') {
    addFact(facts, 'Repository revision', evidence?.revision?.slice(0, 10));
    addFact(facts, 'Open Sonar findings', run?.openIssues);
    addFact(facts, 'Selected finding', evidence?.candidate?.rule ?? (evidence ? 'None' : null));
    if (evidence) detail = evidence.candidate?.message ?? (run.openIssues === 0 ? 'The Ranger surveyed the repository and found no open SonarQube issues.' : evidence.reason ?? 'Repository inventory captured at a durable checkpoint.');
    addAction(actions, 'Survey SonarQube findings ↗', 'https://sonarcloud.io/project/issues?id=orpheusdark_NightWatch', true);
  } else if (selectedStage === 'plan') {
    addFact(facts, 'Runtime', evidence?.model ? 'Omega' : null);
    addFact(facts, 'Model', evidence?.model);
    addFact(facts, 'Trace', evidence?.traceId?.slice(0, 26));
    if (evidence?.text) detail = evidence.text;
    if (run) addAction(actions, 'Open patrol checkpoint trail ↓', `/api/run/${encodeURIComponent(run.id)}/events`);
  } else if (selectedStage === 'build') {
    addFact(facts, 'Worker', evidence?.status === 'candidate' ? 'Tirion' : evidence ? 'Standby' : null);
    addFact(facts, 'Repair status', evidence?.status);
    addFact(facts, 'Files changed', evidence?.files?.length ?? null);
    if (evidence) detail = evidence.reason ?? (evidence.files?.length ? `Candidate repair: ${evidence.files.join(', ')}` : 'No repair was required for this patrol.');
    if (run?.draft?.url?.startsWith('https://github.com/orpheusdark/NightWatch/pull/')) addAction(actions, 'Review the draft pull request ↗', run.draft.url, true);
  } else if (selectedStage === 'verify') {
    addFact(facts, 'Local tests', run?.verification?.tests);
    if (run?.verification?.testEvidence?.total) addFact(facts, 'Tests passed', `${run.verification.testEvidence.passed} / ${run.verification.testEvidence.total}`);
    addFact(facts, 'SonarQube gate', gateFact(run?.verification?.sonarQualityGate));
    addFact(facts, 'Promotion', evidence?.eligibleForPR ? 'Eligible for review' : evidence ? 'Requires review' : null);
    if (evidence) detail = evidence.reason ?? 'Test and quality evidence recorded by the Sentinel.';
    addAction(actions, 'Inspect the actual quality gate ↗', 'https://sonarcloud.io/project/overview?id=orpheusdark_NightWatch', true);
  } else {
    addFact(facts, 'Completed checkpoints', run ? `${run.completed.length} / 5` : null);
    addFact(facts, 'Model', evidence?.model);
    addFact(facts, 'Trace', evidence?.traceId?.slice(0, 26));
    if (evidence?.text) detail = evidence.text;
    if (run) addAction(actions, 'Receive the morning dispatch ↓', `/api/run/${encodeURIComponent(run.id)}/report`);
  }
  if (states[selectedStage] === 'failed' && run?.failureReason) detail = run.failureReason;
  renderProse($('station-evidence'), detail);
}

function selectStage(stage, focus = true) {
  if (!stations[stage]) return;
  const changed = selectedStage !== stage;
  selectedStage = stage;
  const states = statesFor(currentRun());
  document.querySelectorAll('[data-stage]').forEach(button => {
    button.dataset.state = states[button.dataset.stage];
    button.setAttribute('aria-pressed', String(button.dataset.stage === selectedStage));
  });
  document.querySelectorAll('[data-stage-status]').forEach(label => { label.textContent = statusLabel(states[label.dataset.stageStatus]); });
  renderStation(currentRun(), states);
  document.dispatchEvent(new CustomEvent('nightwatch:map-state', { detail: { states } }));
  if (focus) {
    document.dispatchEvent(new CustomEvent('nightwatch:focus', { detail: { stage } }));
    if (changed && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $('station-evidence').animate([{ opacity: .35, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 260, easing: 'ease-out' });
    }
  }
}

function selectRun(id) {
  selectedRun = id;
  $('run-select').value = id;
  listSignature = '';
  render();
}

function renderList(runs) {
  const signature = JSON.stringify(runs.map(run => [run.id, run.status, run.completed.length])) + selectedRun;
  if (signature === listSignature) return;
  listSignature = signature;
  const select = $('run-select');
  select.replaceChildren(...(runs.length ? runs.map(run => {
    const option = element('option', `${run.id} · ${run.mode} · ${run.status}`); option.value = run.id; return option;
  }) : [element('option', 'No patrols recorded')]));
  if (selectedRun) select.value = selectedRun;
  $('runs').replaceChildren(...runs.map(run => {
    const button = element('button', '', 'run-row');
    button.type = 'button'; button.setAttribute('aria-pressed', String(run.id === selectedRun));
    const statusClass = run.status === 'completed' ? 'status-ok' : run.status === 'failed' ? 'status-bad' : 'status-warn';
    button.append(element('strong', run.id), element('span', run.status, statusClass), element('small', `${run.mode} · ${displayDate(run.startedAt)}`));
    button.addEventListener('click', () => selectRun(run.id));
    return button;
  }));
}

function renderHandover(run) {
  renderProse($('report'), run?.report || run?.reason || (run ? 'The Maester has not recorded a model-generated handover for this patrol.' : 'Select a patrol to read the generated dispatch.'));
  $('findings').replaceChildren(...(run?.issues ?? []).map(issue => {
    const card = element('div', '', 'finding');
    card.append(element('strong', `${issue.rule} · ${issue.severity}`), element('span', issue.message), element('div', `${issue.component}${issue.line ? `:${issue.line}` : ''}`));
    return card;
  }));
  $('traces').replaceChildren(...(run?.traces ?? []).map(trace => {
    const card = element('div', '', 'trace');
    card.append(element('strong', `${trace.agent} · ${trace.model}`), element('span', `Omega trace ${trace.traceId}`));
    return card;
  }));
  const download = $('download-report');
  if (run && run.status !== 'running') { download.href = `/api/run/${encodeURIComponent(run.id)}/report`; download.setAttribute('aria-disabled', 'false'); }
  else { download.href = '#handover'; download.setAttribute('aria-disabled', 'true'); }
}

function render() {
  const { runs, shifts } = snapshot;
  if (requestedRun && runs.some(run => run.id === requestedRun)) { selectedRun = requestedRun; requestedRun = null; }
  const run = currentRun();
  selectedRun = run?.id ?? null;
  const measured = runs.find(item => item.mainGate && item.mainGate !== 'unknown');
  const gate = measured?.mainGate;
  $('gate').textContent = gateLabel(gate);
  $('gate').className = `gate ${gate === 'OK' ? 'ok' : gate === 'ERROR' ? 'error' : ''}`;
  $('gate-detail').textContent = `SonarQube · ${gateFact(gate)}`;
  $('open-issues').textContent = measured?.openIssues ?? '—';
  const shift = shifts.find(item => item.status === 'running') ?? shifts[0];
  $('shift-time').textContent = duration(shift?.activeMs);
  $('shift-status').textContent = shift ? `${shift.status} · ${duration(shift.durationMs)} watch` : 'No watch recorded';
  $('shift-cycles').textContent = shift ? `${shift.completedCycles} / ${shift.cycles}` : '—';
  const progress = shift ? Math.min(100, shift.activeMs / shift.durationMs * 100) : 0;
  $('shift-progress').style.width = `${progress}%`;
  $('shift-progress').parentElement.setAttribute('aria-valuenow', String(Math.round(progress)));
  $('total').textContent = runs.length;
  $('complete').textContent = runs.filter(item => item.status === 'completed').length;
  $('failed').textContent = runs.filter(item => item.status === 'failed').length;
  $('live').textContent = runs.filter(item => item.mode === 'live').length;
  $('notice').textContent = run ? `Selected patrol · ${run.mode} · tests ${run.verification?.tests ?? 'not recorded'} · SonarQube ${gateFact(run.verification?.sonarQualityGate)}` : 'No patrols recorded.';
  renderList(runs);
  selectStage(selectedStage, false);
  renderHandover(run);
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const response = await fetch('/api/runs');
    if (!response.ok) throw new Error('Runtime unavailable');
    snapshot = await response.json();
    $('connection').textContent = 'The Watch is connected';
    $('runtime-dot').classList.add('connected');
    render();
  } catch {
    $('connection').textContent = 'The Watch is disconnected';
    $('runtime-dot').classList.remove('connected');
  } finally { refreshing = false; }
}

async function startOperation(live) {
  const controls = [$('run-live'), $('run-inspection')]; controls.forEach(button => { button.disabled = true; });
  $('action-status').textContent = live ? 'Mustering the Watch…' : 'Sending the Ranger…';
  try {
    const response = await fetch('/api/patrols', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: live ? 'live' : 'inspection' }) });
    const receipt = await response.json();
    if (!response.ok) throw new Error(receipt.error || 'The patrol could not start');
    requestedRun = receipt.id;
    selectedStage = 'scout';
    $('action-status').textContent = `Patrol started · ${receipt.id}`;
    await refresh();
  } catch (error) { $('action-status').textContent = error.message; }
  finally { controls.forEach(button => { button.disabled = false; }); }
}

function theme(light) {
  document.body.classList.toggle('light', light);
  $('theme-label').textContent = light ? 'Dark' : 'Light';
  $('theme').setAttribute('aria-pressed', String(light));
}
try { theme(localStorage.getItem('nw-theme') === 'light'); } catch { theme(false); }
$('theme').addEventListener('click', () => {
  const light = !document.body.classList.contains('light'); theme(light);
  try { localStorage.setItem('nw-theme', light ? 'light' : 'dark'); } catch { /* Current page theme remains active. */ }
});
document.querySelectorAll('[data-stage]').forEach(button => button.addEventListener('click', () => selectStage(button.dataset.stage)));
$('run-select').addEventListener('change', event => selectRun(event.target.value));
$('refresh').addEventListener('click', () => { void refresh(); });
$('run-inspection').addEventListener('click', () => { void startOperation(false); });
$('run-live').addEventListener('click', () => { void startOperation(true); });
void refresh();
setInterval(() => { void refresh(); }, 4000);


function startWallWeather() {
  const canvas = $('wall-weather');
  const context = canvas.getContext('2d');
  if (!context) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, flakes = [], frame = null, previous = null, elapsed = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(230, Math.max(65, Math.round(width * height / 6200)));
    flakes = Array.from({ length: count }, () => {
      const depth = Math.random();
      return {
        x: Math.random() * width, y: Math.random() * height,
        radius: .55 + depth * depth * 1.55,
        speed: 18 + depth * 48,
        depth,
        phase: Math.random() * Math.PI * 2
      };
    });
  }

  function draw(now) {
    frame = null;
    const dt = previous === null ? 0 : Math.min((now - previous) / 1000, .05);
    previous = now;
    elapsed += dt;

    // A calm snowfall builds into a five-second crosswind every 18 seconds.
    // The smooth envelope avoids sudden changes at the start/end of a gust.
    const gustPhase = (elapsed + 13) % 18;
    const gust = gustPhase < 5 ? Math.sin(Math.PI * gustPhase / 5) ** 2 : 0;
    const wind = 13 + 210 * gust;
    const light = document.body.classList.contains('light');
    context.clearRect(0, 0, width, height);
    context.lineCap = 'round';
    context.fillStyle = light ? '#56738a' : '#e2f1ff';
    context.strokeStyle = context.fillStyle;

    for (const flake of flakes) {
      const vx = wind * (.42 + flake.depth * .85) + 9 * Math.sin(elapsed * 1.2 + flake.phase);
      const vy = flake.speed * (1 + gust * .35);
      flake.x = (flake.x + vx * dt + width + 40) % (width + 40);
      flake.y = (flake.y + vy * dt + height + 40) % (height + 40);
      const x = flake.x - 20, y = flake.y - 20;
      context.globalAlpha = (light ? .14 : .24) + flake.depth * (light ? .15 : .29);
      context.beginPath();
      context.arc(x, y, flake.radius, 0, Math.PI * 2);
      context.fill();

      if (gust > .12 && flake.depth > .52) {
        const tail = gust * (.035 + flake.depth * .025);
        context.globalAlpha *= gust * .53;
        context.lineWidth = flake.radius * .9;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - vx * tail, y - vy * tail);
        context.stroke();
      }
    }
    context.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }

  function syncMotion() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    previous = null;
    context.clearRect(0, 0, width, height);
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }

  resize();
  window.addEventListener('resize', resize);
  motion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  syncMotion();
}

startWallWeather();