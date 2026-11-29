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
