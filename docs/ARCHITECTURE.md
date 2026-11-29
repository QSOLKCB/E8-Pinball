# Cabinet architecture

The static entry is index.html. Each platform adapter consumes the same tick state. All authoritative writes to score, ball count and physics pass through game/core. The table definition is versioned independently from the replay schema.

| Component | Responsibility |
| --- | --- |
| game/cabinet.js | Attract, active, paused and ended modes, dialog focus, scorecard, input sampling and frame scheduling |
| game/core/table.js | Validated, frozen Geometry Machine hardware in playfield coordinates |
| game/core/physics.js | Substep integration, contact resolution, physical sensors and contact-edge events |
| game/core/game.js | Serve, stock balls, ball save, tilt, flipper input and per-tick transitions |
| game/core/rules.js and e8.js | Score, bank, orbit, bonus settlement and the exact root list |
| game/core/replay.js | Input changes, same-runtime playback and verification |
| game/input.js | Keyboard, independent touch pointers and standard pad mapping |
| game/render.js | Canvas display of table and current state |
| game/audio.js | Gesture-activated Web Audio, consuming per-tick events |
| game/persistence.js | Checked local scores and in-memory fallback |
| vendor/ | Pinned modules, notices and source receipt |

A requestAnimationFrame callback measures elapsed time and advances the vendored FixedClock. The cabinet bounds catch-up to 100 ms or 12 ticks per frame. A stalled tab can lose wall time. Pause clears clock debt and records a charge cancellation on the first resumed tick. Each tick stores an input change if needed, applies the solver, then presents events to audio before another tick can replace them. Rendering reads the most recent state. Device state, browser clocks and audio timing never enter the state digest.

The accepted v0.1.0 schema-1 receipt contains the game version, table ID and revision, Hz, contact substeps, seed, ordered zero-based tick/mask changes, total ticks, final score and an eight-hex-digit FNV-1a digest of the JSON state. Playback validates the envelope and reconstructs the game from the beginning. The digest detects divergence and provides no authentication. Recordings support one hour of simulated time. Longer games can still finish and record scores.

The offline packager walks the static local imports and emits a native import map, base64 module data, CSS and notices into one HTML file. Import maps keep a single shared instance of each module. The hosted edition serves the source modules directly. Neither version requires a build service.

Scores merge the session ranking with the current stored ranking before each write. Simultaneous completions in separate browser processes depend on the storage backend’s update ordering.

## Arcade presentation

The renderer caches printed artwork and stationary hardware into one backing canvas. It paints the ball, bats, spring, active inserts and bumper caps on top. An independent silent demonstration uses the real solver while the machine is in attract mode. Reduced motion shows the resting table. An original numeric WOFF2 is embedded in the stylesheet for the dot-matrix score. The orbital poster and E8 marque are inline SVG.

The original four-bar tracker composition *Eightfold* contains 76 events. The pinned chip-audio module produces its stereo PCM from locally generated triangle, narrow pulse and noise waves with per-note envelopes. Web Audio loops that score, varies a filtered rolling voice with ball speed and plays bounded one-shot mechanical and musical cues. A source and its envelope disconnect when playback ends. Audio activation, rendering and muting do not alter the replay state.


## Mechanical Precision

The cabinet and laboratory share the production integration, contact and mechanical code. Only the cabinet drives the recorder, score persistence and sound. A lab panel owns a fresh experiment and a presentation clock. Each advance consumes fixed ticks of the selected experiment, with bounded histories for rendering and JSON export. See [the lab guide](PHYSICS_LAB.md).

Schema 2 describes the new mechanical configuration. The high-score dialog verifies imported files through a version-aware dispatcher, also used by the CLI. The 0.1.0 module snapshot is included in the offline module graph. [Replay compatibility](REPLAY_COMPATIBILITY.md)

The elevated machine adds a second cached Canvas layer. The curve survey in game/core/route-geometry.js supplies the mouth shoes, sampled tangents, cross-section and heights to the guide solver, laboratory and artwork. game/core/route.js owns acquisition and exit. On a guide, a ball advances in distance and lateral coordinates. At a ground exit the same ball resumes field contacts. Physics emits switch events before the cabinet updates score, lamps and mechanical sound. [Route model and awards](RAMP_MECHANICS.md)

## Copper, Paula & Steel

The schema-2 recorder labels the producer as 0.3.0. Simulation, rules, table and legacy verifier use the accepted mechanical source. A recorder step completes before the cabinet passes its read-only state and the previous high-score comparison to the audio adapter. Canonical music uses compiled four-lane phrases. The mechanical bus uses seeded source transients, position, material, relative contact strength and path speed. Both audio devices and decorative lamps may be disabled during a run. [Audio engine](AUDIO_ENGINE.md) · [Tracker design](TRACKER.md) · [Upstream audit](AUDIO_AUDIT.md)

The decorative insert is a separate 120 × 25 canvas. Four columns show authored channel activity, while a fifth latches actual mechanical and award edges. Four precompiled Copper programs change active palette entries at lines 1, 9, 17 and 21. The insert samples the transport at most eight times per second and updates its palette at pattern changes. It never touches the playfield canvas. A pause, reduced-motion preference or disabled lamp switch restores the stationary insert. The scorecard uses original amber matrix numerals, with a single subdued reveal on a new high score.

The Foundry holds its bank, pattern draft, waveform buffer and audio context separately from the cabinet. A menu visit pauses gameplay. Stop and close cancel playback, and close releases the device. Editing a draft affects subsequent auditions. Import and receipt verification have no path into the high-score store or recorder. [Foundry formats](SOUND_FOUNDRY.md)
