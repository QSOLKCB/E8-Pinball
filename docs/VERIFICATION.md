# Verification record

The [v0.2.0 candidate results](#elevated-candidate) cover the complete machine. The two v0.1.0 sections preserve the original release evidence.

## v0.1.0 foundation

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

## v0.1.0 Classic Arcade Polish Pass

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
node tests/mechanics-stress.mjs 1000
node tests/route-endurance.mjs 1000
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

### Elevated candidate

All **52 project tests** passed. The final cabinet uses table revision 3, physics `mechanical-precision-route-1`, 120 ticks per second, three substeps and a maximum of three swept rail contacts per substep. Tests include all 240 distinct scaled E8 roots, 50 spring settings, two held-bat traps, a timed shooting assay from each inlane, shape and layer validation, simultaneous switch awards, scope controls and both replay engines. [Individual test results](evidence/phys002/tests.tap)

| Independent workload | Observed results |
| --- | --- |
| 1,000 complete three-ball games and 1,000 independent replays | 3,850,616 ticks per pass, 3,000 drains, 567 saves, 14,566 bat-contact switch events. All eight targets registered hits. Longest game 9,915 ticks. |
| Elevated mechanisms during those games | 1,468 entries, 803 scoring ascents, 815 physical exits, 653 rollbacks, three reversals, 302 Symmetry Circuits and 76 Precision Bonuses. Tilt can suppress a crest award. |
| 1,000 targeted guide launches, each repeated | 500 complete returns, 500 rollbacks, 1,191 lateral wall impacts across 80,564 ticks per pass, with matching digests. Largest center displacement 9.906 units/tick. Largest observed gain above entry energy 0.00857 units²/tick². |
| 1,000 seeded rail and moving-bat pairs, each repeated | 1,000 rail impacts and 3,573 bat contacts across both bats. Maximum analytic rail position error 2.01 × 10⁻⁹ units, time error 3.34 × 10⁻¹⁵ base ticks and zero observed passive kinetic-energy gain. |

The game controller drives only recorded public inputs. It checks contact cooldowns, score changes against the per-tick event ledger, single ownership of route entry and exit, one crest award per traversal, forward progress, stock, finite motion and replay digests. The guide rig independently varies entry speed and lateral offset. The rail rig uses analytic impact solutions and the bat rig checks moving surfaces under the production speed cap. All three final workloads completed without a failed invariant. [Games](evidence/phys002/games.json) · [Guides](evidence/phys002/route-trials.json) · [High-speed contacts](evidence/phys002/contacts.json)

The first full-game run exposed a faulty guide clearance at seed 653, tick 2,906. The next tick rejected the acquired state. The original input prefix now exercises the corrected entry. The first obstructed heel experiment, changed timing and drain expectations, inclined-nudge energy error, overlapping award message and short-survey drawing defect are also documented with regressions. [First failure receipt](evidence/phys002/seed-653-original-failure.json) · [Route corrections](RAMP_MECHANICS.md) · [Flipper observations](FLIPPER_CHARACTERISATION.md) · [Heel fixture](COLLISION_MODEL.md)

The hosted-path and disconnected tests exercise all three balls, keyboard and touch-emulated flippers, launch, cancellation, pause, lab stepping and reset, normal/slow receipts, legacy and current replay verification, reduced motion, high-score persistence and independent audio controls. The cabinet replay ended at 28,675 points and digest `1ccd6c8b`. A separate four-tick launch and timed right flip climbed the ramp, crossed the wire and returned to the lower field at 1,825 points. The network-disabled edition requested one file. [Hardware Chrome](evidence/phys002/chrome-display.json) · [Headless Chrome](evidence/phys002/chrome-headless.json) · [Performance comparison](PERFORMANCE_COMPARISON.md)

Two builds produced the same 296,008-byte standalone HTML, SHA-256 `df55a91eac4d7a3cb3b709fb5c80480e6cd4c9cf60c4f7c4d9ac44f1b4d56412`. The increase of 99,625 bytes over v0.1.0 includes the byte-identical legacy engine, production diagnostics, laboratory, elevated mechanisms and procedural artwork in the import map. [Build receipt](evidence/phys002/offline.json)

### Review and release gates

GitHub Pages uses the repository root on main. The repository has a Pages build on that branch. No required branch checks or pull-request CI workflow were configured during this review. The current GitHub credential has repository access and lacks the workflow scope. A maintainer who needs hosted CI can install [.github/mechanical-checks.yml](../.github/mechanical-checks.yml) as `.github/workflows/mechanical-checks.yml` on the elevated branch using an account with workflow-write permission. Push that change and verify **Mechanical qualification / qualify** against the resulting head SHA before approval. The job runs the regressions, all three seeded workloads and the standalone reproducibility check. The existing Pages deployment requires no configuration change.

For owner playtesting, open the reviewed single-file cabinet. Compare a weak and strong entry in **Physics lab → Weyl Ascent**, then try the shot with a flipper from each inlane in a three-ball game. Catch the Gosset Return on the left and try the lit right-bank shot. Check keyboard, physical controller or touchscreen feel, mix balance and ball visibility on the intended display. Preserve a replay from **Game over → Save replay** and verify it in **High scores**. Owner playtesting and explicit release authorization remain open. The measurements cover the tested hardware and same-runtime replay identity.

## Copper, Paula & Steel qualification

The accepted tag and freshly executed baseline are recorded separately from the historical v0.2.0 results. The ordinary suite can report test files instead of individual cases in a restricted Node environment. The second command below produces the per-case report with Node 22.18.0. [Baseline audit](AUDIO_AUDIT.md) · [Audio engine](AUDIO_ENGINE.md) · [Tracker and PCM receipts](TRACKER.md)

```sh
node --test tests/*.test.mjs
node --experimental-test-isolation=none --test tests/*.test.mjs
node --expose-gc tests/core-stress.mjs 1000
node tests/mechanics-stress.mjs 1000
node tests/route-endurance.mjs 1000
node --expose-gc tests/tracker-qualification.mjs 1000
node --expose-gc tests/audio-endurance.mjs mechanical 1000
node --expose-gc tests/audio-endurance.mjs lifecycle 1000
node tests/audio-mix.mjs
node scripts/offline.mjs
sha256sum dist/e8-pinball.html > /tmp/e8-candidate.sha256
node scripts/offline.mjs
sha256sum --check /tmp/e8-candidate.sha256
E8_EVIDENCE=/tmp/e8-headless.json node scripts/browser.mjs
HEADED=1 E8_LONG_RUN=1 E8_EVIDENCE=/tmp/e8-hardware.json node scripts/browser.mjs
E8_REPLAY_MATRIX=/tmp/e8-replay-matrix.json node scripts/browser.mjs
```

The browser matrix compares complete receipts, including input changes, across silence, mechanical only, classic, expanded, adaptive, Copper, device failure, repeated pause/resume and Foundry-before-game cases. Each run replays the v0.2.0 seed-33 fixture through the real production consumers and completes a three-ball game using the cabinet's normal controls. Every case reproduced the fixture at 22,450 points and digest `a974c90d`, then produced the same seed-1 v0.3.0 recording at tick 2,733, 22,450 points and digest `dfa6be53`. The repeated-pause variant performs extra transitions before the shared recorded cancellation tick. [Individual cases](evidence/audio002/browser-replay-matrix.json)

An initial browser test passed the time-compressed rail/route game before the audio device was running after reload. It could verify geometry but failed the ramp-cue assertion. The corrected test starts through a trusted key, waits for a running context, then paces the identical launch and flip input against native animation frames. It checks admissions for ramp entry, wire entry and wire exit, the return award and the analyser signal. [Initial route failure](evidence/audio002/browser-initial-route.txt)

### Hosted checks and owner review

At inspection GitHub listed one Pages deployment workflow, no effective rules on main and no required checks. The credential has repository access and lacks workflow-write scope. The prepared CI job is in .github/audio-checks.yml. A maintainer with workflow-write access can install it at .github/workflows/audio-checks.yml on the review branch, push and verify **Audio qualification / qualify** against the resulting PR head SHA. The job checks out the exact PR head and runs all six seeded workloads, per-project regressions and a two-build comparison. If the project adopts this as a required check, the owner controls that repository setting. The owner also decides when to merge the prerequisite, approve listening and playtesting, tag or publish. [Maintainer template](../.github/audio-checks.yml) · [Playtest card](AUDIO_PLAYTEST.md)

### Candidate results

The foundation passed 73 local regression cases. The stacked candidate passed **82**. Both the archived reference PCM for all six complete arrangements and the saved Foundry receipt are now regression inputs. The original legacy physics files and revision-3 solver, geometry, rules and game files compared byte-for-byte with their accepted Git objects. [Foundation TAP](evidence/audio001/tests.tap) · [Candidate TAP](evidence/audio002/tests.tap) · [Physics identity](evidence/audio002/physics-identity.json)

| Final independent workload | Executed result |
| --- | --- |
| 1,000 three-ball games, each independently replayed | 3,850,616 ticks per pass, 3,000 stock drains, zero final divergences |
| 1,000 repeated elevated launches | 500 returns, 500 rollbacks, 1,191 guide-wall contacts |
| 1,000 paired swept-rail / moving-bat cases | 1,000 rail impacts, 3,573 bat contacts, maximum analytic rail position error 2.01 × 10⁻⁹ units |
| 1,000 seeded tracker cases | 45,159,646 stereo frames per pass, four simultaneous voices, zero sample differences across independent and partitioned runs |
| 1,000 seeded mechanical sequences, repeated | 6,165 strikes, 4,999,600 stereo frames per pass, peak 0.56958 FS, zero full-scale samples |
| 1,000 lifecycle cycles | 108,075 input events offered, 942 devices closed, 58 simulated activation failures and zero final invariant failures |

The initial heel-impulse DC bias, rolling overflow and loop seam, phrase handoff gap, cold-cache stall and incorrect trough pan are retained with their corrections and regressions. The Foundry WAV check independently hashes the PCM payload and compares it to the re-imported receipt. Root 120 produced 46,080 stereo frames and a 184,364-byte WAV. [Investigation ledger](evidence/audio001/mechanical-initial-failures.json) · [Tracker investigations](evidence/audio001/tracker-investigations.json) · [Portable root receipt](evidence/audio002/root-study-receipt.json)

Headed and headless Chrome each completed the hosted and disconnected game at 28,675 points and digest `1ccd6c8b`. The file edition requested one local HTML. Both browser modes exercised the Physics Lab, Sound Foundry, native analyser, downloads, replay verification, high scores, touch/emulated reduced motion and independent switches. The hardware run observed nonzero native analyser RMS during gameplay and digital silence after mute. The 120-second result, device configuration, allocations, percentiles and packaging receipts are in the performance comparison. Remaining acceptance gates are hosted exact-head CI, owner listening and playtesting, and release authorization. Physical speaker response, physical latency, cross-browser PCM and untested devices have no recorded measurements here. [All final evidence](evidence/audio002) · [Measured performance](PERFORMANCE_COMPARISON.md) · [Owner playtest card](AUDIO_PLAYTEST.md)

## E8-CABINET-001 qualification

Run `node --test tests/cabinet-options.test.mjs`, the complete regression suite, `node scripts/offline.mjs` and `node scripts/browser.mjs`. The cabinet browser contract checks perspective transforms, backing resolution, persisted settings, paused input isolation, bounded frame observations, hardware receipt export, cancellation and hosted/offline behavior. Device-specific timings require an owner run on the actual hardware. See [virtual cabinet contract](VIRTUAL_CABINET.md).

## v1.0.0 release qualification

See [the consolidated exact-commit release runner](RELEASE_QUALIFICATION.md) and [owner acceptance card](OWNER_ACCEPTANCE.md). Previous release results above are historical evidence, not a pass for a later candidate. The full matrix requires completed public-input games and exact same-runtime replay reconstruction across all 64 official categories. Coverage of particular shots is reported independently of game completion.
