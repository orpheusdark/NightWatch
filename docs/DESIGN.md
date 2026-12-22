# NightWatch design

NightWatch presents repository operations as a winter-fortress command map. Original cinematic environment renders depict the fortress, war room, black-and-silver heraldic banner and frozen memory tree. Castle Black is an original Three.js environment with volumetric stone buildings, textured ice, timber walkways, snow terrain, courtyard furniture and a branching memory tree. Operators can rotate, pan, zoom, use keyboard movement and fly to specific landmarks. The selected run drives station markers, cloaked agent avatars, checkpoint delivery, raven flights and critical signal fires. The five stations inspect stored evidence:

- Watchtower — repository scout and SonarQube findings.
- War Table — Omega planner output and trace receipt.
- Forge — Tirion repair status, candidate files and draft PR when available.
- The Wall — real test and SonarQube quality-gate evidence.
- Memory Tree — durable checkpoints and model-backed morning handover.

The command center reads the local API, exposes watch timing and cycle status, and lets the operator launch a read-only inspection or live patrol. Real recorded events and handovers can be downloaded. The operator controls are loopback-only and require a same-origin request. The visual system uses self-hosted Instrument Serif and Manrope, a responsive dark/light palette, keyboard-operable stations, and reduced-motion support.

Run `npm start` and open http://127.0.0.1:4173. The application does not need external image or font requests while rendering.


## Evidence-driven motion

- Signal fires illuminate on the selected patrol when its recorded SonarQube findings meet the critical threshold. The signal identifies confirmed security-type findings separately. Unknown or incomplete evidence is shown explicitly.
- Ravens fly along routes derived from consecutive recorded checkpoint events. The dashboard observes new events in the selected patrol and supports explicitly labelled historical replay.
- The war table filters and ranks actual issue records, retaining the candidate selected by the scout.
- The frozen memory tree displays timestamps from stored JSONL records, including failures and resume events. Selecting a checkpoint navigates to the corresponding operational station.
- Following the latest patrol is enabled initially. Operators can select older patrols and resume following through the command controls.
- Full-page snow and periodic gusts are decorative winter atmosphere. Opt-in synthesized wind, raven calls and signal-fire crackle provide audible feedback without remote audio assets. The page honors reduced motion and suspends sound when hidden.


## The commander's evidence panels

Beyond the Wall groups the actual selected SonarQube findings by source file. The Forge presents bounded diffs from isolated candidate workspaces, and the archived reconstruction is explicitly historical. The Castle Gates shows the recorded candidate, local tests, draft status, candidate quality gate and human review requirement. The Maester's Ledger aggregates available numeric Omega ATIF and Tirion receipt metrics. Unknown pricing and older receipts remain unmeasured. Operators may configure local monitoring targets in the ledger, or supply NIGHTWATCH_TOKEN_BUDGET and NIGHTWATCH_COST_BUDGET_USD as optional targets. These are monitoring limits, not provider quotas or spending controls.

The Watch Bell observes new real failure, completion, recovery and critical-finding events and sounds only after the operator enables audio. The dawn lighting follows the persisted shift's elapsed active duration. The Raven's Scroll exports the local evidence snapshot in Markdown and JSON, retaining recorded events, failures, recoveries, usage receipts and test outcomes. The existing autonomous shift and archive are preserved.


## Cinematic realm and image credits

The opening, story chapters, full-screen Castle Black, Compass and individual station views preserve the same live data source. Three.js provides the actual navigable fortress and Wall, active-stage rangers, signal flames, raven flights and camera travel. The high-altitude entrance descends into this same 3D environment through layered clouds. Recorded checkpoint animations and dispatches are explicitly labelled as playback. Director's Cut uses only actual recorded event timestamps and checkpoint order. The replay is explicitly labelled and does not start another agent operation. The timeline selects a real record, and emergency signals link to the affected run. Training Grounds displays actual GitHub intake for the separate repository.

The website uses the following independently licensed photography of an authentic Game of Thrones filming location:

- Ryan Mcdonald, [Forest sunset](https://commons.wikimedia.org/wiki/File:Forest_sunset_(2456595398).jpg), Tollymore Forest Park, the location used for the show's opening Night's Watch scene according to [Discover Northern Ireland](https://discovernorthernireland.com/things-to-do/tv-and-film/game-of-thrones/). [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Resized and encoded as WebP; display colour treatment via CSS.

The Tollymore Forest photograph retains its stated Creative Commons license. The other fortress, banner, forge, memory tree and war-room images are original generated artwork used for the interface. The project is a fan-themed engineering demonstration and has no stated HBO affiliation.


### Photographic surface maps

The original castle uses CC0 texture maps from Poly Haven: [Castle Wall Variation](https://polyhaven.com/a/castle_wall_varriation), [Weathered Planks](https://polyhaven.com/a/weathered_planks) and [Snow 02](https://polyhaven.com/a/snow_02). All diffuse, normal and roughness maps are self-hosted at 1K. The timber hoist, icy quarry and courtyard draw inspiration from the [Magheramorne filming location](https://visitbelfast.com/blog/post/game-of-thrones-filming-locations-belfast-northern-ireland/) and the [production designer’s account](https://time.com/4796673/game-of-thrones-sets/). Room geometry and props are original. The Great Hall, Forge and Ravenry can be inspected through camera presets in a translucent edge rail; live and recorded stage activity drives their agent avatars.
### Character and environment credits

The three rigged characters [Black Knight, Knight Commander and Plate Armour Knight by vinish.dev](https://vinish.dev/free-3d-models/knights) are distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). NightWatch adjusts materials, hides selected equipment and retargets the rigs at runtime. These assets retain their original licenses. The winter sky and reflections use [Snow Field 2 from Poly Haven](https://polyhaven.com/a/snow_field_2) under CC0.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. NightWatch uses Bruce Hahne’s [CMU BVH conversion](https://github.com/una-dinosauria/cmu-mocap), clips 07_01, 09_01, 13_33, 02_07, 62_07 and 79_31. The captures cover walking, running, ladder climbing, swordplay, hammering and chalkboard writing. We adapted the last two to the anvil and desk. To rebuild the compact direction tracks, put the six BVH files in `motion-source/` at the project root and run `node scripts/bake-motion.mjs`. Normal playback only needs the bundled files. Original procedural rigs remain available during loading and on asset failure.
### Spectator and the Long Night

Open the right rail in Castle Black and choose **Spectator** for an automatic camera or **Follow ranger** for a companion view. Both follow the selected stronghold and wait when no fresh Omega tool heartbeat is present. **Replay selected patrol** plays real checkpoints. Use the bottom controls to inspect an agent, pause, resume or exit. The Director’s Cut slider in the rail seeks through saved events.

- A scheduled watch uses credited active time divided by its configured duration. Heartbeat gaps stay excluded. A standalone patrol has no known deadline, so its live sky uses a six-hour visual scale and reaches dawn on completion. Replay uses the recorded patrol timestamps.
- Footprints depict the reconstructed movement of the scout and sentinel on their platforms. The backend records station events, not physical coordinates. Skipped repairs never trigger smith activity.
- A confirmed critical SonarQube finding lowers the gate, brightens the fires and opens a shortcut to the recorded findings. A replay waits for the relevant inspection checkpoint.
- The courtyard table and **Living war map** show the latest recorded readings for each repository. GitHub and SonarQube counts stay separate. Use **Hall of Records** in the rail or at the Ravenry shelves to explore repairs, failures, recovery events and reports.
- Adaptive graphics adjusts resolution, shadow refresh and depth effects with frame time. Cinematic and Balanced include depth-based ambient occlusion and ray-marched ground mist. Performance uses distance fog and lower-resolution rendering. None of these controls starts a patrol.
