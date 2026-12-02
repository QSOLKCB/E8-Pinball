# E8-TABLES-001 / 002 — The Eight Machines

PR #12 established the shared engine, seven machines, schema-5 receipts and per-table rankings. Owner review requested more substantial physical diversity before v0.7.0. The revision-2 redesign preserves the released Geometry Machine and replaces the seven new tables' common elevated guide and lower hardware.

## Physical layouts

| Machine | Elevated guide | Ground mechanisms | Multiball arming |
| --- | --- | --- | --- |
| Geometry Machine | Weyl Ascent / Gosset Return, original 40-unit crest | Original three pops, two bats | 2 targets, two scoops |
| Critical Mass | Reactor Lift / Coolant, central approach, 42-unit crest | Five pops, broad lower return, two guide islands | 3 targets, one central scoop |
| Circuit Overdrive | Apex Ramp / Pit Lane, left entry and right return, 38-unit crest | Three pops, three bats including upper right, two islands | 2 targets, two scoops |
| Orbital Relay | Orbit Inject / Reentry, tall horseshoe, 48-unit crest | Two pops, asymmetric lower return, two islands | 2 targets, two scoops |
| The Difference Engine | Gear Train / Register, diagonal bend, 39-unit crest | Four pops, upper-left auxiliary bat, narrow lower return | 3 targets, two scoops |
| Copper & Paula | Copper Bus / Paula, curved return, 36-unit crest | Four pops, 70-unit lower bats, paired bus guides | 2 targets, two scoops |
| The Machine Dreams | Dream Loop / Signal, loop with central return, 43-unit crest | Three pops, four bats, asymmetric slings | 2 targets, one central scoop |
| Beyond the Lattice | Lattice Lift / Converge, high crossing guide, 50-unit crest | Four pops, staggered lower bats, four guide islands | 3 targets, two scoops |

Exact coordinates, guide widths, lower return and sling polygons, bumper radii, flipper controls and lock/release positions: [layouts.js](../game/core/layouts.js). Each route uses its own sampled centreline for actual collision, rollback, nudge, validation and rendering. Auxiliary bats use the existing recorded left/right input bits. They are real moving colliders. The upper rollover sensors and lock scoops are placed from each definition. The common outer footprint and spring shooter stay unchanged.

## Identity and objectives

New tables are revision 2, with schema-5 receipts binding the complete physical definition and the collection-mechanics-2 identity. Old revision-1 candidate receipts are intentionally rejected. The new ranking key namespace is layout2; Geometry Machine keys and historical schemas 1–4 remain untouched. The seven timed objectives, four modes, two profiles, and 64 distinct ranking categories remain. Existing music is reused, not newly composed.

## Qualification

Run `node --test tests/*.test.mjs`, `node tests/collection-stress.mjs 1000`, `node tests/multiball-stress.mjs 1000`, `node tests/match-stress.mjs 1000`, `node scripts/offline.mjs`, `git diff --exit-code -- dist/e8-pinball.html`, and `node scripts/browser.mjs`. Owner playtest all seven new layouts, especially auxiliary flipper timing, return feeds, lock releases and real input shot reachability. Prior revision-1 results are historical only and do not qualify revision 2. Controlled starts are mechanism checks, not proof of ordinary-input reachability.

## Outlane clearance correction

The first revised-layout workload exposed a real pinch at x≈301 beside the right shooter divider on Critical Mass, Copper & Paula and Beyond the Lattice. The return-rail entrance had only 16 table units between its centreline and the divider. A 12-unit diameter ball plus both 2-unit rail radii exhausted that gap. All revised right return mouths now retain at least 24 units of centreline separation, left mouths are moved inward, and the targeted drain regression exercises the former pinch. The initial evidence is retained under tables002/adapter.json as pre-correction evidence; final qualification must identify the corrected source.

## Corrected revision-2 evidence

[Final adapter record](evidence/tables002/adapter-corrected.json) binds the source/package commit `7998a4898f22007b26868d56ec2d74d677fd47dd`. Ten focused tests passed, including all 56 new table/mode/profile combinations and 64 rankings. All seven historical Geometry Machine receipts retained their original digests. All 16 controlled strong-launch traversals and all 16 weak-launch rollbacks completed. Fourteen controlled right-outlane drains passed after the clearance correction. These are mechanism checks, not owner gameplay.

The 56-run public-input seeded workload finished 48 games, capped the other 8 at 24,000 ticks, and reconstructed 726,456 simulated ticks with zero divergence.

| Table | Finished/8 | Machine awards | Returns (all wire exits) | Locks | Multiball starts |
| --- | ---: | ---: | ---: | ---: | ---: |
| critical-mass | 8/8 | 294 | 13 | 13 | 6 |
| circuit-overdrive | 7/8 | 51 | 69 | 11 | 5 |
| orbital-relay | 7/8 | 16 | 45 | 9 | 3 |
| difference-engine | 5/8 | 9 | 16 | 10 | 4 |
| copper-paula | 7/8 | 101 | 54 | 2 | 0 |
| machine-dreams | 7/8 | 12 | 34 | 7 | 3 |
| beyond-lattice | 7/8 | 11 | 17 | 16 | 6 |

Native Node, Chromium, native package byte comparison, 1,000-run endurance and physical playtest remain unexecuted. Bounded runs do not imply completion. Standalone: 51 modules, 553,753 bytes.

## Neutral center-drain correction (PR #13 review)

Orbital Relay and The Difference Engine originally left resting tip gaps of 7.51 and 2.89 table units, smaller than the 12-unit ball diameter. The exact reported fixture (171,425), velocity (0,1), no input, remained trapped for 3,000 ticks in both profiles. Shortened only the two lower pairs: Orbital Relay 65→59, Difference Engine 62→54. The resulting gaps are 18.27 and 17.23 units. Pivots, return rails and auxiliary bats are unchanged. The new regression requires at least 4 units of margin beyond ball diameter and a real stock drain for every table/profile. [Before/after evidence](evidence/tables002/center-drain.json). Earlier workload results describe the pre-review geometry; the new table digests invalidate stale receipts for the two corrected tables.

### Post-center-drain workload

[Review-fix qualification](evidence/tables002/center-drain-stress.json) identifies source/package commit `afb65356c42077d5d30a9f1a56bb7c9dea5d9c4e`. All seven historical receipts verify unchanged. Across 56 seeded runs, 47 completed and 9 were bounded partial runs; 765,135 ticks simulated and 765,135 replayed, zero divergences.

| Table | Finished/8 | Machine awards | Wire exits | Locks | Multiball starts |
| --- | ---: | ---: | ---: | ---: | ---: |
| critical-mass | 8/8 | 294 | 13 | 13 | 6 |
| circuit-overdrive | 7/8 | 51 | 69 | 11 | 5 |
| orbital-relay | 7/8 | 22 | 51 | 18 | 8 |
| difference-engine | 4/8 | 20 | 24 | 16 | 7 |
| copper-paula | 7/8 | 101 | 54 | 2 | 0 |
| machine-dreams | 7/8 | 12 | 34 | 7 | 3 |
| beyond-lattice | 7/8 | 11 | 17 | 16 | 6 |

Isolated V8 adapter only; native Node/Chromium, full endurance and physical acceptance remain separate gates.
