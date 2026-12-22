[NightWatch](https://github.com/orpheusdark/NightWatch#readme) / Operator tour

# From the first oath to the morning report

## Preview in VS Code

1. Open the cloned NightWatch directory containing `package.json`. Use **Terminal → New Terminal**. Check `node --version` (22.18+) and `git --version`.
2. On a fresh clone run `npm ci --ignore-scripts`. Run `npm test` and `npm run demo`. Open `runs/demo.md` beside the terminal.
3. Run `npm start` and leave that terminal open. Open [the dashboard](http://127.0.0.1:4173/) in a browser. For an embedded preview use VS Code's **Simple Browser: Show** if available. Prefer an external WebGL 2 browser if the embedded view lacks acceleration. A static file preview cannot serve the API.
4. Let the oath finish or skip it. Scroll through the story, enter [Castle Black](http://127.0.0.1:4173/#castle) and reveal the right edge rail. Reloading repeats the opening.
5. Next time, start with `npm start` in the same folder. Reinstall if the lockfile changed. Ctrl+C stops the dashboard. Separate jobs have their own lifetimes.

## Read-only checkpoint walkthrough

Use a second terminal in the same folder. Pick a fresh ID for a new demonstration.

```sh
node src/cli.js run --id inspection-01 --omega --stop-after scout
node src/cli.js run --id inspection-01 --omega
```

Between commands inspect `runs/inspection-01.json` and `runs/omega/inspection-01/checkpoint.json`. After resume, compare the completed stages and `runs/inspection-01.jsonl`. The second step queries quality data. An unavailable service yields unknown evidence. Inspection does not run the test suite or commission a patch.

## Find a service

Use the **Services** handle on the left to inspect findings, plans, tests, costs or reports. On the right, open **Controls** and choose a task.

| Section | What you can do |
| --- | --- |
| Patrol | Check the selected stronghold, choose a record and open inspection or live controls |
| Explore | Walk the castle, follow an agent, choose a camera or adjust graphics |
| Replay | Play the selected record, seek through events and open the archives |

Replay advances after rendered frames. Each event gets between 1.8 and 8 seconds of presentation time based on its distance to the next timestamp. Slow rendering can extend playback. The displayed timestamps always come from the original record.

## Controls

| Input | Action |
| --- | --- |
| Survey | Drag to orbit, Shift-drag to pan, wheel to zoom. Choose landmarks for interiors. |
| V with canvas focus | Cycle survey, first person and third person |
| WASD, Shift, drag | Walk, run and turn on foot |
| E or contextual action | Use the nearest door, agent, map, anvil, ladder or lift |
| Esc | Return to survey |
| Agent or roster entry | Inspect current task and available model receipts |

Walk north past the east side of the Great Hall, through the gap west of the eastern storehouse. The lift and ladder share a landing. Visit the Ravenry desk for a completed briefing. Use the map to switch repositories. Training Grounds requires the [sibling checkout](INTEGRATIONS.md).

## Three-minute demonstration

- **0:00–0:40** Identify the repository, run ID and mode. Show a real inspection and its timestamp. Say when you are using a fixture.
- **0:40–1:25** Resume the saved scout checkpoint. Compare the two events and show the Wall. Separate the gate from any local test result.
- **1:25–2:15** Choose a recorded patrol in Director’s Cut. Seek to verification, pause and inspect the evidence. If the Forge skipped a repair, show the reason.
- **2:15–3:00** Open Hall of Records, then the handover. Show any clock gaps and unresolved decisions. Only show a draft if it exists.

Keep credentials, private diffs and terminal history out of the recording. Use [operations](OPERATIONS.md) for recovery drills.
