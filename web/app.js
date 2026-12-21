const $ = id => document.getElementById(id);
const stages = [['scout', 'The Ranger', 'Discovery'], ['plan', 'The Strategist', 'Planning'], ['build', 'The Smith', 'Remediation'], ['verify', 'The Sentinel', 'Verification'], ['report', 'The Maester', 'Handover']];
const viewDescriptions = {
  overview: 'The fortress represents your repository and the agents responsible for its care.',
  wall: 'The ice wall represents quality gates and the protection of the main branch.',
  tree: 'The memory tree represents durable checkpoints and resumable execution.',
  fire: 'Signal fires represent the state of the active shift and its latest findings.',
  table: 'The war table represents the crew’s planned work, verification, and handover.'
};
let selected = null;
let snapshot = { runs: [], shifts: [] };

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function gateLabel(gate) {
  return ({ OK: 'Passed', ERROR: 'Failed', WARN: 'Warning', NONE: 'Not computed' })[gate] ?? 'Unknown';
}

function render() {
  const { runs, shifts } = snapshot;
  const run = runs.find(item => item.id === selected) ?? runs[0];
  selected = run?.id ?? null;
  const verified = runs.find(item => item.verification?.sonarQualityGate && item.verification.sonarQualityGate !== 'unknown');
  const gate = verified?.verification?.sonarQualityGate;
  $('gate').textContent = gateLabel(gate);
  $('gate-dot').className = `gate-dot ${gate === 'OK' ? 'ok' : gate === 'ERROR' ? 'error' : ''}`;
  $('open-issues').textContent = verified?.openIssues ?? '—';
  $('verification').textContent = verified?.verification?.tests ?? '—';
  $('total').textContent = runs.length;
  $('complete').textContent = runs.filter(item => item.status === 'completed').length;
  $('failed').textContent = runs.filter(item => item.status === 'failed').length;
  $('live').textContent = runs.filter(item => item.mode === 'live').length;
  const shift = shifts[0];
  const progress = shift ? Math.min(100, shift.activeMs / shift.durationMs * 100) : 0;
  $('shift-status').textContent = shift ? `${shift.id} · ${shift.status}` : 'No shift recorded';
  $('shift-time').textContent = shift ? `${(shift.activeMs / 3_600_000).toFixed(2)} of ${(shift.durationMs / 3_600_000).toFixed(1)} active hours` : 'Awaiting active run';
  $('shift-cycles').textContent = shift ? `${shift.completedCycles}/${shift.cycles}` : '—';
  $('shift-progress').style.width = `${progress}%`;
  $('shift-progress').parentElement.setAttribute('aria-valuenow', String(Math.round(progress)));

  $('mode').textContent = run ? `${run.mode} · ${run.status}` : 'No run selected';
  $('agents').replaceChildren(...stages.map(([key, name, role]) => {
    const completed = run?.completed?.includes(key);
    const failed = run?.failedStage === key;
    const card = element('article', '', `agent${completed ? ' done' : ''}${failed ? ' failed' : ''}`);
    card.append(element('span', role), element('b', name), element('span', completed ? 'Checkpoint saved' : failed ? 'Failed' : 'Not completed'));
    return card;
  }));
  $('runs').replaceChildren(...runs.map(item => {
    const button = element('button', '', 'run');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(item.id === selected));
    const statusClass = item.status === 'completed' ? 'status-ok' : item.status === 'failed' ? 'status-bad' : '';
    button.append(element('strong', item.id), element('span', item.status, statusClass), element('small', `${item.mode} · ${new Date(item.startedAt).toLocaleString()}`));
    button.addEventListener('click', () => { selected = item.id; render(); });
    return button;
  }));
  $('notice').textContent = run ? `Tests: ${run.verification?.tests ?? 'not recorded'} · SonarQube: ${gateLabel(run.verification?.sonarQualityGate)}` : 'No runs recorded yet.';
  $('report').textContent = run?.report || run?.reason || (run ? 'This run has no model-generated handover.' : 'Select a recorded run to see the handover.');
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
}

async function refresh() {
  try {
    const response = await fetch('/api/runs');
    if (!response.ok) throw new Error('Runtime unavailable');
    snapshot = await response.json();
    $('connection').textContent = 'Local runtime connected';
    render();
  } catch {
    $('connection').textContent = 'Runtime unavailable';
  }
}

function theme(light) {
  document.body.classList.toggle('light', light);
  $('theme').textContent = light ? 'Dark mode' : 'Light mode';
  $('theme').setAttribute('aria-pressed', String(light));
}

try { theme(localStorage.getItem('nw-theme') === 'light'); } catch { theme(false); }
$('theme').addEventListener('click', () => {
  const light = !document.body.classList.contains('light');
  theme(light);
  try { localStorage.setItem('nw-theme', light ? 'light' : 'dark'); } catch { /* Theme remains active for this page. */ }
});
function selectView(view) {
  document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  $('view-detail').textContent = viewDescriptions[view] ?? viewDescriptions.overview;
}
document.addEventListener('nightwatch:scene-select', event => selectView(event.detail.view));
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => selectView(button.dataset.view)));
$('refresh').addEventListener('click', () => { void refresh(); });
void refresh();
setInterval(() => { void refresh(); }, 5000);
