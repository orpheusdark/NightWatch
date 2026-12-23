[NightWatch](../README.md) / Hackathon field test

# Prove the Watch can work unattended

This guide prepares evidence for the [official Night Shift requirements](https://www.wemakedevs.org/hackathons/nightshift). The organizer lists a six-hour autonomous run, a passing main-branch SonarQube gate, Tirion authoring, Omega execution, restart recovery and a demo of at most three minutes. It also requests product feedback. Check the submission page before submitting.

The published Castle Black archive is a presentation aid. The actual test runs on your Windows machine. Completing this checklist produces evidence. This document itself does not certify a successful run.

## 1. Prepare VS Code

Open `C:\Users\niran\Documents\Github\NightWatch`. Open a PowerShell terminal and run each command. Stop on an error.

```powershell
node --version
git status --short
git rev-parse HEAD
npm ci --ignore-scripts
npm test
npm run demo
npm start
```

Keep the dashboard terminal open. Visit `http://127.0.0.1:4173/#castle`. Use a second terminal in the same folder for tests below. Node must be 22.18 or newer. Review [integrations](INTEGRATIONS.md) for Tirion and Omega sign-in. The demo does not use model tokens. Live tests below do.

Save the commit SHA and test output with your private evidence. Never treat the deterministic demo as proof of autonomous model execution.

## 2. Prepare real input

Ask your friend to test [Training Grounds](https://github.com/orpheusdark/Test_repo_nightwatch) and report an actual reproducible problem. Each issue should state the expected behavior, observed behavior, reproduction steps and relevant file or screenshot. Authorship from another account alone does not demonstrate real work.

Select Training Grounds in the dashboard and choose Patrol → Select run or start patrol → Inspect only. Verify the issue number and title in the saved inspection. This proves ingestion. The current test-repository integration is read-only and does not automatically fix GitHub issues.

Automated repairs currently accept only SonarQube rule `javascript:S9383` in a tracked JavaScript file under `src`, `web` or `test`. A friend’s GitHub issue is not automatically a supported SonarQube finding. If none exists, the correct result is a skipped repair. Show that honestly. Do not introduce a defect into the production branch just to obtain a repair screenshot. A disclosed controlled fixture would need separate implementation and validation before claiming repair coverage.

## 3. Rehearse checkpoint continuation without model costs

In the second terminal, create a unique ID and run the commands in order.

```powershell
$inspectionId = 'inspection-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
node src/cli.js run --id $inspectionId --omega --stop-after scout
Get-Content "runs/$inspectionId.json"
node src/cli.js run --id $inspectionId --omega
Get-Content "runs/$inspectionId.jsonl"
```

Pass when Scout is saved before the pause, resume completes the inspection and Scout has one completed-stage event. This is a planned pause rehearsal. Use the actual forced stop below for crash evidence.

## 4. Record Tirion and live Omega work

Capture Tirion authoring a real project change, the relevant diff and resulting commit. A settings screen alone does not show project authorship. Retain existing authentic authoring footage if available.

After configuring both providers, run one real patrol.

```powershell
$patrolId = 'proof-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
node src/cli.js run --id $patrolId --live
Get-Content "runs/$patrolId.md"
```

Preserve the run state, event log, Omega checkpoint and model receipts together. Inspect the actual statuses of scout, plan, build, verify and report. Match timestamps to the dashboard. Save test results separately from the main gate. Unknown token use stays unknown.

If a supported repair exists, inspect its isolated candidate, tested diff and finding. To allow a draft for that deliberate test, use a new ID and append `--publish-draft`. Only use this when publication is intended. Verify the actual draft URL and its head revision. A passing main gate does not certify the candidate. There is no automatic merge.

## 5. Demonstrate the forced stop

Run this separately from the six-hour watch. It starts a live job and consumes model quota.

```powershell
npm run crash-test
```

Record the terminal continuously through the forced stop and restart. The command generates `runs/crash-proof-<timestamp>-evidence.json`. Pass requires a completed resumed run, a saved Omega run ID and exactly one completed Scout execution. Inspect the matching JSONL log for the resume event. If the command fails, preserve the failed attempt and resolve the cause before repeating.

## 6. Run the six-hour test

The prior trial had a long heartbeat gap and is insufficient evidence of six uninterrupted hours. Start a fresh test only when input is ready, providers work and the laptop can stay awake and online. Keep it plugged in and disable automatic sleep for the test in Windows settings. Restore your preferred sleep settings afterward.

In the second terminal run the following with a new ID. Leave it alone until completion. Do not launch additional patrols during this test.

```powershell
$watchId = 'qualification-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
npm run watch -- --id $watchId --hours 6 --interval-minutes 30
```

This schedules real live patrols and may incur repeated inference costs even if no issues are found. The browser can close. The machine and worker must remain running. Run the crash demonstration separately so the uninterrupted trial remains easy to assess.

After completion inspect the following.

```powershell
Get-Content "runs/shifts/$watchId/state.json"
Get-Content "runs/shifts/$watchId/night-shift.jsonl"
Get-Content "runs/shifts/$watchId/morning-report.md"
Invoke-RestMethod http://127.0.0.1:4173/api/runs | Select-Object generatedAt,shifts
```

Pass requires at least six hours of credited runtime, no unobserved continuity gap, completed schedule and timestamped actual work throughout. Count successful, failed and skipped cycles separately. A timer alone does not show useful work. If the host sleeps, retain that record and repeat when ready. Do not edit timestamps or relabel replay time as live execution.

## 7. Assemble the submission

Keep a private evidence folder outside Git. Include the tested SHA, version output, test log, full shift records, child patrol records, crash evidence and Tirion authoring footage. Review copies before sharing. Remove credentials, local user paths, prompts or code that should remain private. Document redactions without changing outcomes or timestamps.

Complete [the evidence register](HACKATHON-EVIDENCE.md) with artifact paths and public links. Publish only reviewed copies. The current Pages archive has three selected patrols and does not automatically receive new records.

Record a video no longer than three minutes.

| Time | Show |
| --- | --- |
| 0:00–0:25 | The developer chore, repository and Tirion authoring evidence |
| 0:25–1:05 | Omega stages with actual findings, repair or explicit skip, and tests |
| 1:05–1:40 | Forced process stop, saved checkpoint and successful resume |
| 1:40–2:15 | Six-hour log, credited time, cycle outcomes and continuity result |
| 2:15–2:45 | Morning report, current main gate and any real draft requiring review |
| 2:45–3:00 | Castle replay labelled as recorded and repository link |

Submit the public repo, SonarQube project, reviewed six-hour evidence, video and Tirion/Omega feedback through the official submission form. Describe failures and limitations directly. Keep the original private evidence for follow-up questions.

