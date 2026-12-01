# E8-ARCADE-POLISH-001 · Vector Rush

Candidate baseline: 8fa62d5939d76815a1ab3b343579a9eb9e82e782.

The cabinet's original geometry is 360 × 494 and remains unchanged. Desktop viewport sizing replaces the 820px ceiling while preserving aspect ratio and mobile touch controls. The optional browser full-screen action is presentation-only.

## Mechanical response

The reference rise speed/acceleration are 0.18/0.16 travel fractions per tick and the return speed/acceleration are 0.085/0.075. Arcade uses 0.32/0.40 and 0.22/0.32 respectively, with the same fixed tick, substeps, stops, friction, restitution and speed limit. The operator may select Precision before starting a new game. The new physical profile has its own replay identity and score list. Input capture precedes audio activation; ordinary inputs no longer invoke audio activation when the device is already running.

The independent actuator recurrence predicts four rise ticks (33.3ms) and five return ticks (41.7ms), versus six rise ticks (50ms) and thirteen return ticks (108.3ms) in Precision. These are analytical simulation predictions, not measured key-to-photon or controller latency. Preserve the existing Precision timed-ramp shot assay; characterize Arcade shot windows, ball traps, contact safety and route reachability before release.

## Audio

Vector Rush is a new live playback arrangement using the existing vendored chip-audio module and instrument bank. Original tracker catalogue, classic PCM, mechanical source definitions and Sound Foundry exports remain unchanged. Chip accents are mixed into one existing strike voice per event, with the existing priority, panning and gain limits, not allocated as extra voices. Both music and effects may be selected or muted independently. No external downloads or assets.

## Acceptance

- Run `node --test tests/*.test.mjs`.
- Run `node scripts/offline.mjs` twice and compare the committed standalone.
- Run `node scripts/browser.mjs` and `E8_REPLAY_MATRIX=/tmp/e8-arcade-matrix.json node scripts/browser.mjs`, including real hardware mode.
- Qualify the Arcade profile with seeded full games, timed inlane shot sweeps and high-speed contact tests; retain first failing seeds and complete input prefixes. Existing tests continue to characterize Precision.
- Owner playtest at 1920×1080 and on a controller; compare both profiles and both sound styles. Do not infer physical latency or audio quality from a simulated stroke target.
- No merge, tag, or release until the owner reviews the exact head and accepts the new play feel.

## Review corrections

- `stepGame` and `physicsTick` accept a named profile shorthand or an options object ({profile, trace}); the existing positional trace callback remains supported. Invalid arguments fail before state mutation.
- Desktop uses the actual remaining body-grid height after header and footer, with the playfield width capped by its center grid track. Side panels scroll independently when needed.
- All 31 discrete mechanical sounds receive chip accents; continuous rolling remains a physical sound. Short metal contact accents use a quieter blend.
- Rankings retain unsaved scores per profile. Same-origin cabinets serialize score commits with Web Locks where supported; localStorage alone is a best-effort fallback, not an atomic cross-tab transaction. Preferences write distinct field keys, preserving unrelated changes without rewriting a stale snapshot.
- The browser matrix compares identical full live receipts separately for Precision and Arcade. Arcade exercises flipper input and reconstructs the downloaded revision-4 receipt; the archived revision-3 fixture remains a separate check.

Run the three existing endurance workloads with their profile explicitly selected, then run the full inlane timing survey:

```sh
E8_FLIPPER_PROFILE=arcade node --expose-gc tests/core-stress.mjs 1000
E8_FLIPPER_PROFILE=arcade node tests/mechanics-stress.mjs 1000
E8_FLIPPER_PROFILE=arcade node tests/route-endurance.mjs 1000
node tests/arcade-shots.mjs > /tmp/e8-arcade-shot-map.json
```

The connector-side V8 adapter executed production modules from the standalone import map at commit `0868827da5adf12a3c1553ad73c6764753af0218`: 1,000 completed Arcade games, 3,832,910 simulated and replayed ticks, maximum 7,383 ticks/game, 14,508 bat contacts, 677 ascents, 689 wire exits, 637 rollbacks, 70 precision awards. All four shipped replay fixtures verified. All 31 hybrid chip components rendered finite nonzero bounded PCM; Vector Rush rendered 622,704 frames. The corrected stroke counts executed as 4/5 vs 6/13 ticks. This is an isolated V8 execution with a module adapter, not the repository's Node test runner, native ES module loading or Chrome qualification. Exact-head Node and browser evidence remains mandatory.
