# Verification record

## Foundation

The foundation passed 21 local test cases, covering all 50 launch strengths, first-input handling, multi-owner controls, cancellation, circle/capsule and moving-bat contacts, rollovers, scoring, settling all three balls, root enumeration, rejection of invalid receipts and geometry, clock partitioning, pause, and storage failure. A prolonged replay check compresses an hour of held input into one change. The ten upstream Games2 pinball tests and 22 tagged VANILLAJS tests for the three imported modules also passed.

Run the checks from the repository root with Node 22 or newer.

```sh
node --test tests/*.test.mjs
node --expose-gc tests/core-stress.mjs 1000
node tests/core-rate-benchmark.mjs
node scripts/offline.mjs
node scripts/browser.mjs
```

### Seeded games

A seeded controller selects launch strengths and intervals of independent or simultaneous flipper input, occasionally nudging. After 1,800 ticks on one live ball it releases the flippers to allow a neutral drain. Each game has a 24,000-tick timeout. Each tick checks finite coordinates, velocity and score, board bounds, ball stock and contact cooldowns. Each completed game checks three drains, at most one save and a divergent-state check by replaying the JSON-round-tripped input receipt.

An early run exposed seed 36 leaving the lower rail behind the apron. Moving the drain to the return trough at Y=462 fixed that trajectory. The final run used the whole-board bounds check.

| Measurement | Executed result |
| --- | ---: |
| Full three-ball games | 1,000 |
| Simulated ticks | 3,764,921 |
| Independently replayed ticks | 3,764,921 |
| Replay divergence or invariant failures | 0 |
| Stock drains / saved balls | 3,000 / 687 |
| Dimension-bank completions / jackpots | 295 / 160 |
| Fewest / most hits on any dimension | 1,400 / 3,720 |
| Longest game / largest input log | 9,173 ticks / 266 changes |
| Retained JS heap after GC every 100 games | 4.61–4.73 MB |

A seeded workload samples paths. The inlane tests separately sweep flipper timing and the rate experiment checks individual near-limit rail contacts against analytic results. Heap samples describe this run. Physical ball feel, broad device compatibility and indefinite resource use require further playtesting.

### Performance

Linux x86-64, AMD Ryzen 9 5950X, Node v22.18.0. The simulation-only benchmark uses a 20,000-tick warm-up followed by five 120,000-tick trials. Median 315.28 ms per trial, or **2.63 µs per tick**. Simulation includes contacts, rules and new games. It excludes drawing, audio and replay verification. See the [seeded-game results](evidence/seeded-games.json) and [120/240 Hz rail experiment](evidence/contact-rates.json).

### Browser and distribution

Headless Chrome 158.0.8127.36, an isolated profile and a real loopback HTTP server. The harness starts the cabinet at /E8-Pinball/, then runs the same three-ball game from a copied standalone HTML file with network emulation set offline. It advances display timestamps in fixed batches during lifecycle checks, drives the first plunger with a trusted key, cancels held controls through pause and blur, tests simultaneous flippers and downloads the game-over replay. Both receipts verified inside Chrome, with **32,075 points and digest 8967c11f**. Reload retained the high score. The file edition requested just its own file. A touch-emulated 390 × 844 viewport launched a ball and detected the reduced-motion preference.

Rendering measurements use live requestAnimationFrame scheduling separately from the accelerated lifecycle test. The harness draws a moving snapshot from a precomputed sequence into a visible 720 × 988 bitmap, discards 15 warm-up frames and measures the next 150. JavaScript draw time measures command submission, and RAF interval measures callback cadence. Foundation draw p95 was 0.10 ms, RAF p95 16.7 ms and cadence 60.0 FPS in headless SwiftShader. These results describe the tested browser configuration.

The live GitHub Pages deployment, subjective play feel, physical controller mapping, actual touch hardware and numerical identity across browsers remain unverified.

## Classic Arcade Polish Pass

Run on 29 November 2026. The accepted foundation tree at `622549bd5fbb22e4a87c1bd3a72c4b878e0886df` matches the PR A candidate. The polish pass uses the same core simulation and table revision. The final suite has 24 passing cases across core (14), devices and provenance (5), persistence (2) and audio (3). The audio tests compare whole-song and partial renders, exercise individual cues and saturate the bounded voice pool.

Both headed and headless Chrome 158.0.8127.36 completed the final lifecycle at the project-path mount and in a disconnected copy of the standalone HTML. Each of the four runs ended at **32,075 points**, exported and replayed digest **8967c11f**, then retained the score after reload. The hosted cabinet requested 16 local resources. The disconnected cabinet requested one file. The SHA-256 of the 196,383-byte standalone edition is `5bf3cd7e8050a23650168e392e267e37bb8145370f3b2f193dc381ed7811296b`.

The browser harness attaches a native analyser to the Web Audio master output before startup. It asserts zero audio contexts in attract mode, a running context and nonzero PCM after a trusted launch, and silence after turning off music and effects. Both final display runs sampled 48 kHz PCM. The check exercises the digital output path. Loudspeaker reproduction, mix balance by ear and physical controller feel await cabinet playtesting.

| Rendering measurement | Visible Chrome, RTX 5060 Ti | Headless Chrome, SwiftShader |
| --- | ---: | ---: |
| Cached-field Canvas draw submission, p95 | 0.20 ms | 0.20 ms |
| Render-only callback cadence, 150 measured frames | 60.00 FPS | 60.00 FPS |
| Complete live cabinet, 15 seconds | 59.93 FPS | 59.94 FPS |
| Live cabinet frame interval, p95 | 17.7 ms | 16.8 ms |
| Longest live cabinet interval | 33.3 ms | 33.3 ms |

Both runs used the Ryzen 9 5950X host, a 1440 × 900 CSS viewport, device scale factor 1 and a 720 × 988 playfield bitmap. The visible run reported NVIDIA GeForce RTX 5060 Ti, driver 595.99.02 and hardware compositing enabled. The 15-second measurement uses native animation frames, real elapsed time, actual game physics, plunger re-serves, flipper input, Web Audio and the complete DOM cabinet. FPS here measures browser callback cadence. A sustained display-latency or low-end hardware target requires a longer and broader test.

```sh
E8_EVIDENCE=/tmp/e8-headless.json node scripts/browser.mjs
HEADED=1 E8_EVIDENCE=/tmp/e8-display.json node scripts/browser.mjs
```

[Hardware browser results](evidence/chrome-display.json) · [Software browser results](evidence/chrome-headless.json) · [Integrated cabinet screenshot](evidence/cabinet.png)

## Mechanical Precision qualification

The historical results above describe v0.1.0. A fresh run from the resolved release tag reproduced 24 passing project tests, 1,000 complete games, 3,764,921 ticks per pass and standalone SHA-256 `5bf3cd7e8050a23650168e392e267e37bb8145370f3b2f193dc381ed7811296b`. Both Chrome modes completed hosted and disconnected games at 32,075 points and digest 8967c11f. [Rerun evidence](evidence/phys001/baseline)

Reproduce the candidate checks from the repository root with Node 22+ and local Chrome.

```sh
node --test tests/*.test.mjs
node --expose-gc tests/core-stress.mjs 1000
node tests/mechanics-stress.mjs
node tests/lab-rates.mjs
node tests/recording-benchmark.mjs
node scripts/offline.mjs
node scripts/browser.mjs
HEADED=1 E8_LONG_RUN=1 node scripts/browser.mjs
```

Programmed rigs provide reproducible mechanical measurements. The full-game endurance run uses only normal inputs from the shooter. It retains the first failed state, input prefix and attempted mask in a new temporary directory; set E8_FAILURE_DIR to an existing directory to choose the parent. All final score checks reconstruct state independently from the recorded inputs. Human shot preference and physical display latency require separate observation.

### Foundation PR

The Mechanical Precision foundation completed 1,000 public-input games and replayed 3,866,468 ticks. The contact workload repeated 1,000 high-speed rail flights and 1,000 moving-bat flights. A diagnostic exposed a feed into a heel obstructed by an inlane guide. The failure and an explicit regression are retained. Exact rail endpoint error stayed below 2.01 × 10⁻⁹ units in those trajectories. The 32-row configuration ledger qualified 120 Hz with three substeps and swept rails. [Foundation games](evidence/phys001/foundation/games.json) · [Contact workload](evidence/phys001/high-speed-contacts.json) · [Rate study](PHYSICS_LAB.md) · [Flipper characterization](FLIPPER_CHARACTERISATION.md)

The foundation browser test completed the game from the project path and the disconnected standalone file, replaying both to 59,850 points and digest c1b82675. Normal and quarter-speed diagnostic receipts agreed at the same tick. [Browser results](evidence/phys001/foundation/chrome-headless.json) · [Interactive timing shot map](evidence/phys001/foundation/lab-shot-map.png)
