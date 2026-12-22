<div align="center">

<img src="docs/assets/hero.jpg" width="100%" alt="NightWatch • The Night Shift • Autonomous repository maintenance">

[![NightWatch CI](https://github.com/orpheusdark/NightWatch/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/orpheusdark/NightWatch/actions/workflows/ci.yml)
[![Quality gate](https://sonarcloud.io/api/project_badges/measure?project=orpheusdark_NightWatch&metric=alert_status)](https://sonarcloud.io/project/overview?id=orpheusdark_NightWatch)
[![Node.js](https://img.shields.io/badge/Node.js-22.18%2B-286658)](package.json)
[![License](https://img.shields.io/badge/code-MIT-b99861)](LICENSE)

**[Explore Castle Black](https://orpheusdark.github.io/NightWatch/#castle)　·　[Start locally](#first-patrol)　·　[Tour the castle](docs/DEMO.md)　·　[Deployment](docs/DEPLOYMENT.md)　·　[Roadmap](docs/ROADMAP.md)**

</div>

# NightWatch

What happened to your code while you slept? NightWatch turns a repository inspection into a patrol you can follow live, replay after a crash, or read over breakfast. **Omega** coordinates the work. **Tirion** can prepare a narrowly scoped repair. A human decides whether it ships.

Built for the [Night Shift hackathon](https://www.wemakedevs.org/hackathons/nightshift). The 3D castle is a view of the records. The worker can run with the browser closed.

| The Wall · recorded patrol | War table · repository readings |
| :---: | :---: |
| ![Paused ranger replay overlooking the Wall](docs/assets/guide-final.jpg) | ![Two strongholds with separate readings](docs/assets/map-final.jpg) |

*Captured examples. Open the local dashboard for your own timestamps and results.*

<a id="first-patrol"></a>

![The First Patrol](docs/assets/warroom.jpg)

Install Git and Node.js 22.18 or newer. Open a terminal in VS Code and run the following.

```sh
git clone https://github.com/orpheusdark/NightWatch.git
cd NightWatch
npm ci --ignore-scripts
npm test
npm run demo
npm start
```

Open [Castle Black](http://127.0.0.1:4173/#castle) in a WebGL 2 browser. Use **Services** on the left for findings and reports. On the right, **Controls** groups patrols, exploration and replay. Read `runs/demo.md` even if your device cannot render the castle. Stop the dashboard with **Ctrl+C**.

> [!TIP]
> The demo is deterministic. It needs no model credentials and makes no repairs. For real read-only data, follow the [inspection walkthrough](docs/DEMO.md). Opening the dashboard alone starts no work.

![The Five Stations](docs/assets/forge.jpg)

| Station | Evidence to inspect |
| --- | --- |
| Watchtower | Checked-out revision, SonarQube findings and gate. GitHub issues are a separate source. |
| War table | Omega's assessment and the selected finding, if any. |
| Forge | Isolated clone, changed file, diff and reported model usage when available. |
| Wall | Local test results and the scope of the gate. A green main branch cannot certify a new patch. |
| Ravenry | Handover, event history and remaining decisions. |

<details>
<summary>Trace the patrol and the draft review path</summary>

```mermaid
flowchart LR
  S[Watchtower · Scout] --> P[War table · Plan]
  P -->|Supported finding| B[Forge · Tirion]
  P -->|No candidate| V[Wall · Verify]
  B --> V
  V --> R[Ravenry · Report]
  V -. Tested and opted in .-> D[Draft PR]
  D --> H[Human review]
```

</details>

<details>
<summary>Choose a shift · commands and model usage</summary>

| Mode | What runs | Model use |
| --- | --- | --- |
| `npm run demo` | Local fixtures and report | None |
| `node src/cli.js run --id scout-01 --omega` | Omega inventory and read-only triage | None |
| `node src/cli.js run --id live-01 --live` | Real planning, bounded repair if eligible, tests and report | Yes |
| `npm run watch -- --id overnight-01 --hours 6 --interval-minutes 30` | Repeated live patrols on an awake host | Repeated |

</details>

> [!IMPORTANT]
> Configure [integrations](docs/INTEGRATIONS.md) before live use. Automated repair currently targets `javascript:S9383` only. Draft publication requires explicit CLI opt-in. There is no auto-merge. Training Grounds is inspection-only in the dashboard.

**Evidence status** · A six-hour schedule is configurable. The first trial had a long heartbeat gap and does not establish six continuous hours. Check credited time, cycle outcomes and gaps before claiming completion.

![The Hall of Records](docs/assets/memory-tree.jpg)

| Guide | What you can do |
| --- | --- |
| [Operator tour](docs/DEMO.md) | Preview in VS Code, explore, replay and present a patrol |
| [Integrations](docs/INTEGRATIONS.md) | Set up providers, repository targets and publication controls |
| [Architecture and API](docs/IMPLEMENTATION.md) | Trace a request from browser to worker, files and back |
| [Operations](docs/OPERATIONS.md) | Resume jobs, troubleshoot and verify contributions |
| [Design and credits](docs/DESIGN.md) | Interpret motion, camera modes, models and asset licenses |
| [Free hosting](docs/DEPLOYMENT.md) | Separate public documentation from private execution |
| [Future work](docs/ROADMAP.md) | Review proposed milestones and acceptance criteria |

## License

[MIT](LICENSE) covers project code. See [asset credits](docs/DESIGN.md) for separate terms, modifications and acknowledgments. NightWatch is an independent fan-themed engineering project.

<div align="center">

**✦　[Return to the gates](#nightwatch)　✦**

</div>
