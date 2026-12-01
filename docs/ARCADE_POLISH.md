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
