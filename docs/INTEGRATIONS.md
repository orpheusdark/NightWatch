# Integration setup and truthfulness

## Tirion

Install from https://github.com/tirioncode/tirion and configure its model provider. The hackathon recommends using Tirion to **author the project code**, not just mentioning it in README. Its non-interactive `tirion --prompt` interface is suitable for a bounded repair worker after safe execution is implemented. Record actual Tirion usage for the demo.

## Omega

Install Node >=22.18.0; `npm i -g @future-agi/omega`; `omega setup`. Runtime libraries are **`@future-agi/omega-core`**, **`@future-agi/omega-sdk`**, and **`@future-agi/omega-memory`**, not the older `@omega` namespace. API and package versions must be checked at integration time. A read-only inspection now executes through Omega 1.9.0 and saves checkpoints under runs/omega. Automated model-driven remediation remains to be integrated.

## SonarQube Cloud

Import https://github.com/orpheusdark/NightWatch into SonarQube Cloud. Configure analysis for the main branch and its quality gate. Do not report a pass without the actual platform result. The live verifier should gate PR promotion on a known passing quality gate and on successful tests.

## GitHub

Use a fine-grained credential with only necessary repository access. Create draft PRs; never auto-merge. Use a dedicated worktree or clone for any coding agent. Keep credentials in environment or a local ignored `.env` (and load them explicitly), not in commits.

## Evidence

`runs/*.jsonl` contains timestamped actions but **is ignored by git** to avoid accidental leaking of repository details. Export sanitized, authentic evidence intentionally at submission. An uninterrupted six-hour run and a crash-resume recording remain required.
