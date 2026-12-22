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

Run `npm start` and open [Castle Black](http://127.0.0.1:4173/#castle) in a WebGL 2 browser. After the oath, reveal the right edge panel. Pick a stronghold and a viewpoint. Entering a stronghold costs no model tokens and starts no patrol.

| Control | Action |
| --- | --- |
| Survey | Drag to orbit, shift-drag to pan, scroll to zoom. Use the landmark menu for interiors. |
| V with the canvas focused | Cycle through survey, first person and third person |
| WASD, Shift, drag | Walk, run and turn in either ground view |
| E or the action button | Use the nearest door, map, anvil, agent, ladder or lift |
| Esc | Return to survey |
| Inspect an agent | Open a role from the roster or click the ranger in the scene |

From the courtyard, walk north past the east side of the Great Hall and through the gap west of the eastern storehouse. The ladder and lift share a landing on the Wall. Walk to the Ravenry desk or select **Morning briefing** for a completed dispatch from the selected repository. The Training Grounds support read-only inspection.

Omega records a heartbeat every ten seconds during tool execution. The dashboard polls every four seconds and drops live activity after thirty seconds without a heartbeat. Characters rest between tasks. Director’s Cut reenacts saved checkpoints. A guard gesture represents a critical finding during scouting or verification. It does not modify code. The inspector shows metered input and output only when the selected receipt contains both. The sound control enables directional beacons, ravens and forge strikes.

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

### Spectator and the Long Night

Open the right rail in Castle Black and choose **Spectator** for an automatic camera or **Follow ranger** for a companion view. Both follow the selected stronghold and wait when no fresh Omega tool heartbeat is present. **Replay selected patrol** plays real checkpoints. Use the bottom controls to inspect an agent, pause, resume or exit. The Director’s Cut slider in the rail seeks through saved events.

- A scheduled watch uses credited active time divided by its configured duration. Heartbeat gaps stay excluded. A standalone patrol has no known deadline, so its live sky uses a six-hour visual scale and reaches dawn on completion. Replay uses the recorded patrol timestamps.
- Footprints depict the reconstructed movement of the scout and sentinel on their platforms. The backend records station events, not physical coordinates. Skipped repairs never trigger smith activity.
- A confirmed critical SonarQube finding lowers the gate, brightens the fires and opens a shortcut to the recorded findings. A replay waits for the relevant inspection checkpoint.
- The courtyard table and **Living war map** show the latest recorded readings for each repository. GitHub and SonarQube counts stay separate. Use **Hall of Records** in the rail or at the Ravenry shelves to explore repairs, failures, recovery events and reports.
- Adaptive graphics adjusts resolution, shadow refresh and depth effects with frame time. Cinematic and Balanced include depth-based ambient occlusion and ray-marched ground mist. Performance uses distance fog and lower-resolution rendering. None of these controls starts a patrol.

### Character and environment credits

The three rigged characters [Black Knight, Knight Commander and Plate Armour Knight by vinish.dev](https://vinish.dev/free-3d-models/knights) are distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). NightWatch adjusts materials, hides selected equipment and retargets the rigs at runtime. These assets retain their original licenses. The winter sky and reflections use [Snow Field 2 from Poly Haven](https://polyhaven.com/a/snow_field_2) under CC0.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. NightWatch uses Bruce Hahne’s [CMU BVH conversion](https://github.com/una-dinosauria/cmu-mocap), clips 07_01, 09_01, 13_33, 02_07, 62_07 and 79_31. The captures cover walking, running, ladder climbing, swordplay, hammering and chalkboard writing. We adapted the last two to the anvil and desk. To rebuild the compact direction tracks, put the six BVH files in `motion-source/` at the project root and run `node scripts/bake-motion.mjs`. Normal playback only needs the bundled files. Original procedural rigs remain available during loading and on asset failure.
