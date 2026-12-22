[NightWatch](https://github.com/orpheusdark/NightWatch#readme) / Engineering reference

# Architecture and local API

```mermaid
flowchart TD
  UI[Browser · Three.js] -->|Local HTTP| HTTP[server.js]
  HTTP -->|Manual patrol| CLI[cli.js]
  CLI -->|Demo| DRY[workflow.js + agents.js]
  CLI -->|Inspection or live| O[omega-workflow.js]
  W[watch.js scheduler] --> O
  O --> Q[SonarQube / GitHub reads]
  O --> L[live-workers.js]
  L --> C[Candidate clone and tests]
  O -. Explicit opt-in .-> G[github.js draft publisher]
  O --> F[(Local run directory)]
  DRY --> F
  W --> F
  F -->|Snapshot and downloads| HTTP
```

## Execution paths

[CLI](https://github.com/orpheusdark/NightWatch/blob/main/src/cli.js) selects the workflow. [Dry run](https://github.com/orpheusdark/NightWatch/blob/main/src/workflow.js) uses deterministic handlers. [Omega](https://github.com/orpheusdark/NightWatch/blob/main/src/omega-workflow.js) builds a sequence of tool steps backed by a file workflow store. The inspection path inventories then triages. Its `triage` node maps to `verify` in dashboard state. Live runs checkpoint scout, plan, build, verify and report. The model advises, while code selects eligible issues and checks the output.

[Scheduler](https://github.com/orpheusdark/NightWatch/blob/main/src/watch.js) owns a shift lock, records a pending cycle and remembers attempted issue keys. [Integrity checks](https://github.com/orpheusdark/NightWatch/blob/main/src/shift-evidence.js) reconcile elapsed time with logged observations. Each patrol has a separate ID. Budget display and scheduler duration do not guarantee a monetary cap.

[Browser](https://github.com/orpheusdark/NightWatch/blob/main/web/app.js) reads snapshots about every four seconds. An active tool refreshes its activity pulse about every ten seconds. The server omits live activity for non-running records and pulses aged 30 seconds or more. Replay reconstructs station motion from evidence. Browser rendering does not drive worker progress.

## Local contract

[Server implementation](https://github.com/orpheusdark/NightWatch/blob/main/src/server.js) binds to loopback and serves a fixed list of files. Use HTTP locally. There is no public account or tenant system.

| Method and route | Result |
| --- | --- |
| GET `/api/runs` | JSON with `generatedAt`, `updatedAt`, `budget`, newest 200 `runs`, `shifts` and `historicalRepair` |
| GET `/api/evidence.json` | Downloadable snapshot |
| GET `/api/evidence` | [Markdown evidence summary](https://github.com/orpheusdark/NightWatch/blob/main/src/evidence-report.js) |
| GET `/api/run/{id}/report` | Stored Markdown handover |
| GET `/api/run/{id}/events` | Stored JSON Lines event log |
| POST `/api/patrols` | Starts one local child, returns 202 with ID, mode and target. Poll the snapshot for the outcome. |

For manual launches the browser sends JSON such as `{"mode":"inspection","target":"test"}`. Accepted modes are `inspection` and `live`. Target defaults to `nightwatch`. Test accepts inspection only. Local origin must match localhost or 127.0.0.1 and the active port. Invalid selection returns 400, invalid origin or content type 403, busy manual worker 409 and bodies above 2,048 bytes 413. A missing download returns 404. Use 1–80 letters, digits, underscores or hyphens for IDs.

## Storage contract

| Relative path under the run root | Purpose |
| --- | --- |
| `<id>.json` | State, completed stages, results and optional activity or failed stage |
| `<id>.jsonl` | Chronological events, one JSON object per line |
| `<id>.md` | Human-facing report when generated |
| `omega/<id>/checkpoint.json` and `workflow-runs.json` | Omega continuation and workflow records |
| `omega/<id>/candidate/` | Optional isolated checkout detached at the inspected revision |
| `shifts/<id>/state.json` and `night-shift.jsonl` | Scheduling state, cycles, heartbeats and gaps |
| `shifts/<id>/watch.lock` and `morning-report.md` | Ownership during execution and shift summary when written |

Keep state, checkpoints, candidate and logs together. [RunStore](https://github.com/orpheusdark/NightWatch/blob/main/src/store.js) handles the per-run files. A completed stage can be skipped after restart. External actions may complete before a checkpoint is saved. Reconcile them before retrying. See the [runbook](OPERATIONS.md).
