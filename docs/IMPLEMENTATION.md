# NightWatch implementation plan

## MVP

One narrow task: inspect a repository's SonarQube findings, select a small safe fix, delegate to Tirion, verify with tests and a passing quality gate, and open a **draft PR only**. Omega coordinates the long-lived agents and checkpoints their activity.

## Crew

| Agent | Input | Output | Safety |
| --- | --- | --- | --- |
| Scout | repo metadata and Sonar findings | ranked candidate | read-only |
| Planner | candidate + repo context | bounded plan | human-readable |
| Builder | plan + isolated worktree | Tirion code change | no destructive commands |
| Verifier | diff, tests, Sonar quality gate | pass/fail evidence | fail closed |
| Reporter | verified run records | morning report | no invented success |

## Milestones

1. **Foundation (committed):** Node scaffold; explicit dry-run; JSONL events; atomic state checkpoints; restart tests.
2. **Real integrations:** authenticated SonarQube Cloud reads; Tirion --prompt invocation in sandbox; bounded commands/timeouts; structured errors.
3. **Omega orchestration:** implement agents with `@future-agi/omega-core`, `@future-agi/omega-sdk`, and `@future-agi/omega-memory`. Use Omega cookbook 39 (crash-safe workflow), 41 (nightly scheduled agent), and 52 (coding-agent worker) as the reference. Check exact SDK API against installed version.
4. **PR guardrails:** isolated worktree, test allowlist, no-merge policy, report links and commits.
5. **Hackathon validation:** configure SonarQube main quality gate; run six genuine hours; record stop/restart and provenance; capture Tirion development video and three-minute demo.

## Reliability rules

- Persist each completed stage atomically and log UTC timestamps.
- Resume skips completed stages; failure at an external side-effect boundary may need reconciliation.
- Multiple writers for the same run ID are not supported yet; add exclusive locking before daemon deployment.
- Never count a simulated action as a real fix, quality gate, or runtime.
- Never automatically merge or push unverified changes.
- Require explicit live-mode opt-in after credentials, sandbox and tests are ready.

## Local architecture

```text
Repository -> Scout -> Planner -> Tirion Builder -> Test + Sonar Verifier -> Draft PR -> Morning Report
                   \_____________________________________________/
                        Omega durable orchestration (next milestone)
```

## Development constraints

Prefer small coherent commits with meaningful diffs. Never manufacture commits merely to inflate contribution history. Solo participant: one developer, automated agents as runtime collaborators.
