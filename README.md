# NightWatch 🌙

**A crash-resilient overnight code-quality maintenance crew.** Built for the [WeMakeDevs Night Shift Hackathon](https://www.wemakedevs.org/hackathons/nightshift).

NightWatch inspects a local repository, finds actionable maintenance work, delegates bounded code changes to **Tirion**, verifies the result with tests and **SonarQube Cloud**, and prepares an evidence-backed morning handover. **Omega** is the intended agent runtime for orchestrating its long-lived crew and durable execution.

> **Current state:** the deterministic demo and a read-only Omega inspection workflow with a durable checkpoint. The public SonarQube Cloud project is linked and its analysis results can be read directly. Tirion has authored the first integration, while automated remodeling and a six-hour live run remain to be completed.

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

## Read-only Omega inspection

```bash
node src/cli.js run --id inspection --omega --stop-after scout
node src/cli.js run --id inspection --omega
```

The first command saves a Scout checkpoint and pauses. The second resumes its quality triage using the recorded checkpoint. This mode reads the local inventory and optionally reads SonarQube; it performs no automated code changes. The public [NightWatch SonarQube project](https://sonarcloud.io/project/overview?id=orpheusdark_NightWatch) is the default. Override NIGHTWATCH_SONAR_URL and NIGHTWATCH_SONAR_PROJECT for another project; set NIGHTWATCH_SONAR_TOKEN privately only when authentication is required.

## Live agents and overnight watch

Use `node src/cli.js run --id live-patrol --live` to execute a real Omega-managed workflow with SonarQube scouting, a model-backed planner, bounded Tirion delegation, verification and model-backed reporting. Authenticate Tirion and `omega login openai --oauth` first. Tune the model with `NIGHTWATCH_MODEL` (default `gpt-5.6-luna`). A supported finding is repaired in a separate local clone; candidate changes need their own quality-gate evidence before promotion. Unsupported findings remain visible for review. No automated merge occurs. To opt into publication of a tested candidate, authenticate GitHub CLI and append `--publish-draft` to the live or watch command. Draft promotion is restricted to the linked NightWatch repository and a still-open SonarQube finding on the current main revision.

Start an unattended six-hour watch with `npm run watch -- --id night-shift --hours 6 --interval-minutes 30`. Resume using the same ID and settings after interruption. Actual active runtime, cycles, heartbeats, and agent traces are saved beneath `runs/shifts/night-shift`. Short scheduler checks never count as six-hour evidence. Run `npm run crash-test` to demonstrate a real forced process stop and checkpoint recovery.

Run `npm start` and open <http://127.0.0.1:4173> for the cinematic 3D fortress and Wall. Drag the scene to orbit, shift-drag to pan, use the wheel or pinch to zoom, and focus the scene for WASD movement and Q/E elevation. Camera presets and landmark shortcuts let you inspect the grounds, while the selected patrol drives the agents, ravens and alert fires. Select the Watchtower, War Table, Forge, Wall or Memory Tree to inspect the corresponding agent evidence and use the Ranger and Watch controls to launch a real local operation. The interface supports keyboard navigation, responsive typography, dark/light mode, reduced motion and downloadable checkpoints and raven dispatches.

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
