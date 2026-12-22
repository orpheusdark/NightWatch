[NightWatch](https://github.com/orpheusdark/NightWatch#readme) / Integrations

# Connect a patrol

The demo requires only the locked packages, Node.js and Git. The read-only workflow uses the Omega libraries installed by npm. Configure the external CLIs only for live work on a trusted checkout.

## Worker setup

1. Install [Tirion](https://github.com/tirioncode/tirion). Configure the Build role and sign in through its desktop settings or an interactive terminal. Check `tirion doctor`. A provider name alone does not create a profile. If a console reports `TERM=dumb`, use an interactive VS Code terminal or desktop setup. NightWatch invokes the configured Build role non-interactively with low effort.
2. Install the Omega CLI with `npm install -g @future-agi/omega`. Run `omega setup` and `omega login openai --oauth` for the OpenAI flow. Check `omega --version`. The SDK coordinates stages and the CLI supplies model turns. Tirion and Omega have separate settings.
3. Check `git remote -v` and `git rev-parse HEAD`. Compare the checked-out revision to the latest [SonarQube analysis](https://sonarcloud.io/project/overview?id=orpheusdark_NightWatch). The reader queries existing analysis. It does not scan an unpushed patch.
4. For optional draft publication only, install GitHub CLI, run `gh auth login` and check `gh auth status`. Use an account authorized to push a branch and open a pull request on the linked repository.

## Configuration reference

Set variables in the shell that launches the job. The entry points do not automatically load `.env`. In PowerShell, for example, `$env:PORT = '4180'` changes the dashboard port for that shell. Restart the server after changing its environment.

| Variable | Meaning or default |
| --- | --- |
| `PORT` | 4173 on 127.0.0.1 |
| `NIGHTWATCH_RUNS_DIR` | `./runs` relative to the launching directory. Use the same path across terminals. |
| `NIGHTWATCH_TARGET_REPO` | Local working directory, default `.` |
| `NIGHTWATCH_GITHUB_REPO` | Recognized test value `orpheusdark/Test_repo_nightwatch`. Other values resolve to the primary identity. |
| `NIGHTWATCH_SONAR_URL` | `https://sonarcloud.io`. Verify the destination before supplying a token. |
| `NIGHTWATCH_SONAR_PROJECT` | `orpheusdark_NightWatch` |
| `NIGHTWATCH_SONAR_TOKEN` | Optional bearer credential for restricted reads. Keep private. |
| `NIGHTWATCH_MODEL` | Omega model, default `gpt-5.6-luna`. Check availability with your account. |
| `NIGHTWATCH_OMEGA_BIN`, `NIGHTWATCH_TIRION_BIN`, `NIGHTWATCH_GH_BIN` | Executable overrides for nonstandard installations. See [workers](https://github.com/orpheusdark/NightWatch/blob/main/src/live-workers.js) and [publisher](https://github.com/orpheusdark/NightWatch/blob/main/src/github.js). |
| `NIGHTWATCH_TOKEN_BUDGET`, `NIGHTWATCH_COST_BUDGET_USD` | Positive dashboard thresholds. Enforce spending limits at the provider. |

Use the command flags documented here. Legacy example variables for live permission or a custom test command do not control execution.

## Training Grounds

From the NightWatch root, clone the [test repository](https://github.com/orpheusdark/Test_repo_nightwatch) with `git clone https://github.com/orpheusdark/Test_repo_nightwatch.git ../Test_repo_nightwatch` if missing. Select Training Grounds and request **inspection**. The dashboard sets the sibling path, test identity and Sonar key `orpheusdark_Test_repo_nightwatch`. GitHub returns the first page of up to 100 entries including PRs. NightWatch filters PRs out. Do not interpret this as an unlimited issue inventory.

## Publication boundary

Live work can send evidence to the configured provider and execute project tests. Treat repository code and issue text as untrusted until reviewed. An isolated Git clone is no OS sandbox.

- The scout selects an eligible `javascript:S9383` issue. Tirion may edit one tracked JavaScript file under `src/`, `web/` or `test/`. An existing edit or scope violation requires review.
- The verifier installs locked dependencies with scripts disabled when applicable, runs Node tests and hashes the diff. Missing usage is unknown.
- Only append `--publish-draft` to an authorized live or watch command. The publisher checks repository identity, current main, finding, access, changed files and verified diff. It reconciles existing branches and drafts. The dashboard does not pass this flag.
- Review the actual draft diff, checks and candidate analysis independently. Nothing merges automatically.
