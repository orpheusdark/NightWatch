# My design direction

I chose a winter fortress as the visual metaphor for NightWatch: a vigilant crew guarding a repository through the night. I use original geometric artwork, a cold steel palette and restrained snowfall rather than franchise assets. I want technical status to remain legible even when the theme is cinematic.

I started with a lightweight, responsive local command center that reads actual checkpoint files. I intentionally label dry runs and show unknown verification rather than inventing metrics. I chose CSS geometry for the initial dimensional fortress illustration to keep the preview inexpensive on modest hardware. A full interactive WebGL scene, authentication, and remote deployment are future work, not implemented claims.

To preview: run `npm run demo`, then `node src/server.js` and open http://127.0.0.1:4173. The server binds to loopback because it has no authentication. I do not expose it publicly.
