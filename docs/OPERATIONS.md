[NightWatch](https://github.com/orpheusdark/NightWatch#readme) / Operations

# Run, recover and verify

## Before a watch

1. Confirm the intended checkout, branch, remote and analysis revision. Use a clean, trusted working tree. Review the [provider setup](INTEGRATIONS.md) and test a read-only inspection first.
2. Keep the host powered, awake and connected. Allow disk space for logs, isolated clones and installed dependencies. Check account quotas and restrict credentials. A quiet repository still incurs planning and reporting turns.
3. Choose a new ID and a private persistent run root. Avoid overlapping manual and scheduled jobs. The manual server guard cannot see every external CLI process.
4. For a deliberate live shift, use `npm run watch -- --id overnight-01 --hours 6 --interval-minutes 30`. Leave its terminal running. The dashboard can be closed. No draft publication is requested by this example.

## Read the evidence

Compare `runs/shifts/overnight-01/state.json`, `night-shift.jsonl` and `morning-report.md` with each child run. Count successes and failures separately. Check credited active time and missing heartbeats. The integrity window is 15 minutes. Long gaps are excluded. A resumed shift can accumulate more time without proving uninterrupted operation. Retain the original record.

In PowerShell use `Invoke-RestMethod http://127.0.0.1:4173/api/runs | Select-Object generatedAt,shifts`. Download [Markdown](http://127.0.0.1:4173/api/evidence) or [JSON](http://127.0.0.1:4173/api/evidence.json) privately. Inspect for paths, payloads, account identifiers, code and model text before sharing anything.

## Recovery procedure

- Stop duplicate launches. Check the owner of `watch.lock` with `Get-Process -Id <pid>`. Do not remove a live lock. The scheduler can reclaim a dead owner.
- Preserve a private copy of the run directory after workers stop. Look at the last completed stage, failed stage and events. Compare any candidate diff, commit, remote branch and PR before allowing retries.
- Repeat the original command with the same ID, mode, target, run root and schedule. Omit a deliberate `--stop-after`. Use a new ID when changing the job. If existing candidate edits need reconciliation, inspect them before starting again.
- Regenerate a missing per-run handover with `npm run report -- --id demo`, substituting the saved ID. This rewrites the report from state.
- For a controlled restart rehearsal use the [read-only walkthrough](DEMO.md). **`npm run crash-test` actually starts a live job**, interrupts a child process and resumes it. It may consume model quota. Run it only in a prepared environment.

## Fault guide

| Symptom | Check first |
| --- | --- |
| Port already in use | Reuse the existing dashboard or set `$env:PORT = '4180'` before startup. |
| Empty dashboard | Match run roots and repository selection. Check `/api/runs` in the same browser. A new clone has no private history. |
| Agent on standby | Check run status and pulse age. Select replay for completed work. |
| Black or slow canvas | Use an accelerated WebGL 2 browser, try Performance quality and read the Markdown report if needed. |
| Unknown gate or counts | Check connectivity, project key, analysis revision and token permissions. Unknown is not zero. |
| No patch | Inspect the rule, tracked path, previous attempts, tool receipt and scope decision. Do not manufacture a finding. |
| Failed tests or unknown candidate gate | Keep the patch under review. Check the isolated checkout and PR analysis before any merge. |
| Repeated provider errors | Verify CLI paths, account availability and sign-in in the same user session. Stop expensive retries. |

## Contributing

Use `npm ci --ignore-scripts`, `npm test`, `npm run demo` and `git diff --check`. [CI](https://github.com/orpheusdark/NightWatch/blob/main/.github/workflows/ci.yml) installs dependencies, runs the Node suite and smoke-tests the demo on Ubuntu. Add regression coverage in `test/` for changed behavior. For UI changes check desktop, narrow viewport, reduced motion, standby, replay and navigation without launching live work. Include reproduction steps and redact screenshots. Keep local state, credentials, model receipts and generated workspaces outside commits.
