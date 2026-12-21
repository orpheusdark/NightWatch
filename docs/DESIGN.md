# NightWatch design

NightWatch presents repository operations as a winter-fortress command map. Original cinematic environment renders depict the fortress, war room, black-and-silver heraldic banner and frozen memory tree. Three.js renders live 3D agent markers, their dependency routes, ravens, signal fires and camera transitions above the fortress render. The image is a visual map, while the WebGL layer is driven by the selected real run. The five stations inspect stored evidence:

- Watchtower — repository scout and SonarQube findings.
- War Table — Omega planner output and trace receipt.
- Forge — Tirion repair status, candidate files and draft PR when available.
- The Wall — real test and SonarQube quality-gate evidence.
- Memory Tree — durable checkpoints and model-backed morning handover.

The command center reads the local API, exposes watch timing and cycle status, and lets the operator launch a read-only inspection or live patrol. Real recorded events and handovers can be downloaded. The operator controls are loopback-only and require a same-origin request. The visual system uses self-hosted Instrument Serif and Manrope, a responsive dark/light palette, keyboard-operable stations, and reduced-motion support.

Run `npm start` and open http://127.0.0.1:4173. The application does not need external image or font requests while rendering.


## Evidence-driven motion

- Signal fires illuminate on the selected patrol when its recorded SonarQube findings meet the critical threshold. The signal identifies confirmed security-type findings separately. Unknown or incomplete evidence is shown explicitly.
- Ravens fly along routes derived from consecutive recorded checkpoint events. The dashboard observes new events in the selected patrol and supports explicitly labelled historical replay.
- The war table filters and ranks actual issue records, retaining the candidate selected by the scout.
- The frozen memory tree displays timestamps from stored JSONL records, including failures and resume events. Selecting a checkpoint navigates to the corresponding operational station.
- Following the latest patrol is enabled initially. Operators can select older patrols and resume following through the command controls.
- Full-page snow and periodic gusts are decorative winter atmosphere. Opt-in synthesized wind, raven calls and signal-fire crackle provide audible feedback without remote audio assets. The page honors reduced motion and suspends sound when hidden.


## The commander's evidence panels

Beyond the Wall groups the actual selected SonarQube findings by source file. The Forge presents bounded diffs from isolated candidate workspaces, and the archived reconstruction is explicitly historical. The Castle Gates shows the recorded candidate, local tests, draft status, candidate quality gate and human review requirement. The Maester's Ledger aggregates available numeric Omega ATIF and Tirion receipt metrics. Unknown pricing and older receipts remain unmeasured. Operators may configure local monitoring targets in the ledger, or supply NIGHTWATCH_TOKEN_BUDGET and NIGHTWATCH_COST_BUDGET_USD as optional targets. These are monitoring limits, not provider quotas or spending controls.

The Watch Bell observes new real failure, completion, recovery and critical-finding events and sounds only after the operator enables audio. The dawn lighting follows the persisted shift's elapsed active duration. The Raven's Scroll exports the local evidence snapshot in Markdown and JSON, retaining recorded events, failures, recoveries, usage receipts and test outcomes. The existing autonomous shift and archive are preserved.
