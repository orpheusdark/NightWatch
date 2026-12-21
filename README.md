# NightWatch 🌙

**A crash-resilient overnight code-quality maintenance crew.** Built for the [WeMakeDevs Night Shift Hackathon](https://www.wemakedevs.org/hackathons/nightshift).

NightWatch inspects a local repository, finds actionable maintenance work, delegates bounded code changes to **Tirion**, verifies the result with tests and **SonarQube Cloud**, and prepares an evidence-backed morning handover. **Omega** is the intended agent runtime for orchestrating its long-lived crew and durable execution.

> **Current state:** foundation and deterministic checkpointed workflow. The Omega runtime adapter, live SonarQube integration, and Tirion execution require setup and validation before the hackathon run. Do not mistake simulation output for a verified autonomous six-hour run.

## Core workflow

1. **Scout:** inventory the repository and identify a concrete, safe task.
2. **Planner:** form a scoped remediation plan with clear success criteria.
3. **Builder:** invoke Tirion (explicit opt-in) with an isolated task prompt.
4. **Verifier:** execute an allowlisted test command and examine the SonarQube quality gate.
5. **Reporter:** write a timestamped JSONL audit log and Markdown morning handover.

Each stage is checkpointed **after** completion in a per-run state file. Restart with the same run ID to skip completed steps. A crash *during* an external side effect still needs human review of that side effect before retrying; NightWatch deliberately does not claim exactly-once delivery.

## Quick start

Requires **Node.js >=22.18.0**, git, and optionally Tirion and Omega.

```bash
git clone https://github.com/orpheusdark/NightWatch.git
cd NightWatch
npm install
cp .env.example .env
npm test
npm run demo
```

The demo is **dry-run only** and never changes another repository. Files are written under `runs/`. Use `npm run report -- --id demo` to regenerate the report.

## Live integration setup

```bash
npm install -g @future-agi/omega
omega setup
# Install Tirion from its official instructions and authenticate its model provider.
# Import this GitHub repository into SonarQube Cloud; configure the quality gate on main.
```

See [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md), [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md), and [docs/DEMO.md](docs/DEMO.md). **Do not commit API keys, run state, or logs containing proprietary source.**

## Scripts

| Command | Purpose |
| --- | --- |
| `npm test` | Run checkpoint and safety regression tests |
| `npm run demo` | Run a deterministic dry-run workflow |
| `npm run report -- --id demo` | Regenerate an honest morning handover |

## Hackathon evidence checklist

- [ ] Use Tirion to author and revise real project code; capture a short recording.
- [ ] Run actual Omega-managed agents, record runtime version and trace.
- [ ] Configure SonarQube Cloud and verify a passing quality gate on **main**.
- [ ] Record **six real uninterrupted hours of autonomous work**, including timestamped actions.
- [ ] Demonstrate stop/restart during a job and checkpoint recovery.
- [ ] Record a <=3-minute demo of Tirion, Omega, SonarQube and recovery.
- [ ] Include SonarQube link and sponsor feedback in submission.

**Safety:** Default to dry-run; never auto-merge. A PR is for human approval, and failing/unknown tests or quality gates block promotion.
