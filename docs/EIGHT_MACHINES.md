# E8-TABLES-001 — The Eight Machines

Baseline: 6e70acd2ac5621d375dc99904417aeb8a623ec44 (v0.6.0). Seven immutable hand-authored table variants share the 360 × 494 footprint, spring shooter, upper orbit, Weyl/Gosset guide, lower return geometry and multiball trough. New tables have distinct bumper/target coordinates, additional guide rails, flipper lengths, gravity, drag, rail/bat restitution, bumper kick, screenprint and objective. They are variants of one mechanical architecture, not seven unrelated engines.

| Machine | Gravity | Drag | Rail e | Bat e | Bumper kick | Flipper lengths | Mission |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Critical Mass | .035 | .00015 | .85 | .72 | 2.5 | 66/66 | 3 distinct bumpers · 15s · 3,600 |
| Circuit Overdrive | .039 | .00009 | .88 | .75 | 2.3 | 63/63 | 2 ascending combinations · 30s · 4,800 |
| Orbital Relay | .029 | .00011 | .84 | .70 | 2.1 | 67/67 | 2 orbits · 30s · 5,200 |
| The Difference Engine | .031 | .00022 | .77 | .66 | 1.9 | 65/64 | 2 distinct mirrored pairs · 30s · 4,600 |
| Copper & Paula | .032 | .00014 | .82 | .71 | 2.2 | 68/68 | 3 distinct rollovers · 20s · 3,900 |
| The Machine Dreams | .030 | .00010 | .83 | .73 | 2.0 | 66/67 | 2 eligible returns · 30s · 6,000 |
| Beyond the Lattice | .036 | .00013 | .86 | .74 | 2.4 | 67/66 | target, bumper, orbit, eligible return · 30s · 7,200 |

Deadlines begin at the first qualifying event, inclusive fixed ticks. Duplicate distinct events cannot extend deadlines. Mirrored pairs are unordered. Tilt, save and real stock drain reset incomplete progress; completed objectives survive. All four modes support these objectives in addition to ordinary scoring. The original Geometry Machine has no new state fields or machine objective.

Schema 5 binds the new physical definition and objective, mode and profile. Definitions are resolved per simulation state; interleaved simulations do not share a mutable active table. Original schema-1–4 verification remains. All 64 ranking combinations are isolated. Adaptive music chooses seven selections from the existing original catalogue, not seven newly composed tracks. Cabinet presentation remains independent. The lab is the original reference bench.

## Qualification

```sh
node --test tests/*.test.mjs
node tests/collection-stress.mjs 1000
node tests/multiball-stress.mjs 1000
node tests/match-stress.mjs 1000
node scripts/offline.mjs
git diff --exit-code -- dist/e8-pinball.html
node scripts/browser.mjs
```

Owner acceptance: play all machines and both profiles, inspect layouts, flipper feel, drains, multiball capture/release, shot reachability and music on physical hardware. Synthetic rule tests establish arithmetic, not public-input reachability. Report actual seeded coverage and outstanding goals rather than claiming unmeasured results.

## Recorded adapter evidence

[Exact-source adapter record](evidence/tables001/adapter.json): five focused test bodies passed, including 56 short replay combinations and 64 ranking categories; seven historical receipts retained their original digests. The committed stress driver ran with 56 seeds, one per new table/mode/profile combination, 39 complete games, 17 bounded partial games, 919,219 simulated and 919,219 replayed ticks, zero divergences.

| Table | Runs | Finished | Ticks | Machine awards | Locks | Multiball starts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| critical-mass | 8 | 8 | 115,945 | 240 | 18 | 7 |
| circuit-overdrive | 8 | 6 | 114,582 | 52 | 14 | 6 |
| orbital-relay | 8 | 4 | 162,564 | 61 | 23 | 11 |
| difference-engine | 8 | 6 | 122,283 | 18 | 17 | 7 |
| copper-paula | 8 | 5 | 147,917 | 195 | 12 | 6 |
| machine-dreams | 8 | 5 | 135,387 | 17 | 13 | 6 |
| beyond-lattice | 8 | 5 | 120,541 | 29 | 15 | 6 |

Zero coverage in a row is not a proof that the corresponding shot is impossible or that the objective is qualified. Native 1,000-run and browser gates remain open. Standalone: 50 modules, 539,432 bytes.
