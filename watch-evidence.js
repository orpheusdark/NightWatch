(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const node = (tag, text = '', className = '') => {
    const item = document.createElement(tag);
    item.textContent = text;
    if (className) item.className = className;
    return item;
  };
  const fmt = value => Number.isFinite(value) ? value.toLocaleString() : '—';
  const money = value => Number.isFinite(value) ? '$' + value.toFixed(5) : 'Unpriced';
  const when = value => Number.isFinite(Date.parse(value)) ?
    new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Time unavailable';
  const severity = issue => String(issue.severity ?? 'UNKNOWN').toUpperCase();
  const critical = issue => ['BLOCKER', 'CRITICAL'].includes(severity(issue)) ||
    (Array.isArray(issue.impacts) && issue.impacts.some(impact => impact.softwareQuality === 'SECURITY' &&
      ['HIGH', 'BLOCKER'].includes(impact.severity)));
  const sourceFile = issue => String(issue.component ?? 'Unknown source').split(':').slice(1).join(':') || String(issue.component ?? 'Unknown source');
  const empty = text => node('p', text, 'operation-empty');
  const facts = (container, entries) => {
    container.replaceChildren(...entries.map(([label, value]) => {
      const item = node('div', '', 'evidence-fact');
      item.append(node('small', label), node('strong', value ?? '—'));
      return item;
    }));
  };

  let current = { data: { runs: [], shifts: [] }, run: null };
  let selectedFile = null, archivedThreat = false, archivedForge = false;
  let previousRunId = null, initializedAlerts = false;
  const observedAlerts = new Set();
  const signatures = new Map();
  const changed = (key, value) => {
    const signature = JSON.stringify(value);
    if (signatures.get(key) === signature) return false;
    signatures.set(key, signature);
    return true;
  };

  function renderThreats() {
    const { data, run } = current;
    const archive = data.historicalRepair;
    if (!archive?.issue) archivedThreat = false;
    const issues = archivedThreat ? [archive.issue] : run?.issues ?? [];
    const regions = new Map();
    for (const issue of issues) {
      const file = sourceFile(issue);
      if (!regions.has(file)) regions.set(file, []);
      regions.get(file).push(issue);
    }
    const sorted = [...regions.entries()].sort((a, b) =>
      b[1].filter(critical).length - a[1].filter(critical).length || b[1].length - a[1].length || a[0].localeCompare(b[0]));
    if (!regions.has(selectedFile)) selectedFile = sorted[0]?.[0] ?? null;
    const summary = archivedThreat ? 'Historical finding · archived isolated repair' :
      run?.openIssues == null ? 'No SonarQube survey evidence for this patrol' :
      run.openIssues + ' open findings · ' + sorted.length + ' recorded source files';
    byId('threat-summary').textContent = summary;
    const cards = sorted.map(([file, list]) => {
      const card = node('button', '', 'threat-region');
      const danger = list.some(critical);
      card.type = 'button';
      card.dataset.risk = danger ? 'critical' : 'observed';
      card.setAttribute('aria-pressed', String(selectedFile === file));
      card.append(node('span', file, 'threat-file'), node('strong', String(list.length)), node('small', danger ? 'Critical threat' : 'Recorded finding'));
      card.addEventListener('click', () => {
        selectedFile = file;
        renderThreats();
        [...byId('threat-regions').children].find(item => item.dataset.file === file)?.focus();
      });
      card.dataset.file = file;
      return card;
    });
    if (archive?.issue) {
      const button = node('button', archivedThreat ? 'Return to selected patrol' : 'Inspect historical finding', 'quiet threat-archive');
      button.type = 'button';
      button.addEventListener('click', () => { archivedThreat = !archivedThreat; selectedFile = null; renderThreats(); });
      cards.push(button);
    }
    if (!sorted.length) cards.unshift(empty(run?.openIssues === 0 ? 'No threats recorded in this patrol.' : 'No file-level findings available.'));
    byId('threat-regions').replaceChildren(...cards);
    const github = run?.githubIssues;
    const githubPanel = byId('github-findings');
    githubPanel.replaceChildren();
    if (github) {
      githubPanel.append(node('h3', 'GitHub issue reports', 'evidence-subtitle'));
      githubPanel.append(node('p', github.status === 'observed' ? (github.total ?? github.issues.length) + ' open reports observed' : github.reason ?? 'GitHub issue evidence unavailable', 'muted'));
      for (const issue of github.issues ?? []) {
        const card = node('article', '', 'issue-card');
        const link = node('a', '#' + issue.number + ' · ' + issue.title, 'operation-link');
        if (issue.url?.startsWith('https://github.com/orpheusdark/Test_repo_nightwatch/issues/')) {
          link.href = issue.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        }
        card.append(link, node('small', 'Reported by ' + (issue.author ?? 'unknown')), node('p', issue.body ?? ''));
        githubPanel.append(card);
      }
    }
    const detail = regions.get(selectedFile) ?? [];
    byId('threat-detail').replaceChildren(...detail.map(issue => {
      const card = node('article', '', 'issue-card');
      card.dataset.severity = severity(issue);
      card.append(node('strong', (issue.rule ?? 'Unknown rule') + ' · ' + severity(issue)),
        node('p', issue.message ?? 'No description recorded'),
        node('small', sourceFile(issue) + (issue.line ? ':' + issue.line : '')));
      return card;
    }));
  }

  function renderDiff(container, patch) {
    if (!patch) {
      container.replaceChildren(empty('No recorded candidate diff for this repair.'));
      return;
    }
    const before = node('div', '', 'diff-column');
    const after = node('div', '', 'diff-column');
    before.append(node('h3', 'Before'));
    after.append(node('h3', 'After'));
    const left = node('pre', '', 'diff-code'), right = node('pre', '', 'diff-code');
    for (const line of patch.split(/\r?\n/)) {
      if (/^(diff --git|index |--- |\+\+\+ )/.test(line)) continue;
      const removed = line.startsWith('-'), added = line.startsWith('+');
      const type = line.startsWith('@@') ? 'diff-hunk' : 'diff-context';
      left.append(node('span', added ? ' ' : line, removed ? 'diff-removed' : added ? 'diff-spacer' : type));
      right.append(node('span', removed ? ' ' : line, added ? 'diff-added' : removed ? 'diff-spacer' : type));
    }
    before.append(left); after.append(right);
    container.replaceChildren(before, after);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      container.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 350 });
    }
  }

  function renderForge() {
    const { data, run } = current;
    const archive = data.historicalRepair;
    if (!archive) archivedForge = false;
    const build = archivedForge ? archive.build : run?.stages?.build;
    const verification = archivedForge ? archive.verification : run?.verification;
    const issue = archivedForge ? archive.issue : run?.stages?.scout?.candidate;
    byId('forge-archive').disabled = !archive;
    byId('forge-current').setAttribute('aria-pressed', String(!archivedForge));
    byId('forge-archive').setAttribute('aria-pressed', String(archivedForge));
    byId('forge-summary').textContent = (archivedForge ? 'Historical isolated repair · ' : 'Selected patrol · ') +
      (build?.status ?? 'No build checkpoint');
    facts(byId('forge-details'), [
      ['Finding', issue?.rule ?? build?.issueKey ?? 'None selected'],
      ['Changed files', build?.files?.join(', ') || 'None recorded'],
      ['Local verification', verification?.tests ?? 'Not recorded'],
      ['Candidate quality gate', verification?.sonarQualityGate ?? 'Unknown']
    ]);
    renderDiff(byId('forge-diff'), build?.diff);
    if (archivedForge) byId('forge-diff').append(node('p', 'Archived reconstruction · no current PR admission. ' + (verification?.reason ?? ''), 'muted evidence-note'));
    else {
      if (build?.reason) byId('forge-diff').append(node('p', build.reason, 'muted evidence-note'));
      if (build?.diffHash && verification?.diffHash) {
        byId('forge-diff').append(node('p', build.diffHash === verification.diffHash ?
          'The recorded diff matches the verified SHA-256.' : 'The displayed diff differs from the verified candidate hash.', 'muted evidence-note'));
      }
      if (build?.diffTruncated) byId('forge-diff').append(node('p', 'Displayed patch is limited to 100,000 characters.', 'muted evidence-note'));
    }
  }

  function receiptsFor(run) {
    const receipts = (run?.traces ?? []).map(trace => ({ ...trace, label: trace.agent ?? 'Omega' }));
    const build = run?.stages?.build;
    if (build?.usage) receipts.push({ label: 'Tirion', model: build.model ?? 'Tirion build', usage: build.usage, runId: run.id + ':build' });
    return receipts;
  }

  function metered(receipt) {
    return Number.isFinite(receipt.usage?.inputTokens) && Number.isFinite(receipt.usage?.outputTokens);
  }

  function monitoringLimit(key, configured) {
    try {
      const stored = localStorage.getItem(key);
      return stored === null ? configured : Number(stored) || null;
    } catch { return configured; }
  }

  function renderLedger() {
    const { data, run } = current;
    const receipts = new Map();
    for (const item of data.runs ?? []) {
      for (const receipt of receiptsFor(item)) {
        const key = receipt.traceId ?? receipt.runId ?? item.id + ':' + receipt.label;
        receipts.set(key, receipt);
      }
    }
    const list = [...receipts.values()];
    const withTokens = list.filter(metered);
    const withCost = list.filter(receipt => Number.isFinite(receipt.usage?.costUsd));
    const input = withTokens.reduce((total, receipt) => total + receipt.usage.inputTokens, 0);
    const output = withTokens.reduce((total, receipt) => total + receipt.usage.outputTokens, 0);
    const cost = withCost.reduce((total, receipt) => total + receipt.usage.costUsd, 0);
    const tokenLimit = monitoringLimit('nw-token-budget', data.budget?.tokenLimit);
    const costLimit = monitoringLimit('nw-cost-budget', data.budget?.costLimitUsd);
    if (document.activeElement !== byId('token-budget')) byId('token-budget').value = tokenLimit ?? '';
    if (document.activeElement !== byId('cost-budget')) byId('cost-budget').value = costLimit ?? '';
    byId('ledger-input').textContent = withTokens.length ? fmt(input) : '—';
    byId('ledger-output').textContent = withTokens.length ? fmt(output) : '—';
    byId('ledger-cost').textContent = withCost.length ? money(cost) : 'Unpriced';
    byId('ledger-coverage').textContent = withTokens.length + ' of ' + list.length +
      ' receipts have token counts · ' + withCost.length + ' have priced cost';
    byId('budget-status').replaceChildren(
      node('p', tokenLimit ? (withTokens.length ? 'Tokens remaining against recorded use: ' + fmt(Math.max(0, tokenLimit - input - output)) : 'Token limit set; usage not measured') : 'Token monitoring limit not set'),
      node('p', costLimit ? (withCost.length ? 'Cost remaining against priced receipts: ' + money(Math.max(0, costLimit - cost)) : 'Cost limit set; provider pricing unavailable') : 'Cost monitoring limit not set')
    );
    const selected = receiptsFor(run);
    byId('ledger-receipts').replaceChildren(...selected.map(receipt => {
      const row = node('div', '', 'receipt-row');
      row.append(node('strong', receipt.label + ' · ' + (receipt.model ?? 'Unknown model')),
        node('small', receipt.traceId ?? 'Build receipt'),
        node('span', metered(receipt) ? fmt(receipt.usage.inputTokens + receipt.usage.outputTokens) + ' tokens' : 'Tokens unavailable'),
        node('span', money(receipt.usage?.costUsd)));
      return row;
    }));
    if (!selected.length) byId('ledger-receipts').append(empty('No model receipts for the selected patrol.'));
  }

  const lifecycleStep = (title, status, detail, state) => {
    const item = node('li', '', 'gate-step');
    item.dataset.state = state;
    const text = node('div', '', 'gate-step-detail');
    text.append(node('strong', title), node('small', detail));
    item.append(text, node('span', status, 'gate-step-state'));
    return item;
  };

  function renderGates() {
    const { run } = current;
    const build = run?.stages?.build, verification = run?.verification, draft = run?.draft;
    const candidate = build?.status === 'candidate';
    const verified = verification?.tests === 'passed';
    const openDraft = draft?.isDraft === true && draft?.state === 'OPEN';
    const gate = draft?.sonarQualityGate ?? (candidate ? verification?.sonarQualityGate : null);
    byId('gate-summary').textContent = run ? 'Patrol ' + run.id : 'Awaiting a patrol record';
    byId('gate-lifecycle').replaceChildren(
      lifecycleStep('Candidate forged', candidate ? 'Prepared' : build?.status ?? 'Waiting', build?.files?.join(', ') || build?.reason || 'No candidate recorded', candidate ? 'completed' : 'waiting'),
      lifecycleStep('Sentinel tests', verification?.tests ?? 'Waiting', verification?.testEvidence?.total != null ?
        fmt(verification.testEvidence.passed) + ' / ' + fmt(verification.testEvidence.total) + ' tests passed' : 'No test counts recorded',
        verified ? 'completed' : verification?.tests === 'failed' ? 'failed' : 'waiting'),
      lifecycleStep('Draft pull request', openDraft ? 'Open draft' : draft?.status ?? 'Waiting', draft?.reason ?? (draft?.number ? 'GitHub #' + draft.number : run?.publishDrafts ? 'No qualifying draft recorded' : 'Draft publishing disabled for this patrol'), openDraft ? 'completed' : 'waiting'),
      lifecycleStep('Candidate quality gate', gate ?? 'Unknown', candidate ? 'Candidate-specific SonarQube analysis' : 'No candidate quality gate', gate === 'OK' ? 'completed' : gate === 'ERROR' ? 'failed' : 'waiting'),
      lifecycleStep('Lord Commander review', draft?.eligibleForPR ? 'Ready for review' : 'Pending', 'Human review required before promotion', 'waiting')
    );
    const links = byId('gate-link');
    links.replaceChildren();
    if (draft?.url?.startsWith('https://github.com/orpheusdark/NightWatch/pull/')) {
      const link = node('a', 'Review draft on GitHub ↗');
      link.href = draft.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      links.append(link);
    }
  }

  function alertRecords(data) {
    const records = [];
    for (const run of data.runs ?? []) {
      const events = run.events ?? [];
      const resume = events.some(event => event.type === 'run_resumed');
      const scout = events.find(event => event.type === 'stage_completed' && event.stage === 'scout');
      for (const issue of run.issues ?? []) {
        if (!critical(issue) || !scout) continue;
        records.push({ runId: run.id, kind: 'critical', at: scout.at, key: run.id + ':critical:' + (issue.key ?? issue.rule + ':' + sourceFile(issue)), title: 'Critical threat detected', detail: (issue.rule ?? 'Finding') + ' · ' + sourceFile(issue) });
      }
      for (const event of events) {
        if (!['run_failed', 'run_completed'].includes(event.type)) continue;
        const kind = event.type === 'run_failed' ? 'failed' : resume ? 'recovered' : 'completed';
        records.push({ runId: run.id, kind, at: event.at, key: [run.id, event.type, event.at].join('|'),
          title: kind === 'failed' ? 'Watch interrupted' : kind === 'recovered' ? 'Watch recovered and completed' : 'Patrol completed',
          detail: run.id });
      }
    }
    return records.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }

  function renderBell() {
    const records = alertRecords(current.data);
    for (const record of records) {
      if (observedAlerts.has(record.key)) continue;
      observedAlerts.add(record.key);
      if (initializedAlerts) document.dispatchEvent(new CustomEvent('nightwatch:watch-bell', { detail: record }));
    }
    initializedAlerts = true;
    if (!changed('bell', records)) return;
    byId('bell-count').textContent = records.length + ' recorded';
    byId('bell-list').replaceChildren(...records.slice(0, 12).map(record => {
      const row = node('button', '', 'bell-row');
      row.type = 'button'; row.dataset.kind = record.kind;
      row.append(node('span', record.title, 'bell-title'), node('small', record.detail), node('small', when(record.at)));
      row.addEventListener('click', () => document.dispatchEvent(new CustomEvent('nightwatch:inspect-run', { detail: { runId: record.runId, kind: record.kind } })));
      return row;
    }));
    if (!records.length) byId('bell-list').append(empty('No recorded alerts yet.'));
  }

  function renderDawnAndScroll() {
    const { data } = current;
    const shift = data.shifts?.find(item => item.status === 'running') ?? data.shifts?.[0];
    const fraction = shift && shift.durationMs > 0 ? Math.max(0, Math.min(1, (shift.integrity?.creditedActiveMs ?? shift.activeMs) / shift.durationMs)) : 0;
    document.body.style.setProperty('--dawn-glow', String(Math.max(0, (fraction - .65) / .35) * .35));
    byId('dawn-status').textContent = shift ? (shift.status === 'completed' && shift.integrity?.status !== 'interrupted' ? 'Dawn · Watch concluded' :
      fraction >= .75 ? 'First light · ' + Math.round(fraction * 100) + '% elapsed' : 'Night vigil · ' + Math.round(fraction * 100) + '% elapsed') : '';
    byId('scroll-summary').textContent = shift ? (shift.integrity?.status === 'interrupted' ? 'Continuity gap · ' + Math.round(fraction * 100) + '% credited' : 'Watch ' + shift.status + ' · ' + Math.round(fraction * 100) + '% elapsed') : 'No shift recorded';
    const runs = data.runs ?? [];
    const recoveries = runs.filter(item => item.status === 'completed' && (item.events ?? []).some(event => event.type === 'run_resumed')).length;
    facts(byId('scroll-facts'), [
      ['Recorded patrols', String(runs.length)],
      ['Completed recoveries', String(recoveries)],
      ['Shift cycles', shift ? shift.completedCycles + ' of ' + shift.cycles + ' completed' : 'None recorded'],
      ['Model traces', String(runs.reduce((total, item) => total + (item.traces?.length ?? 0), 0))]
    ]);
  }

  function render(detail) {
    current = detail;
    const { data, run } = current;
    if (previousRunId !== run?.id) {
      previousRunId = run?.id;
      selectedFile = null;
      archivedThreat = false;
      archivedForge = false;
      signatures.delete('threat');
      signatures.delete('forge');
    }
    if (changed('threat', [run?.id, run?.openIssues, run?.issues, run?.githubIssues, data.historicalRepair?.issue])) renderThreats();
    if (changed('forge', [run?.id, run?.stages?.build, run?.verification, data.historicalRepair])) renderForge();
    if (changed('ledger', [run?.id, data.runs?.map(item => [item.id, item.traces, item.stages?.build?.usage]), data.budget])) renderLedger();
    if (changed('gates', [run?.id, run?.stages?.build, run?.verification, run?.draft])) renderGates();
    renderBell();
    renderDawnAndScroll();
  }

  byId('forge-current').addEventListener('click', () => { archivedForge = false; renderForge(); });
  byId('forge-archive').addEventListener('click', () => { archivedForge = true; renderForge(); });
  for (const [id, key] of [['token-budget', 'nw-token-budget'], ['cost-budget', 'nw-cost-budget']]) {
    byId(id).addEventListener('change', event => {
      const value = Number(event.target.value);
      if (event.target.value && (!Number.isFinite(value) || value <= 0)) return;
      try { localStorage.setItem(key, value > 0 ? String(value) : ''); } catch { /* Monitoring targets are optional. */ }
      renderLedger();
    });
  }
  document.addEventListener('nightwatch:threat-focus', event => {
    if (!event.detail.issue) return;
    archivedThreat = false;
    selectedFile = sourceFile(event.detail.issue);
    renderThreats();
  });
  document.addEventListener('nightwatch:evidence', event => render(event.detail));
})();