[NightWatch](https://github.com/orpheusdark/NightWatch#readme) / Deployment

# Run a public showcase without paying for a GPU server

[Explore Castle Black](https://orpheusdark.github.io/NightWatch/#castle) or [choose a recorded patrol](https://orpheusdark.github.io/NightWatch/#director). The published site serves a static archive from the root of the dedicated `gh-pages` branch. Use Controls → Replay to play the selected patrol. Three completed records include timestamps and outcomes. The public site does not launch jobs or connect to the operator's machine.

| Component | Where it runs | Resource driver |
| --- | --- | --- |
| Three.js environment | Viewer’s browser | GPU, resolution, textures, shadows and scene complexity |
| Dashboard | Local Node process | Static assets and periodic reads of saved files |
| Patrol | Trusted awake host | CLI processes, Git clones, npm installs, tests and disk persistence |
| Model turns | Configured provider | Account limits and metered inference |
| Public field guide | GitHub Pages | Static images, Markdown and bandwidth |

## Optional alternative for forks · Publish only the documentation

Changing the original project to this configuration would replace the interactive archive. Keep its source set to `gh-pages` at the branch root. Main branch commits and new local patrols do not automatically update the public snapshot. Review and sanitize every future release.

1. Review the files in `docs/` for public release. The [guide home](index.md) uses relative links for the Pages project path.
2. With repository administration access, go to **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, select **main** and **/docs**, then save. See [GitHub’s publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. Wait for the Pages build and use the URL shown in Settings. The default project address would be `https://orpheusdark.github.io/NightWatch/`. Verify it signed out. Source links should open GitHub. Localhost links require a local installation.
4. Keep `runs/`, raw evidence, OAuth files, logs, private recordings and candidate workspaces off the site. Review changes to the published folder before merging.

[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) serves static files on the Free plan for public repositories. It cannot start Node workers. The [published size limit is 1 GB and soft bandwidth limit is 100 GB/month](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The dashboard depends on server routes and local package assets. Copying `web/` into Pages will not provide a working live application.

## Option B · Run the complete system locally

Follow the [local tour](DEMO.md). Keep `npm start` on loopback. Run the authorized patrol in another terminal with the same persistent run root. The browser can close during an overnight shift. Use Performance graphics on older hardware. Preview the deterministic demo or read-only inspection to avoid inference charges.

## Why a free web worker is a poor fit

[Render Free](https://render.com/docs/free) spins down after 15 minutes without inbound traffic and loses local changes across spin-downs, restarts and redeployments. A 30-minute patrol interval cannot guarantee an awake host or preserve file checkpoints. A model subscription also cannot supply server storage.

A future hosted worker needs persistent private storage, compatible CLI binaries, process supervision, secret management and isolation for executing tests. Require authenticated access and a separately sanitized read-only view before sharing live data. Do not expose port 4173 through a public tunnel. The dashboard can launch work and download evidence. No hosted worker or public replay service is provisioned by these steps.
