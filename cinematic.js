(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const routeForStage = { scout: 'watchtower', plan: 'war-table', build: 'forge', verify: 'wall', report: 'memory-tree' };
  const stageForRoute = Object.fromEntries(Object.entries(routeForStage).map(([stage, route]) => [route, stage]));
  const aliases = { main: 'story', operations: 'castle', fortress: 'castle', 'maester-ledger': 'ledger',
    handover: 'raven', 'raven-scroll': 'raven', 'beyond-wall': 'watchtower', 'castle-gates': 'wall', 'watch-bell': 'alerts' };
  const routes = {
    watchtower: { title: 'The Watchtower', role: 'RANGER · SCOUT', description: 'Inspect repository threats and actual issue reports.', panels: ['crew', 'beyond-wall'] },
    'war-table': { title: 'The War Table', role: 'STEWARD · OMEGA', description: 'Review the real plan, findings and remediation priorities.', panels: ['crew', 'war-table'] },
    forge: { title: 'The Forge', role: 'SMITH · TIRION', description: 'Compare isolated candidate changes and their verification evidence.', panels: ['crew', 'forge'] },
    wall: { title: 'The Wall', role: 'SENTINEL · SONARQUBE', description: 'Examine tests, quality gates and draft review status.', panels: ['crew', 'castle-gates'] },
    'memory-tree': { title: 'The Frozen Memory Tree', role: 'MAESTER · CHECKPOINTS', description: 'Inspect durable checkpoints, interruptions and recovered patrols.', panels: ['crew', 'memory-tree'] },
    ledger: { title: "The Maester's Ledger", role: 'PROVISIONS · MODEL RECEIPTS', description: 'Track recorded model usage and local monitoring limits.', panels: ['maester-ledger'] },
    chronicles: { title: 'Patrol Timeline', role: 'CHRONICLES · REAL EVENT HISTORY', description: 'Travel through timestamped records and open the corresponding station.', panels: ['timeline-panel', 'chronicles'] },
    director: { title: "Director's Cut", role: 'RECORDED CINEMATIC REPLAY', description: 'Replay a real recorded patrol. Playback is compressed and does not start new agents.', panels: ['timeline-panel'] },
    raven: { title: "The Raven's Scroll", role: 'DISPATCHES · EVIDENCE EXPORT', description: 'Read the recorded handover and export the Watch evidence.', panels: ['raven-scroll', 'handover'] },
    alerts: { title: 'The Watch Bell', role: 'SENTINEL · RECORDED ALERTS', description: 'Select an actual critical finding, interrupted watch or completed patrol.', panels: ['watch-bell'] },
    training: { title: 'Training Grounds', role: 'RANGER SUPPLY LEDGER · GITHUB', description: 'Inspect the separate maintenance repository and independently reported issues.', panels: ['training-panel'] }
  };

  let data = { runs: [] }, selectedRun = null, currentRoute = null, timelineRunId = null, timelineIndex = 0;
  let replay = null, routeTimer = null, overlayTimer = null, finishTimer = null, timelineSignature = '', emergencyRun = null;
  const make = (tag, text, className) => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const when = value => Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString() : 'Time unavailable';
  const stageTitle = stage => stations[stage]?.title ?? 'The Watch';
  const eventLabels = { run_started: 'Watch began', stage_completed: 'Checkpoint saved', run_failed: 'Watch interrupted',
    run_resumed: 'Watch resumed', run_completed: 'Watch completed', run_paused: 'Watch paused',
    run_recovered: 'Watch recovered', recovery_attempted: 'Recovery attempted' };

  function resolveRoute(value) {
    const route = aliases[value] ?? value;
    return route === 'story' || route === 'castle' || routes[route] ? route : 'story';
  }

  function hashRoute() { return resolveRoute(location.hash.slice(1) || 'story'); }

  function movePanels(route) {
    const pool = $('workspace-pool'), content = $('service-content');
    for (const item of [...content.children]) pool.append(item);
    for (const id of routes[route]?.panels ?? []) {
      const panel = $(id);
      if (panel) content.append(panel);
    }
  }

  function closeCompass() {
    $('compass-menu').hidden = currentRoute !== 'castle';
    $('compass-toggle').setAttribute('aria-expanded', 'false');
  }

  function showRoute(route, scroll = true) {
    currentRoute = route;
    if (route !== 'castle') {
      document.querySelector('.navigation').classList.remove('rail-open','rail-dismissed');
      $('castle-tools').classList.remove('rail-open','rail-dismissed');
      $('castle-nav-toggle').setAttribute('aria-expanded', 'false');
      $('castle-tools-toggle').setAttribute('aria-expanded', 'false');
    }
    $('story-view').hidden = route !== 'story';
    $('castle-view').hidden = route !== 'castle';
    $('service-view').hidden = !routes[route];
    closeCompass();
    movePanels(route);
    document.body.dataset.route = route;
    if (routes[route]) {
      const info = routes[route];
      $('service-title').textContent = info.title;
      $('service-role').textContent = info.role;
      $('service-subtitle').textContent = info.description;
      const stage = stageForRoute[route];
      if (stage && !replay) selectStage(stage, false);
    }
    for (const link of document.querySelectorAll('[data-route]')) {
      if (link.dataset.route === route) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (scroll) { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)); }
    if (routes[route]) {
      $('service-title').setAttribute('tabindex', '-1');
      $('service-title').focus({ preventScroll: true });
    }
  }

  function cancelTransition() {
    clearTimeout(routeTimer); clearTimeout(overlayTimer); clearTimeout(finishTimer);
    $('portal-transition').hidden = true;
    $('castle-arrival').hidden = true;
    document.body.classList.remove('arriving-castle');
    document.body.classList.remove('entering-station');
    document.dispatchEvent(new Event('nightwatch:portal-end'));
  }

  function navigate(value, options = {}) {
    const route = resolveRoute(value);
    if (replay && route !== 'castle') stopReplay();
    cancelTransition();
    if (location.hash !== '#' + route && options.history !== false) history.pushState(null, '', '#' + route);
    if (route === 'castle' && currentRoute !== 'castle' && !reduced() && !options.skipArrival) {
      arriveAtCastle();
      return;
    }
    const stage = stageForRoute[route];
    const travel = options.portal && stage && !reduced() && !$('castle-view').hidden;
    if (!travel) { showRoute(route); return; }
    document.body.classList.add('entering-station');
    $('portal-label').textContent = routes[route].title;
    document.dispatchEvent(new CustomEvent('nightwatch:portal', { detail: { stage } }));
    routeTimer = setTimeout(() => { $('portal-transition').hidden = false; }, 260);
    overlayTimer = setTimeout(() => {
      showRoute(route);
      finishTimer = setTimeout(cancelTransition, 280);
    }, 900);
  }

  function followHash() {
    if (location.hash === '#chapter-north') {
      if (currentRoute !== 'story') showRoute('story', false);
      $('chapter-north').scrollIntoView({ behavior: reduced() ? 'instant' : 'smooth' });
      return;
    }
    const route = hashRoute();
    if (replay && route !== 'castle') stopReplay();
    cancelTransition();
    showRoute(route);
  }

  function displayPreview(pin) {
    const stage = pin.dataset.stage;
    const record = replay?.record ?? selectedRun;
    const current = replay ? replayStates() : statesFor(record);
    const events = replay ? replay.events.slice(0, replay.index + 1) : record?.events ?? [];
    const saved = events.findLast(event => event.type === 'stage_completed' && event.stage === stage);
    const evidence = saved || current[stage] === 'active' ? record?.stages?.[stage] : null;
    const preview = $('station-preview');
    const label = make('strong', stageTitle(stage));
    const status = make('span', statusLabel(current[stage] ?? 'waiting'), 'preview-state');
    const detail = evidence?.candidate?.message ?? evidence?.reason ?? evidence?.text ??
      (stage === 'scout' && Number.isFinite(record?.openIssues) ? record.openIssues + ' open findings recorded' :
        stage === 'verify' && record?.verification ? 'Tests: ' + record.verification.tests : 'Awaiting recorded evidence');
    preview.replaceChildren(label, status, make('p', String(detail).slice(0, 190)), make('small', saved ? when(saved.at) : 'No saved checkpoint at this point'));
    preview.hidden = false;
  }

  function bindNavigation() {
    document.addEventListener('click', event => {
      const link = event.target.closest('a[data-route]');
      if (link) { event.preventDefault(); navigate(link.dataset.route, { portal: Boolean(stageForRoute[link.dataset.route]) }); return; }
      const anchor = event.target.closest('a[href^="#"]');
      if (!anchor || anchor.getAttribute('aria-disabled') === 'true') return;
      const value = anchor.getAttribute('href').slice(1);
      if (aliases[value] || routes[value] || ['story', 'castle'].includes(value)) {
        event.preventDefault();
        navigate(value, { portal: Boolean(stageForRoute[resolveRoute(value)]) });
      }
    });
    for (const pin of document.querySelectorAll('.map-pin, .stage-rail [data-stage]')) {
      pin.addEventListener('click', () => navigate(routeForStage[pin.dataset.stage], { portal: true }));
      pin.addEventListener('mouseenter', () => displayPreview(pin));
      pin.addEventListener('focus', () => displayPreview(pin));
      pin.addEventListener('mouseleave', () => { $('station-preview').hidden = true; });
      pin.addEventListener('blur', () => { $('station-preview').hidden = true; });
    }
    addEventListener('popstate', followHash);
    addEventListener('hashchange', followHash);
    $('compass-toggle').addEventListener('click', () => {
      const open = $('compass-menu').hidden;
      $('compass-menu').hidden = !open;
      $('compass-toggle').setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', event => {
      if (!event.target.closest('.compass-wrap')) closeCompass();
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || document.body.classList.contains('opening-active')) return;
      if (currentRoute !== 'castle' && !$('compass-menu').hidden) { closeCompass(); $('compass-toggle').focus(); }
      else if (replay) stopReplay();
      else if (currentRoute !== 'castle') navigate('castle');
    });
    document.addEventListener('nightwatch:navigate', event => navigate(event.detail.route, { portal: Boolean(event.detail.portal) }));
  }

  function arriveAtCastle() {
    const arrival = $('castle-arrival');
    arrival.hidden = false;
    document.body.classList.add('arriving-castle');
    showRoute('castle');
    document.dispatchEvent(new Event('nightwatch:castle-arrival'));
    finishTimer = setTimeout(cancelTransition, 3500);
  }

  function bindRelics() {
    for (const [id, route] of [['relic-compass', 'castle'], ['relic-sword', 'forge']]) {
      const relic = $(id);
      let drag = null, moved = false;
      const position = (x, y) => {
        relic.style.left = Math.max(4, Math.min(innerWidth - relic.offsetWidth - 4, x)) + 'px';
        relic.style.top = Math.max(4, Math.min(innerHeight - relic.offsetHeight - 4, y)) + 'px';
        relic.style.right = 'auto'; relic.style.bottom = 'auto';
      };
      relic.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        const rect = relic.getBoundingClientRect();
        drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
        moved = false;
        relic.setPointerCapture(event.pointerId);
      });
      relic.addEventListener('pointermove', event => {
        if (!drag) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (Math.hypot(dx, dy) > 5) moved = true;
        if (moved) position(drag.left + dx, drag.top + dy);
      });
      relic.addEventListener('pointerup', () => { drag = null; });
      relic.addEventListener('pointercancel', () => { drag = null; moved = false; });
      relic.addEventListener('click', event => {
        if (moved && event.detail !== 0) { moved = false; return; }
        navigate(route, { portal: route === 'forge' });
      });
      addEventListener('resize', () => {
        if (relic.style.left) position(relic.offsetLeft, relic.offsetTop);
      });
    }
  }

  function bindCastleRails() {
    const patrol = $('patrol-tools'), explore = $('explore-tools'), playback = $('replay-tools');
    patrol.prepend($('operations'));
    patrol.append(document.querySelector('.status-strip'), $('castle-activity'),
      document.querySelector('.map-intelligence'), document.querySelector('.stage-rail'));
    explore.append($('reset-map'), document.querySelector('.camera-controls'));
    playback.prepend($('director-dock'));
    playback.append($('replay-ravens'), $('flight-readout'));
    const switches = document.querySelectorAll('.tool-switch button');
    function showTools(panel) {
      for (const button of switches) {
        const section = $(button.getAttribute('aria-controls'));
        section.hidden = section !== panel;
        button.setAttribute('aria-pressed', String(!section.hidden));
      }
      $('castle-tools-content').scrollTop = 0;
    }
    for (const button of switches) {
      button.onclick = () => showTools($(button.getAttribute('aria-controls')));
    }
    document.addEventListener('watch:frame', event => {
      if (event.detail?.events.length === 1) showTools(playback);
    });
    for (const [button, panel] of [[$('castle-nav-toggle'), document.querySelector('.navigation')], [$('castle-tools-toggle'), $('castle-tools')]]) {
      button.addEventListener('click', () => {
        const open = panel.classList.toggle('rail-open');
        panel.classList.toggle('rail-dismissed', !open);
        button.setAttribute('aria-expanded', String(open));
        if(!open)button.blur();
      });
      panel.addEventListener('pointerleave', () => {
        panel.classList.remove('rail-dismissed');
        if (!panel.classList.contains('rail-open') && panel.contains(document.activeElement)) document.activeElement.blur();
      });
      document.addEventListener('pointerdown', event => {
        if (!panel.contains(event.target) && panel.classList.contains('rail-open')) {
          panel.classList.remove('rail-open');
          button.setAttribute('aria-expanded','false');
          if(panel.contains(document.activeElement))document.activeElement.blur();
        }
      });
      panel.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        panel.classList.remove('rail-open');
        panel.classList.add('rail-dismissed');
        button.setAttribute('aria-expanded', 'false');
        button.blur();
      });
    }
    const markers = $('castle-markers');
    markers.addEventListener('click', () => {
      const visible = $('castle-view').classList.toggle('markers-visible');
      markers.setAttribute('aria-pressed', String(visible));
      markers.textContent = visible ? 'Hide station markers' : 'Show station markers';
    });
  }

  function bindOpening() {
    const seal = $('opening-seal'), oath = $('seal-oath'), loader = $('seal-loader');
    const oathText = 'We stand watch over the code.\nWe seek the faults beyond the Wall, forge repairs, and prove them worthy.\nWe keep our memories through every storm, and send word at first light.\nUntil dawn, our watch endures.';
    const output = $('oath-text'), enter = $('enter-opening'), skip = $('skip-opening');
    const header = document.querySelector('.navigation'), relics = document.querySelector('.travel-relics');
    let timer, index = 0, finished = false;
    const lock = value => {
      document.body.classList.toggle('opening-active', value);
      header.inert = value; $('main').inert = value; relics.inert = value;
    };
    const showMain = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer); lock(false);
      seal.hidden = true;
      if (currentRoute === 'castle' && !reduced()) arriveAtCastle();
    };
    const completeOath = () => {
      output.textContent = oathText;
      output.classList.add('oath-complete');
      enter.hidden = false;
      enter.focus({ preventScroll: true });
      timer = setTimeout(showMain, 3500);
    };
    const type = () => {
      if (finished) return;
      output.textContent = oathText.slice(0, ++index);
      if (index >= oathText.length) { completeOath(); return; }
      timer = setTimeout(type, oathText[index - 1] === '\n' ? 220 : 25);
    };
    const revealOath = () => {
      if (finished) return;
      loader.hidden = true; oath.hidden = false;
      if (reduced()) completeOath();
      else type();
    };
    lock(true);
    skip.addEventListener('click', showMain);
    enter.addEventListener('click', showMain);
    skip.focus({ preventScroll: true });
    timer = setTimeout(revealOath, reduced() ? 100 : 1600);
  }

  function timelineRecord() { return data.runs.find(run => run.id === timelineRunId) ?? selectedRun ?? data.runs[0]; }

  function describeEvent(event) {
    return [eventLabels[event.type] ?? event.type, event.stage ? stageTitle(event.stage) : '', when(event.at)].filter(Boolean).join(' · ');
  }

  function renderTimelineSelection(record) {
    const event = record?.events?.[timelineIndex];
    $('timeline-selected').replaceChildren();
    if (!event) {
      $('timeline-selected').append(make('p', 'No recorded events for this patrol.', 'muted'));
      $('timeline-open').disabled = true;
      return;
    }
    const detail = record.stages?.[event.stage];
    $('timeline-selected').append(make('p', eventLabels[event.type] ?? event.type, 'eyebrow'),
      make('h3', event.stage ? stageTitle(event.stage) : eventLabels[event.type] ?? 'Recorded event'),
      make('p', when(event.at), 'muted'));
    if (event.type === 'stage_completed' && detail) {
      if (detail.revision) $('timeline-selected').append(make('p', 'Revision ' + detail.revision));
      if (detail.traceId) $('timeline-selected').append(make('p', 'Model trace ' + detail.traceId, 'muted'));
      if (detail.status) $('timeline-selected').append(make('p', 'Build ' + detail.status));
      if (detail.reason ?? detail.text) $('timeline-selected').append(make('p', String(detail.reason ?? detail.text).slice(0, 600)));
    }
    $('timeline-open').disabled = !event.stage;
    for (const [index, button] of [...$('timeline-list').children].entries()) button.setAttribute('aria-pressed', String(index === timelineIndex));
  }

  function renderTimeline() {
    const record = timelineRecord();
    if (!record) return;
    timelineRunId = record.id;
    const signature = JSON.stringify([data.runs.map(item => [item.id, item.status]), record.id, record.events]);
    if (timelineSignature === signature) return;
    timelineSignature = signature;
    const options = data.runs.map(item => {
      const option = make('option', item.id + ' · ' + item.status);
      option.value = item.id;
      return option;
    });
    $('timeline-run').replaceChildren(...options);
    $('timeline-run').value = record.id;
    const events = record.events ?? [];
    timelineIndex = Math.min(timelineIndex, Math.max(0, events.length - 1));
    $('timeline-list').replaceChildren(...events.map((event, index) => {
      const button = make('button', '', 'timeline-event');
      button.type = 'button';
      button.append(make('strong', event.stage ? stageTitle(event.stage) : eventLabels[event.type] ?? event.type),
        make('small', when(event.at)));
      button.addEventListener('click', () => { timelineIndex = index; renderTimelineSelection(record); });
      return button;
    }));
    $('director-play').disabled = events.length === 0;
    renderTimelineSelection(record);
  }

  function replayStates() {
    const state = Object.fromEntries(Object.keys(routeForStage).map(stage => [stage, 'waiting']));
    const events = replay.events.slice(0, replay.index + 1);
    for (const event of events) {
      if (event.type !== 'stage_completed' || !routeForStage[event.stage]) continue;
      state[event.stage] = event.stage === 'build' && replay.record.stages?.build?.status === 'skipped' ? 'skipped' : 'completed';
    }
    const event = events.at(-1);
    if (event?.type === 'run_failed' && replay.record.failedStage && replay.record.status === 'failed') state[replay.record.failedStage] = 'failed';
    return state;
  }

  function applyReplay({ animate = false } = {}) {
    if (!replay) return;
    const event = replay.events[replay.index];
    const states = replayStates();
    document.body.dataset.replay = 'true';
    $('director-dock').hidden = false;
    $('director-record').textContent = replay.record.id;
    $('director-caption').textContent = describeEvent(event);
    $('castle-activity').textContent = 'Recorded replay · ' + describeEvent(event);
    $('director-position').textContent = (replay.index + 1) + ' of ' + replay.events.length + ' recorded events';
    $('director-seek').max = String(replay.events.length - 1);
    $('director-seek').value = String(replay.index);
    $('director-prev').disabled = replay.index === 0;
    $('director-next').disabled = replay.index === replay.events.length - 1;
    $('director-playpause').textContent = replay.playing ? 'Pause' : replay.index === replay.events.length - 1 ? 'Replay again' : 'Resume';
    document.querySelectorAll('[data-stage]').forEach(button => {
      button.dataset.state = states[button.dataset.stage] ?? 'waiting';
      button.setAttribute('aria-pressed', String(button.dataset.stage === event.stage));
    });
    document.querySelectorAll('[data-stage-status]').forEach(label => { label.textContent = statusLabel(states[label.dataset.stageStatus]); });
    document.dispatchEvent(new CustomEvent('nightwatch:map-state', { detail: { states } }));
    const completed = replay.events.slice(0, replay.index).filter(item => item.type === 'stage_completed' && routeForStage[item.stage]);
    if (animate && event.stage && event.type === 'stage_completed') {
      document.dispatchEvent(new CustomEvent('nightwatch:focus', { detail: { stage: event.stage } }));
      const previous = completed.at(-1);
      if (previous && previous.stage !== event.stage) document.dispatchEvent(new CustomEvent('nightwatch:dispatches', { detail: {
        routes: [{ from: previous.stage, to: event.stage, at: event.at, runId: replay.record.id }], replay: true
      } }));
    }
    $('replay-ravens').disabled = true;
    document.dispatchEvent(new CustomEvent('watch:frame',{detail:{
      record:replay.record,events:replay.events.slice(0,replay.index+1),playing:replay.playing
    }}));
    const scoutSaved = (replay.record.mode==='omega-inspection'?states.verify:states.scout) === 'completed';
    const lit = scoutSaved && (replay.record.issues ?? []).some(isCritical);
    $('signal-status').textContent = lit ? 'Replay · Critical signal recorded' : scoutSaved ? 'Replay · Scout evidence recorded' : 'Replay · Awaiting scout checkpoint';
    document.dispatchEvent(new CustomEvent('nightwatch:signal', { detail: { lit } }));
  }

  // Advance only after visible frames. Never catch up by skipping checkpoints.
  document.addEventListener('watch:rendered', ({detail:now}) => {
    if (!replay?.playing || document.hidden) return;
    const {events,index,lastFrame} = replay;
    replay.lastFrame = now;
    if (lastFrame === null) return;
    replay.elapsed += Math.min(200, Math.max(0, now - lastFrame));
    const interval = Date.parse(events[index + 1]?.at) - Date.parse(events[index].at);
    const dwell = Math.max(1800, Math.min(8000, interval || 0));
    if (replay.elapsed < dwell) return;
    replay.elapsed = 0;
    replay.lastFrame = null;
    replay.index++;
    replay.playing = replay.index < events.length - 1;
    applyReplay({ animate: !reduced() });
  });

  function startReplay() {
    const record = timelineRecord();
    if (!record?.events?.length) return;
    stopReplay();
    selectRun(record.id);
    replay = { record, events: record.events.slice(), index: 0, playing: record.events.length > 1, lastFrame: null, elapsed: 0 };
    navigate('castle', { skipArrival: true });
    document.dispatchEvent(new Event('nightwatch:cancel-dispatches'));
    document.dispatchEvent(new CustomEvent('nightwatch:focus', { detail: { stage: null } }));
    applyReplay();
  }

  function stepReplay(index) {
    if (!replay) return;
    replay.playing = false;
    const next = Math.max(0, Math.min(replay.events.length - 1, index));
    const animate = next === replay.index + 1 && !reduced();
    if(!animate)document.dispatchEvent(new Event("nightwatch:cancel-dispatches"));
    replay.elapsed = 0;
    replay.lastFrame = null;
    replay.index = next;
    document.dispatchEvent(new Event('nightwatch:cancel-dispatches'));
    applyReplay({ animate });
  }

  function stopReplay() {
    if (!replay) return;
    replay = null;
    delete document.body.dataset.replay;
    document.dispatchEvent(new CustomEvent('watch:frame',{detail:null}));
    $('director-dock').hidden = true;
    document.dispatchEvent(new Event('nightwatch:cancel-dispatches'));
    if (selectedRun) {
      const actualStage = order.find(stage => !selectedRun.completed?.includes(stage)) ?? 'report';
      selectStage(actualStage, false);
      renderOperations(selectedRun, true);
      renderCastleActivity();
      $('replay-ravens').disabled = !dispatchRoutes(selectedRun).length;
      $('dispatch-status').textContent = 'Returned to selected patrol · ' + selectedRun.id;
      document.dispatchEvent(new CustomEvent('nightwatch:signal', { detail: { lit: (selectedRun.issues ?? []).some(isCritical) } }));
    }
  }

  function bindTimeline() {
    document.addEventListener('watch:project',e=>{
      if(!data.runs.some(r=>r.id===e.detail))return;
      timelineRunId=e.detail;startReplay();
    });
    $('timeline-run').addEventListener('change', event => {
      timelineRunId = event.target.value; timelineIndex = 0; timelineSignature = ''; renderTimeline();
    });
    $('timeline-open').addEventListener('click', () => {
      const record = timelineRecord(), event = record?.events?.[timelineIndex];
      if (!event?.stage) return;
      selectRun(record.id); navigate(routeForStage[event.stage]);
    });
    $('director-play').addEventListener('click', startReplay);
    $('director-prev').addEventListener('click', () => stepReplay((replay?.index ?? 0) - 1));
    $('director-next').addEventListener('click', () => stepReplay((replay?.index ?? 0) + 1));
    $('director-seek').addEventListener('input', event => stepReplay(Number(event.target.value)));
    $('director-stop').addEventListener('click', stopReplay);
    $('director-playpause').addEventListener('click', () => {
      if (!replay) return;
      if (replay.index === replay.events.length - 1) replay.index = 0;
      replay.lastFrame = null;
      replay.playing = !replay.playing && replay.events.length > 1;
      applyReplay();
    });
  }

  function isCritical(issue) {
    return ['BLOCKER', 'CRITICAL'].includes(String(issue.severity).toUpperCase()) ||
      (issue.impacts ?? []).some(impact => impact.softwareQuality === 'SECURITY' && ['HIGH', 'BLOCKER'].includes(impact.severity));
  }

  function renderEmergency() {
    const latest = new Map();
    for (const item of data.runs) {
      const repository = item.repository ?? 'orpheusdark/NightWatch';
      if (!latest.has(repository) && Number.isFinite(item.openIssues)) latest.set(repository, item);
    }
    emergencyRun = [...latest.values()].find(item => item.issues?.some(isCritical)) ?? null;
    const count = [...latest.values()].reduce((sum, item) => sum + (item.issues ?? []).filter(isCritical).length, 0);
    $('emergency-count').textContent = String(count);
    $('emergency-button').dataset.alert = String(count > 0);
    $('emergency-button').title = count ? count + ' recorded critical findings · inspect affected patrol' : 'No critical findings in latest recorded surveys · alert history';
  }

  function openEmergency() {
    if (!emergencyRun) { navigate('alerts'); return; }
    selectRun(emergencyRun.id);
    const issue = emergencyRun.issues.find(isCritical);
    navigate('watchtower');
    document.dispatchEvent(new CustomEvent('nightwatch:threat-focus', { detail: { issue } }));
  }

  function renderTraining() {
    const record = data.runs.find(item => item.repository === 'orpheusdark/Test_repo_nightwatch');
    $('training-latest').disabled = !record;
    $('training-summary').textContent = record ?
      'Latest inspection · ' + record.status + ' · SonarQube ' + (record.mainGate ?? 'unknown') :
      'Awaiting a recorded repository inspection';
    const list = $('training-findings');
    list.replaceChildren();
    const github = record?.githubIssues;
    if (!github) list.append(make('p', 'No recorded GitHub issue survey yet.', 'operation-empty'));
    else {
      list.append(make('p', github.status === 'observed' ? (github.total ?? github.issues.length) + ' open GitHub reports observed · ' + when(record.startedAt) : github.reason ?? 'GitHub evidence unavailable', 'muted'));
      for (const issue of github.issues ?? []) {
        const item = make('article', '', 'issue-card');
        const link = make('a', '#' + issue.number + ' · ' + issue.title, 'operation-link');
        if (issue.url?.startsWith('https://github.com/orpheusdark/Test_repo_nightwatch/issues/')) {
          link.href = issue.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        }
        item.append(link, make('small', 'Reported by ' + (issue.author ?? 'unknown')), make('p', issue.body ?? ''));
        list.append(item);
      }
    }
  }

  function renderCastleActivity() {
    const state = statesFor(selectedRun);
    const active = order.filter(stage => state[stage] === 'active');
    $('castle-activity').textContent = active.length ? active.map(stageTitle).join(' · ') + ' · Agent at work' :
      selectedRun ? 'Watch record · ' + selectedRun.status : 'Awaiting patrol evidence';
    $('relic-forge-status').textContent = 'Forge · ' + statusLabel(state.build);
  }

  function bindRuntime() {
    document.addEventListener('nightwatch:evidence', event => {
      data = event.detail.data;
      selectedRun = event.detail.run;
      if(replay&&replay.record.id!==selectedRun?.id)stopReplay();
      $('castle-record').textContent = selectedRun ? (selectedRun.repository ?? 'orpheusdark/NightWatch') + ' · ' + selectedRun.status : 'Awaiting a patrol record';
      renderTimeline();
      renderEmergency();
      renderTraining();
      renderCastleActivity();
      if (replay) applyReplay();
    });
    document.addEventListener('nightwatch:inspect-run', event => {
      const record = data.runs.find(item => item.id === event.detail.runId);
      if (!record) return;
      selectRun(record.id);
      const route = event.detail.kind === 'critical' ? 'watchtower' : record.failedStage ? routeForStage[record.failedStage] : 'memory-tree';
      navigate(route);
    });
    $('emergency-button').addEventListener('click', openEmergency);
    $('training-inspect').addEventListener('click', () => {
      $('stronghold').value = 'test';
      $('stronghold').dispatchEvent(new Event('change'));
      $('run-inspection').click();
      $('training-summary').textContent = 'Requesting the repository inspection…';
    });
    $('training-latest').addEventListener('click', () => {
      const record = data.runs.find(item => item.repository === 'orpheusdark/Test_repo_nightwatch');
      if (record) { selectRun(record.id); navigate('watchtower'); }
    });
  }

  document.body.classList.add('cinematic-ready');
  if (!reduced() && 'IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('chapter-visible');
        reveal.unobserve(entry.target);
      }
    }, { threshold: .18 });
    document.querySelectorAll('.story-chapter').forEach(chapter => reveal.observe(chapter));
  } else document.querySelectorAll('.story-chapter').forEach(chapter => chapter.classList.add('chapter-visible'));
  $('command-toggle').addEventListener('click', () => {
    const expanded = $('patrol-controls').hidden;
    $('patrol-controls').hidden = !expanded;
    $('command-toggle').setAttribute('aria-expanded', String(expanded));
  });
  bindNavigation();
  bindRelics();
  bindCastleRails();
  bindOpening();
  bindTimeline();
  bindRuntime();
  showRoute(hashRoute(), false);
})();