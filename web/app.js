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
let followWatch = true;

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
function isTestRun(run) { return run?.repository === 'orpheusdark/Test_repo_nightwatch'; }
function sonarProject(run) { return isTestRun(run) ? 'orpheusdark_Test_repo_nightwatch' : 'orpheusdark_NightWatch'; }
function currentRun() { return snapshot.runs.find(run => run.id === selectedRun) ?? null; }

function statesFor(run) {
  const next = run?.activity?.stage;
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
    addAction(actions, 'Survey SonarQube findings ↗', 'https://sonarcloud.io/project/issues?id=' + sonarProject(run), true);
    if (isTestRun(run)) {
      addFact(facts, 'Open GitHub issues', run?.githubIssues?.total);
      addAction(actions, 'Ranger issue board ↗', 'https://github.com/orpheusdark/Test_repo_nightwatch/issues', true);
    }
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
    addAction(actions, 'Inspect the actual quality gate ↗', 'https://sonarcloud.io/project/overview?id=' + sonarProject(run), true);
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
  followWatch = false;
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
    const option = element('option', `${run.id} · ${isTestRun(run) ? 'Training grounds · ' : ''}${run.mode} · ${run.status}`); option.value = run.id; return option;
  }) : [element('option', 'No patrols recorded')]));
  if (selectedRun) select.value = selectedRun;
  $('runs').replaceChildren(...runs.map(run => {
    const button = element('button', '', 'run-row');
    button.type = 'button'; button.setAttribute('aria-pressed', String(run.id === selectedRun));
    const statusClass = run.status === 'completed' ? 'status-ok' : run.status === 'failed' ? 'status-bad' : 'status-warn';
    button.append(element('strong', run.id), element('span', run.status, statusClass), element('small', `${isTestRun(run) ? 'Training grounds · ' : ''}${run.mode} · ${displayDate(run.startedAt)}`));
    button.addEventListener('click', () => selectRun(run.id));
    return button;
  }));
}

const severityOrder = ['BLOCKER', 'CRITICAL', 'HIGH', 'MAJOR', 'MEDIUM', 'MINOR', 'LOW', 'INFO'];
let issueFilter = 'ALL';
let operationsSignature = '';
let recoverySignature = '';
let lastDispatchRun = null;
let eventsInitialized = false;
const observedDispatches = new Set();

function issueSeverity(issue) {
  return String(issue.severity ?? 'UNKNOWN').toUpperCase();
}

function criticalIssue(issue) {
  return ['BLOCKER', 'CRITICAL'].includes(issueSeverity(issue)) ||
    (issue.impacts ?? []).some(impact => String(impact.softwareQuality).toUpperCase() === 'SECURITY' &&
      ['BLOCKER', 'HIGH'].includes(String(impact.severity).toUpperCase()));
}

function securityIssue(issue) {
  return issue.type === 'VULNERABILITY' || (issue.impacts ?? []).some(impact => impact.softwareQuality === 'SECURITY');
}

function checkpointEvents(run) {
  return (run?.events ?? []).filter(event => event.type === 'stage_completed' && stations[event.stage]);
}

function dispatchRoutes(run) {
  const events = checkpointEvents(run);
  return events.slice(1).map((event, index) => ({
    runId: run.id, from: events[index].stage, to: event.stage, at: event.at,
    key: [run.id, event.stage, event.at].join('|')
  }));
}

function sendRavens(routes, replay = false) {
  if (!routes.length) return;
  document.dispatchEvent(new CustomEvent('nightwatch:dispatches', { detail: { routes, replay } }));
  const route = routes[0];
  $('dispatch-status').textContent = (replay ? 'Replay · ' : 'New dispatch · ') +
    stations[route.from].title + ' → ' + stations[route.to].title + ' · ' + displayDate(route.at);
}

function observeDispatches() {
  const selected = currentRun();
  const incoming = [];
  for (const run of snapshot.runs) {
    for (const route of dispatchRoutes(run)) {
      if (observedDispatches.has(route.key)) continue;
      observedDispatches.add(route.key);
      if (eventsInitialized && run.id === selected?.id) incoming.push(route);
    }
  }
  eventsInitialized = true;
  if (document.body.dataset.replay !== 'true') sendRavens(incoming);
}

function renderWarTable(run, issues, critical, completeEvidence) {
  const signal = $('signal-status');
  const securityCount = critical.filter(securityIssue).length;
  const signalText = critical.length
    ? 'Signal fires lit · ' + critical.length + ' critical finding(s) · ' + securityCount + ' security'
    : 'Signal fires dark · ' + (completeEvidence ? 'No critical findings' : 'Evidence incomplete');
  if (signal.textContent !== signalText) signal.textContent = signalText;
  signal.dataset.lit = String(critical.length > 0);
  const candidate = run?.stages?.scout?.candidate;
  const counts = ['ALL', ...severityOrder.filter(level => ['BLOCKER', 'CRITICAL', 'MAJOR', 'MINOR', 'INFO'].includes(level) || issues.some(issue => issueSeverity(issue) === level))];
  $('issue-counts').replaceChildren(...counts.map(severity => {
    const count = severity === 'ALL' ? issues.length : issues.filter(issue => issueSeverity(issue) === severity).length;
    const button = element('button', '', 'issue-count');
    button.type = 'button';
    button.dataset.severity = severity;
    button.setAttribute('aria-pressed', String(severity === issueFilter));
    button.append(element('small', severity), element('strong', completeEvidence || count ? String(count) : '—'));
    button.addEventListener('click', () => {
      issueFilter = severity;
      operationsSignature = '';
      renderOperations(currentRun());
      [...$('issue-counts').children].find(item => item.dataset.severity === severity)?.focus();
    });
    return button;
  }));
  const rank = issue => severityOrder.indexOf(issueSeverity(issue)) < 0 ? severityOrder.length : severityOrder.indexOf(issueSeverity(issue));
  const ordered = issues.filter(issue => issueFilter === 'ALL' || issueSeverity(issue) === issueFilter);
  ordered.sort((a, b) => $('issue-order').value === 'file' ? String(a.component).localeCompare(String(b.component)) : rank(a) - rank(b));
  $('issues').replaceChildren(...ordered.map(issue => {
    const card = element('article', '', 'issue-card');
    card.dataset.severity = issueSeverity(issue);
    const headline = element('div', '', 'issue-title');
    headline.append(element('strong', (issue.rule ?? 'Unknown rule') + ' · ' + issueSeverity(issue)));
    if (candidate?.key && candidate.key === issue.key) headline.append(element('span', 'Selected for repair', 'candidate-tag'));
    card.append(headline, element('p', issue.message ?? 'No message recorded'),
      element('small', (issue.component ?? 'Unknown source') + (issue.line ? ':' + issue.line : '') + ' · ' + (issue.type ?? 'Type not recorded')));
    return card;
  }));
  if (!ordered.length) {
    const message = issues.length ? 'No findings match this severity.' :
      completeEvidence && run?.openIssues === 0 ? 'The realm is clear. No open findings in this patrol.' : 'No issue details available for this patrol.';
    $('issues').append(element('p', message, 'operation-empty'));
  }
  $('issue-summary').textContent = run?.openIssues == null ? 'SonarQube evidence unavailable' :
    run.openIssues + ' open findings · ' + issues.length + ' recorded · ' + (candidate ? 'Repair candidate selected' : 'No selected repair');
  $('source-revision').textContent = 'Patrol ' + (run?.id ?? '—') + ' · Revision ' + (run?.stages?.scout?.revision ?? 'not recorded');
}

function renderMemory(run) {
  const events = run?.events ?? [];
  const resumed = events.filter(event => event.type === 'run_resumed');
  const recoveryRuns = snapshot.runs.filter(item => (item.events ?? []).some(event => event.type === 'run_resumed'));
  const signature = JSON.stringify(recoveryRuns.map(item => [item.id, item.status]));
  if (signature !== recoverySignature) {
    recoverySignature = signature;
    const placeholder = element('option', recoveryRuns.length ? 'Select a recovery record' : 'No recovery records');
    placeholder.value = '';
    $('recovered-runs').replaceChildren(placeholder, ...recoveryRuns.map(item => {
      const option = element('option', item.id + ' · ' + item.status);
      option.value = item.id;
      return option;
    }));
  }
  $('recovered-runs').value = recoveryRuns.some(item => item.id === run?.id) ? run.id : '';
  const labels = { run_started: 'Watch began', run_resumed: 'Watch resumed from checkpoint', run_failed: 'Watch interrupted', run_completed: 'Watch completed', run_paused: 'Watch paused', run_recovered: 'Watch recovered', recovery_attempted: 'Recovery attempted' };
  const rows = events.map(event => {
    const stage = stations[event.stage];
    const row = element(stage ? 'button' : 'div', '', 'checkpoint');
    row.dataset.kind = event.type;
    row.append(element('strong', stage ? stage.title + ' · checkpoint saved' : labels[event.type] ?? event.type),
      element('small', displayDate(event.at)));
    if (stage) {
      row.type = 'button';
      row.addEventListener('click', () => {
        selectStage(event.stage);
        const routes = { scout: 'watchtower', plan: 'war-table', build: 'forge', verify: 'wall', report: 'memory-tree' };
        document.dispatchEvent(new CustomEvent('nightwatch:navigate', { detail: { route: routes[event.stage] } }));
      });
    }
    return row;
  });
  $('checkpoint-trail').replaceChildren(...rows);
  if (!rows.length) $('checkpoint-trail').append(element('p', 'No recorded checkpoint events.', 'operation-empty'));
  $('memory-status').textContent = checkpointEvents(run).length + ' saved checkpoints · ' +
    resumed.length + ' resume event(s) · ' + (resumed.length ? run.status === 'completed' ? 'Recovered and completed' : 'Recovery ' + run.status : 'No resume recorded');
  const download = $('download-events');
  download.href = run && events.length ? '/api/run/' + encodeURIComponent(run.id) + '/events' : '#memory-tree';
  download.setAttribute('aria-disabled', String(!run || !events.length));
}

function renderOperations(run, force = false) {
  const issues = Array.isArray(run?.issues) ? run.issues : [];
  const critical = issues.filter(criticalIssue);
  const completeEvidence = Number.isFinite(run?.openIssues) && run.openIssues === issues.length;
  const lit = critical.length > 0;
  $('fortress-scene').classList.toggle('critical-lit', lit);
  document.dispatchEvent(new CustomEvent('nightwatch:signal', { detail: { lit } }));
  audio.setFire(lit);
  const signature = JSON.stringify([run?.id, run?.status, run?.openIssues, issues, run?.events, issueFilter, $('issue-order').value, snapshot.runs.map(item => [item.id, item.status, item.events?.length])]);
  if (force || signature !== operationsSignature) {
    operationsSignature = signature;
    renderWarTable(run, issues, critical, completeEvidence);
    renderMemory(run);
  }
  const routes = dispatchRoutes(run);
  $('replay-ravens').disabled = !routes.length;
  if (lastDispatchRun !== run?.id) {
    lastDispatchRun = run?.id;
    document.dispatchEvent(new Event('nightwatch:cancel-dispatches'));
    const route = routes.at(-1);
    $('dispatch-status').textContent = route ? 'Recorded dispatch · ' + stations[route.from].title + ' → ' + stations[route.to].title : 'Awaiting the next checkpoint';
  }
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
  if (requestedRun && runs.some(run => run.id === requestedRun)) { selectedRun = requestedRun; requestedRun = null; followWatch = false; }
  if (followWatch) selectedRun = runs.find(item => isTestRun(item) === (document.getElementById('stronghold').value === 'test'))?.id ?? null;
  const run = currentRun();
  selectedRun = run?.id ?? null;
  if (run) {
    const targetId = isTestRun(run) ? 'test' : 'nightwatch';
    if ($('stronghold').value !== targetId) {
      $('stronghold').value = targetId;
      updatePatrolTarget();
    }
  }
  $('follow-watch').setAttribute('aria-pressed', String(followWatch));
  $('follow-watch').textContent = followWatch ? 'Following latest' : 'Follow latest';
  const target=run??{repository:$('stronghold').value==='test'?'orpheusdark/Test_repo_nightwatch':'orpheusdark/NightWatch'};
  const measured = runs.find(item => isTestRun(item) === isTestRun(target) && item.mainGate && item.mainGate !== 'unknown');
  const project = sonarProject(target);
  $('gate-link-main').href = 'https://sonarcloud.io/project/overview?id=' + project;
  $('sonar-issues-link').href = 'https://sonarcloud.io/project/issues?id=' + project;
  const gate = measured?.mainGate;
  $('gate').textContent = gateLabel(gate);
  $('gate').className = `gate ${gate === 'OK' ? 'ok' : gate === 'ERROR' ? 'error' : ''}`;
  $('gate-detail').textContent = `SonarQube · ${gateFact(gate)}`;
  $('open-issues').textContent = measured?.openIssues ?? '—';
  const relevantShifts=shifts.filter(s=>isTestRun(s)===isTestRun(target));
  const shift = relevantShifts.find(item => item.status === 'running') ?? relevantShifts[0];
  const observedMs = shift?.integrity?.creditedActiveMs ?? shift?.activeMs;
  $('shift-time').textContent = duration(observedMs);
  $('shift-status').textContent = shift?.integrity?.status === 'interrupted' ? 'Continuity gap · evidence incomplete' : shift ? `${shift.status} · ${duration(shift.durationMs)} watch` : 'No watch recorded';
  $('shift-cycles').textContent = shift ? `${shift.completedCycles} / ${shift.cycles}` : '—';
  const progress = shift ? Math.min(100, observedMs / shift.durationMs * 100) : 0;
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
  renderOperations(run);
  document.dispatchEvent(new CustomEvent('nightwatch:evidence', { detail: { data: snapshot, run } }));
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const response = await fetch('/api/runs',{signal:AbortSignal.timeout(9000)});
    if (!response.ok) throw new Error('Runtime unavailable');
    snapshot = await response.json();
    $('connection').textContent = 'The Watch is connected';
    $('runtime-dot').classList.add('connected');
    render();
    observeDispatches();
  } catch {
    for(const item of snapshot.runs)item.activity=null;
    render();
    $('connection').textContent = 'The Watch is disconnected';
    $('runtime-dot').classList.remove('connected');
  } finally { refreshing = false; }
}

async function startOperation(live) {
  const controls = [$('run-live'), $('run-inspection')]; controls.forEach(button => { button.disabled = true; });
  $('action-status').textContent = live ? 'Mustering the Watch…' : 'Sending the Ranger…';
  try {
    const response = await fetch('/api/patrols', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: live ? 'live' : 'inspection', target: $('stronghold').value }) });
    const receipt = await response.json();
    if (!response.ok) throw new Error(receipt.error || 'The patrol could not start');
    requestedRun = receipt.id;
    selectedStage = 'scout';
    $('action-status').textContent = `Patrol started · ${receipt.id}`;
    await refresh();
  } catch (error) { $('action-status').textContent = error.message; }
  finally { controls.forEach(button => { button.disabled = false; }); updatePatrolTarget(); }
}

function updatePatrolTarget() {
  const testRealm = $('stronghold').value === 'test';
  $('run-live').disabled = testRealm;
  $('run-live').title = testRealm ? 'Training grounds currently support a read-only inspection' : 'Start a live Omega patrol with the configured model';
}
$('stronghold').addEventListener('change', () => {
  if (document.body.dataset.replay) $('director-stop').click();
  updatePatrolTarget();
  followWatch=true;
  render();
});
updatePatrolTarget();

function theme(light) {
  document.body.classList.toggle('light', light);
  $('theme').title = light ? 'Switch to dark theme' : 'Switch to light theme';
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
$('issue-order').addEventListener('change', () => renderOperations(currentRun()));
$('recovered-runs').addEventListener('change', event => { if (event.target.value) selectRun(event.target.value); });
$('replay-ravens').addEventListener('click', () => {
  document.getElementById('reset-map').click();
  document.dispatchEvent(new Event('nightwatch:cancel-dispatches'));
  sendRavens(dispatchRoutes(currentRun()), true);
});

function createAmbientAudio() {
  let context, master, fire, enabled = false, lit = false;
  const toggle = $('audio-toggle');
  let windLevel,bird,anvil,lastStrike=0;
  function source(x,y,z){
    const pan=context.createPanner();
    pan.refDistance=4;
    pan.positionX.value=x;pan.positionY.value=y;pan.positionZ.value=z;
    pan.connect(master);
    return pan;
  }
  function hammer(){
    const t=context.currentTime;
    if(t-lastStrike<.78)return;
    lastStrike=t;
    const tone=context.createOscillator(),gain=context.createGain();
    tone.type='triangle';tone.frequency.value=875;
    gain.gain.setValueAtTime(.21,t);gain.gain.exponentialRampToValueAtTime(.001,t+.24);
    tone.connect(gain).connect(anvil);tone.start(t);tone.stop(t+.25);
  }
  document.addEventListener('watch:sound',({detail:d})=>{
    if(!enabled||!bird)return;
    const listener=context.listener;
    for(const axis of ['X','Y','Z']){
      const key=axis.toLowerCase();
      listener['position'+axis].value=d.position[key];
      listener['forward'+axis].value=d.forward[key];
      if(d.raven)bird['position'+axis].value=d.raven[key];
    }
    windLevel.gain.setTargetAtTime(d.indoor?.13:1,context.currentTime,.16);
    if(d.striking)hammer();
  });
  function noiseBuffer() {
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < samples.length; i++) {
      previous = (previous + (Math.random() * 2 - 1) * .02) / 1.02;
      samples[i] = previous * 4;
    }
    return buffer;
  }
  function initialize() {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = .25;
    master.connect(context.destination);
    const wind = context.createBufferSource();
    wind.buffer = noiseBuffer();
    wind.loop = true;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass'; lowpass.frequency.value = 450;
    windLevel=context.createGain();
    bird=source(-11,3,1);anvil=source(16.5,1,3.2);
    wind.connect(lowpass).connect(windLevel).connect(master);
    wind.start();
    const gust = context.createOscillator();
    gust.frequency.value = 1 / 18;
    const gustDepth = context.createGain();
    gustDepth.gain.value = 160;
    gust.connect(gustDepth).connect(lowpass.frequency);
    gust.start();
    const crackle = context.createBufferSource();
    const crackleBuffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = crackleBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      if (Math.random() < .004) samples[i] = Math.random() * 2 - 1;
    }
    crackle.buffer = crackleBuffer; crackle.loop = true;
    fire = context.createGain(); fire.gain.value = 0;
    crackle.connect(fire).connect(source(15,21,-23)); fire.connect(source(-19,11,-12)); crackle.start();
  }
  function setFire(next) {
    lit = next;
    if (fire) fire.gain.setTargetAtTime(lit ? .32 : 0, context.currentTime, .08);
  }
  function raven() {
    if (!enabled || !context || context.state !== 'running') return;
    const t = context.currentTime;
    const oscillator = context.createOscillator();
    const tone = context.createBiquadFilter();
    tone.type = 'bandpass'; tone.frequency.value = 850;
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(165, t);
    oscillator.frequency.exponentialRampToValueAtTime(87, t + .28);
    const volume = context.createGain();
    volume.gain.setValueAtTime(.001, t);
    volume.gain.linearRampToValueAtTime(.10, t + .035);
    volume.gain.exponentialRampToValueAtTime(.001, t + .3);
    oscillator.connect(tone).connect(volume).connect(bird);
    oscillator.start(t); oscillator.stop(t + .31);
  }
  toggle.addEventListener('click', async () => {
    try {
      enabled = !enabled;
      if (enabled) {
        if (!context) initialize();
        await context.resume();
        setFire(lit);
      } else if (context) {
        await context.suspend();
      }
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.title = enabled ? 'Mute ambient sound' : 'Enable ambient sound';
    } catch {
      enabled = false;
      toggle.setAttribute('aria-pressed', 'false');
      toggle.title = 'Ambient sound unavailable';
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!context || !enabled) return;
    if (document.hidden) void context.suspend();
    else void context.resume();
  });
  document.addEventListener('nightwatch:raven-in-flight', raven);
  document.addEventListener('nightwatch:watch-bell', event => {
    if (!enabled || !context || context.state !== 'running') return;
    const kind = event.detail.kind;
    const root = kind === 'critical' ? 220 : kind === 'failed' ? 165 : 330;
    for (const [index, ratio] of [1, 1.5, 2.01].entries()) {
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      const t = context.currentTime + index * .08;
      oscillator.type = 'sine';
      oscillator.frequency.value = root * ratio;
      volume.gain.setValueAtTime(.001, t);
      volume.gain.linearRampToValueAtTime(.16 / (index + 1), t + .025);
      volume.gain.exponentialRampToValueAtTime(.001, t + .65);
      oscillator.connect(volume).connect(master);
      oscillator.start(t); oscillator.stop(t + .66);
    }
  });
  return { setFire };
}
const audio = createAmbientAudio();
$('follow-watch').addEventListener('click', () => {
  followWatch = !followWatch;
  render();
});
document.addEventListener('nightwatch:raven-in-flight', event => {
  const route = event.detail.route;
  $('dispatch-status').textContent = (route.replay ? 'Replay · ' : 'New dispatch · ') +
    stations[route.from].title + ' → ' + stations[route.to].title + ' · ' + displayDate(route.at);
});
document.addEventListener("watch:ready",render);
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