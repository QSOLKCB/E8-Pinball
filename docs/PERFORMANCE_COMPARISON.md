# Mechanical Precision measurements

Tests used Linux x86-64, Node v22.18.0 and an AMD Ryzen 9 5950X. Hardware display runs used Chrome 158.0.8127.36, NVIDIA GeForce RTX 5060 Ti and driver 595.99.02. The browser harness retains the v0.1.0 viewport (1440 × 900), scale factor 1, 720 × 988 playfield, 150-frame render sample and separate 15-second real-time cabinet run.

The simulation measurement times five 120,000-tick trials after 20,000 warm-up ticks with automatic re-serves and a fixed flipper script. It excludes rendering, recording and test assertions. The fresh v0.1.0 median was 2.65 µs/tick; the historical release measured 2.63. [Baseline samples](evidence/phys001/baseline/games.json)

The 600 × 540 lab overlay measurement submits a frozen contact trace and a precomputed forecast to the Canvas renderer. Timing excludes the cost of producing the trajectory. The short and sustained cabinet runs include the actual DOM, game clock, events, audio and rendering. A frame interval measures callback cadence; it does not measure physical scanout or input-to-photon latency.

For separate recording and playback measurements, run `node tests/recording-benchmark.mjs`. After warm-up, each of nine trials plays one three-ball game with and without the recorder, compares the final digest and independently verifies the receipt. Small timing differences between adjacent trials include JIT and scheduling noise. [Foundation recording trials](evidence/phys001/foundation/recording.json)

## Integrated cabinet

The baseline and candidate simulation runs used the same host, Node version, warm-up, ball control script and trial length. Their trajectories differ as a consequence of the new physics and guide. The simulation-only median declined from **2.65 to 1.04 µs/tick**. The foundation without the elevated hardware measured 0.95 µs/tick, so the integrated build cost about 0.09 µs/tick more on this workload. These figures apply to one host and controller script. The root count, input cadence and render target stayed fixed. [Baseline](evidence/phys001/baseline/games.json) · [Foundation](evidence/phys001/foundation/games.json) · [Integrated run](evidence/phys002/games.json)

| Separate measurement | Final candidate workload and observation |
| --- | --- |
| Collision solver | Median 3.83 ms for 30,000 single-substep rail drifts of sampled ground-layer balls on the revised table. The unfiltered and filtered discrete controls took 44.57 and 25.23 ms. |
| Guided motion | Median 73.65 ms per 120,000 guided substeps, or 0.614 µs/substep. The fixture repeatedly advances the actual captured ball to its exit. |
| Recording | Nine trials on one 8,596-tick game, with 457 recorded input changes. Median plain simulation 9.80 ms and simulation with recording 10.01 ms. |
| Verification | Median 10.01 ms for that same recording. Across all 1,000 completed games the verification workload, including JSON round-trip and final digest comparison, took 3.82 s. |
| Retained heap | Ten explicit-GC samples during the 1,000-game run ranged from 5.18 to 5.31 MB. Samples include the Node harness. |
| Audio | The test held 2,000 effect updates in a fake Web Audio context and observed the configured bound of 24 one-shots and two continuous sources. Browser PCM checks separately exercised live and muted output at 48 kHz. |
| Offline HTML | 296,008 bytes, up 99,625 bytes (50.73%) from v0.1.0. The single file includes the lab, elevated cabinet and archived replay runtime. |

[Solver samples](evidence/phys002/flipper-shots.json) · [Guide timings](evidence/phys002/route-trials.json) · [Recording trials](evidence/phys002/recording.json) · [Heap samples](evidence/phys002/games.json) · [Audio and regression results](evidence/phys002/tests.tap) · [Offline receipt](evidence/phys002/offline.json)

### Display

Hardware acceptance used Ubuntu 26.04.1 LTS, kernel 7.0.0-44-generic, Ryzen 9 5950X, Chrome 158.0.8127.36, GeForce RTX 5060 Ti, NVIDIA driver 595.99.02 and ANGLE/OpenGL ES with GPU compositing enabled. The viewport was 1440 × 900 CSS pixels, device scale factor 1, with a 720 × 988 playfield bitmap. The comparison also ran Chrome headless with SwiftShader. [Environment](evidence/phys002/environment.json)

In the sustained hardware run the harness charged each served ball, pulsed both flippers on separate schedules and started a fresh game after each scorecard. It observed 7,199 frame intervals over 120.0012 seconds, including 7,095 field-play frames and two complete games. Mean cadence was **59.99 FPS**. Median, 95th-percentile, 99th-percentile and longest intervals were **16.7, 18.9, 19.6 and 32.1 ms** respectively. This measures browser animation callbacks under live load. The display panel’s physical latency, human timing and performance on other hardware await separate measurement. [Sustained hardware trace summary](evidence/phys002/chrome-display.json)

| Short comparison | Baseline hardware | Candidate hardware | Candidate SwiftShader |
| --- | ---: | ---: | ---: |
| Table submission p50 | 0.10 ms | 0.10 ms | 0.10 ms |
| Table submission p95 | 0.20 ms | 0.20 ms | 0.20 ms |
| Table callback cadence | 60.00 FPS | 59.94 FPS | 60.00 FPS |
| Diagnostic submission p50 | — | 0.10 ms | 0.10 ms |
| Diagnostic submission p95 | — | 0.20 ms | 0.20 ms |
| Complete cabinet over 15 s | 59.93 FPS | 59.93 FPS | 59.94 FPS |
| Complete cabinet interval p95 | 17.10 ms | 18.00 ms | 16.80 ms |
| Longest complete cabinet interval | 33.30 ms | 33.40 ms | 33.30 ms |

The table and diagnostic draw timings cover 150 visible frames after 15 warm-up frames. The diagnostic overlay adds its independently cached trajectory and contact drawing to a 600 × 540 canvas. The v0.1.0 cabinet had no laboratory. [Baseline hardware](evidence/phys001/baseline/chrome-display.json) · [Candidate hardware](evidence/phys002/chrome-display.json) · [Candidate software rendering](evidence/phys002/chrome-headless.json)
