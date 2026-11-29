# Audio foundation audit

Remote main and the published Mechanical Precision tag both resolved to `667ed9b9f6d8d5bf35a8593c8867c68154c33041`. The worktree began with one untracked owner replay. The release and branch were checked with GitHub release metadata and git ls-remote. A clean archive of that commit was used for the baseline browser run and standalone rebuild. Node v22.18.0 executed 52 regression cases, 1,000 seeded three-ball games and 3,850,616 replay ticks. The headless 15-second live baseline ran at 59.94 FPS, with 16.8 ms p95. The earlier 120-second hardware result belongs to the v0.2.0 qualification. [Raw baseline](evidence/audio001/baseline) · [Accepted release](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.2.0)

## Donor inspection

| VANILLAJS module at v3.5.0 | Interface, limits and decision |
| --- | --- |
| chip-audio | createChipAudio accepts sample-indexed playout, Int8 source waves, 4 lanes, up to 128 events and 384,000 frames. Its signed stereo output and random-access renderRange are the canonical music kernel. |
| soundtrack | createSoundtrack chains 1–8 tick-aligned phrases and depends on audio2d. Its position and bounded phrase concepts transfer. Its mono renderer uses a different score representation. |
| audio2d | createSound2D synthesizes integer mono at 48 kHz, with bounded procedural oscillators and strict event admission. The cabinet needs Paula period playback and stereo. |
| vehicle-audio | createVehicleVoice owns a stateful engine/exhaust/noise stream with renders capped at 8,192 frames. The rolling-ball signal uses contact material and path speed. |
| copper | createCopperProgram and CopperDisplay process a 16-entry indexed palette with ordered scanline writes. No imports. The Sound Foundry candidate uses the unchanged module for a dedicated cabinet meter. |
| blit | BitplaneSurface supports up to four planes, 512 × 384 pixels and Boolean raster operations. The cached table artwork and separate 120 × 25 lamp strip need no bitplane copy operations. |
| demo-timeline | sampleTimeline, frameSample and sampleCues describe a specific 60-second, 50 FPS production. Pinball uses 120 Hz input and an open-ended transport. |
| time | FixedClock bounds catch-up and clears timing debt on pause. The cabinet retains the pinned clock and its existing timing configuration. |
| creator-interop | Project and sealed-package APIs depend on scene-graph, sensing, tactics and CAD geometry. Foundry documents use a narrow audio schema with separate byte, shape and duration limits. |

Inspected source, tests and limits at the exact engine commit. The nine targeted suites passed 59 tests. An additional timeline boundary case passed. Two initial partial archives omitted test dependencies under demos, api and experiments. The receipts retain their errors. Repeating against the complete tree resolved them. [Pinned modules](https://github.com/QSOLKCB/VANILLAJS/tree/9d95d74b355ec17add32db0b55f0f71130f9c004/modules) · [Exact dependency and licence records](../vendor/ENGINE_PIN.json)

Games2's pinned RelayAudio uses a Set of eight sources, a gesture-created context and onended cleanup. E8 v0.2.0 already adapted ownership with 24 one-shots, one rolling source and one pre-rendered music loop. Its update method scheduled the same event ledger twice if called twice, and the game-over branch could repeat its fanfare. It lacked a terminal disposed guard. These are presentation defects. The mechanical solver and tick ledger require no changes. [Pinned Games2 synthesizer](https://github.com/QSOLKCB/Games2/blob/d14e1510f932ac481d14dce8ed1e7f0d5be3b41c/pinball/src/synth.js)

Circuit-Overdrive's RaceMusic separates its sample cursor from read-only race intensity. Its course-keyed phrase cache informed the cache scope here. OPT distinguishes completed-result reuse from coalescing and asks that conformance and whole-workload measurements accompany changes. This project measures the fixed signal, live resources and complete cabinet independently. All music and material voices were authored for this collection. [RaceMusic at inspected revision](https://github.com/QSOLKCB/Circuit-Overdrive/blob/71c24c5cae1276d2d3a2fb6cfefd52605fd3301f/src/music.js) · [OPT usage protocol at inspected revision](https://github.com/QSOLKCB/OPT/blob/8dc06e99e48711497380fb11237f5fe12b6c556d/README4AI.md)
