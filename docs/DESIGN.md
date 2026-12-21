# NightWatch design

NightWatch presents repository operations as a winter-fortress command map. Original cinematic environment renders depict the fortress and war room. Three.js renders live 3D agent markers, their dependency routes, signal pulses, snow and camera transitions above the fortress render. The image is a visual map, while the WebGL layer is driven by the selected real run. The five stations inspect stored evidence:

- Watchtower — repository scout and SonarQube findings.
- War Table — Omega planner output and trace receipt.
- Forge — Tirion repair status, candidate files and draft PR when available.
- The Wall — real test and SonarQube quality-gate evidence.
- Memory Tree — durable checkpoints and model-backed morning handover.

The command center reads the local API, exposes watch timing and cycle status, and lets the operator launch a read-only inspection or live patrol. Real recorded events and handovers can be downloaded. The operator controls are loopback-only and require a same-origin request. The visual system uses self-hosted Instrument Serif and Manrope, a responsive dark/light palette, keyboard-operable stations, and reduced-motion support.

Run `npm start` and open http://127.0.0.1:4173. The application does not need external image or font requests while rendering.
