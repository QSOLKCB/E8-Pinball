# E8 PINBALL — The Lost Arcade Collection

*Eight dimensions. One steel ball. Infinite possibilities.*

A lost 1996 arcade cabinet, imagined by QSOL-IMC. **The Geometry Machine** is the first of eight original machines: a deterministic, E8-inspired pinball table with physical ramps, original chip music, a playable wizard campaign and local two-player competition. Shoot the side targets to light the dimension bank, collect roots and open the upper orbit for a Gosset jackpot. One early ball save gives you a second chance. The other seven cabinets are now selectable from the Machines menu, each with distinct surveyed ground hardware, tuning, artwork and objectives.

![The ball crossing the chrome Gosset Return after a timed right-flipper shot](docs/evidence/phys002/gosset-return.png)

**[Play E8 Pinball on GitHub Pages](https://qsolkcb.github.io/E8-Pinball/)** · [Latest published release: v0.9.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.9.0) · [Changelog](CHANGELOG.md)

**Current development milestone:** v1.0.0 — THE LOST ARCADE COLLECTION (release candidate). The Table Foundry and its template-selection correction are published together as v0.9.0. Tagging requires explicit owner acceptance.

## Play

Open [the standalone cabinet](dist/e8-pinball.html) from a downloaded checkout in a current browser. The file includes the table, artwork, music, runtime and notices. Rebuild it with the following command.

```sh
node scripts/offline.mjs
# Open dist/e8-pinball.html in your browser, including while disconnected.
```

For local development, run `uv run --no-project python -m http.server 3000 --bind 127.0.0.1` from the checkout, then open `http://127.0.0.1:3000/`. A locally installed Python 3 can serve the same files. No install step, runtime packages, remote assets or account are required.

| Action | Keyboard |
| --- | --- |
| Start / confirm player handoff | Enter, or the cabinet Start control; a play control also starts from attract mode |
| Flip left / right | Left / Right Shift, A / D, or left / right arrow |
| Plunge | Hold Space, release to launch. The skill band runs from 42% through 62%. |
| Nudge | Z left, X or N right |
| Pause / resume | P or Escape |

Touch controls sit below the table on small screens. Standard gamepads use the shoulder buttons for flippers and A for the plunger. See [controls](docs/CONTROLS.md).

## v1.0.0 — The Lost Arcade Collection

Eight physically differentiated machines, four game modes, two mechanical profiles, 64 local ranking categories, original chip audio, virtual cabinet options, mechanical laboratory, Replay Theatre, championship and custom Table Foundry. The release milestone consolidates qualification instead of changing released mechanics or receipt identities.

From a clean exact-commit checkout with Node 22+ and local Chromium:

```sh
node scripts/release-qualification.mjs --out /tmp/e8-v100-evidence
```

See [release gates and evidence](docs/RELEASE_QUALIFICATION.md) and the [owner acceptance card](docs/OWNER_ACCEPTANCE.md). A successful automated run does not authorize tagging or replace physical playtesting.

## The Table Foundry · v0.9.0

Open **Table Foundry** and select any of the eight machines to load its clone immediately. Reset to template restores the current source; edited projects require confirmation before replacement. Select a geometry handle and click the plan or enter coordinates; add guide rails, bumpers and auxiliary bats; adjust gravity and edit the portable JSON for materials, dimensions, route nodes, elevation and artwork. Validate, save and export a project locally. Test play uses the production 120 Hz physics in a separate silent, unranked solo cabinet. Practice receipts include the complete custom project and can be verified independently. The official machines, rankings and championships never register custom definitions.

See [Table Foundry creator format and workflow](docs/TABLE_FOUNDRY.md).

## Replay Theatre & Championships · v0.8.0

Open **Replay Theatre**, import a saved replay or choose Watch replay on the game-over panel. Verified schema-1–5 recordings can be played silently, paused, stepped one 120 Hz tick at a time, scrubbed and inspected with per-ball coordinates, velocities, layer and one-second trajectory trails. The original legacy table is reconstructed without the later elevated guide. No replay changes scores or gameplay.

Open **Championships** for the eight-machine Beyond Solo tour: one fixed profile, seed 1, one completed verified game per machine in cabinet order. Each round earns up to 1,000 points (one per 100 score) and a medal. Launch the next round, submit your last finished game or import its receipt, and export/reload the local championship JSON. Imports never publish ordinary scores. See [Replay Theatre and Championships](docs/REPLAY_THEATRE.md).

## The Eight Machines · v0.7.0

Choose **Machines** before starting. The original Geometry Machine is preserved, and the seven additional cabinets now have individually surveyed elevated paths, flipper configurations, bumper counts, lower return geometry, ground islands and lock/release arrangements. These are physical colliders, not cosmetic overlays. The outer enclosure, spring shooter and bounded engine remain shared.

| Machine | Physical character | Objective |
| --- | --- | --- |
| Critical Mass | Central Reactor Lift; five pops; single three-shot lock | Three different reactor bumpers |
| Circuit Overdrive | Left Apex Ramp; right-side auxiliary flipper | Two ascending combinations |
| Orbital Relay | High horseshoe; two central pops; split returns | Two upper orbits |
| The Difference Engine | Diagonal Gear Train; upper-left auxiliary flipper | Two different mirrored pairs |
| Copper & Paula | Curved Copper Bus; four-pop sound bank; long bats | Three different upper rollovers |
| The Machine Dreams | Dream Loop; asymmetric slings; two auxiliary bats | Two eligible elevated returns |
| Beyond the Lattice | Central lift; crossing wire; staggered bats and four guide islands | Target, bumper, orbit and return |

All four modes and both profiles remain available. Auxiliary bats follow the matching left or right input. New tables use schema-5 revision-2 receipts; old revision-1 development recordings are rejected, and new rankings use fresh layout-2 keys. The Geometry Machine retains schema-1–4 verification and existing scores. Adaptive music selects from the original catalogue.

[Exact physical layouts, controls and qualification](docs/EIGHT_MACHINES.md).

## The Virtual Arcade Cabinet · v0.6.0

Open **Cabinet** from the top menu. Choose Original, Showroom, Tournament or Compact, then customise the flat/inclined/deep view, steel/brass/graphite trim, glass, lighting and canvas backing resolution. The inclined/deep views project the entire existing table plane as a static 2.5D cabinet; controls stay flat and rules, physics, replays and rankings do not change. Settings are stored locally when available.

The same panel measures 120 browser frame intervals and CPU draw-submission costs while the cabinet is paused or idle, reports display/canvas dimensions and observes standard gamepad, keyboard and pointer controls. Export a local JSON hardware observation receipt; no device IDs, telemetry or accounts. The readings are not physical display scanout, GPU completion or device-latency measurements. See [cabinet options and characterisation](docs/VIRTUAL_CABINET.md).

## Multiball Madness · v0.5.0

Choose **Multiball Madness** before starting. Hit two distinct dimensions to arm the outer lock scoops. Capture the first ball, launch a replacement and repeat. Launch the third ball to release the two captured balls into the playfield. Orbit jackpots pay 2,500 and eligible Gosset Returns pay 5,000 until only one live ball remains. The stock advances only when the final live ball drains.

Multiball uses one shared pair of physical flippers and equal-mass ground-plane contacts, with separate rankings and schema-4 receipts. The elevated guide admits one ball at a time. Classic and Beyond remain selectable and keep their historical replay identities. See [Multiball rules and qualification](docs/MULTIBALL.md).

## Beyond the High Score · v0.4.0

The three v0.4.0 rules modes remain selectable under **Game rules** before starting:

| Mode | Rules |
| --- | --- |
| Beyond · Solo (default) | Three-ball campaign with escalating shot chains and repeatable wizard cycles. |
| Beyond · 2 players | Local, alternating three-ball games with independent player progress and a winner/tie summary. |
| Vector Rush · Classic | The original released rules, with the existing mechanical profiles and replay identities preserved. |

### Campaign and wizard modes

Link distinct numbered dimension targets, completed upper orbits and eligible Gosset Returns inside a six-second rolling window. Each new shot extends the chain and earns an escalating bonus; duplicates neither score a chain bonus nor extend the window. A ten-shot chain is possible.

| Stage | Objective | Deadline | Completion award |
| --- | --- | --- | --- |
| Dimension Relay | Three distinct numbered targets | 18 s | 3,000 |
| Vector Circuit | Upper orbit and eligible Gosset Return | 25 s | 5,000 |
| Root Storm · Wizard I | Four distinct numbered targets | 25 s | 7,500 + 750 per new target |
| Gosset Finale · Wizard II | Upper orbit and eligible Gosset Return | 30 s | 15,000 |

Deadlines start at the first qualifying shot and use fixed simulation ticks, not wall-clock time. Failed stages can be retried; a completed finale begins a fresh wizard cycle. Tilt, ball save and actual drain clear unfinished objectives and shot chains while preserving completed stages. A disqualified wire exit earns no campaign credit. The challenge HUD shows the active stage, remaining shots, timer, chain and wizard cycles.

### Local two-player competition

Both players share the selected flipper profile and seed, but have independent physical state, score, dimension bank and campaign progress. A real drain alternates turns; a saved ball stays with its owner. Release the outgoing controls and press **Start** or **Enter** to hand over. Simulation time stops during the handoff and the first incoming tick is deliberately neutral.

The final scorecard names the winner or declares a tie. Classic, Beyond Solo and Beyond Duel each have separate local rankings for Arcade and Precision (six categories). No online account, server or network multiplayer is required.

### Sound and replay

Eleven original stereo chip reward phrases use the pinned VANILLAJS mixer and bounded effects bus. The existing Effects mute, master volume and Steel style remain available. The outgoing player's earned drain and bonus cues play once during handoff; the final music cue is reserved for the end of the match.

Beyond recordings use schema 3, producer 0.4.0, rules identity `beyond-high-score-2` and table revision 5 (Precision) or 6 (Arcade). Receipts bind player count, mechanical identity, seed, tick-indexed input, ordered scores and a full-match digest. The original schema-1/2 verifiers and Classic recording identities are preserved; earlier unreleased `beyond-high-score-1` receipts are rejected. Replay verification never writes to the rankings.

[Full rules card and qualification](docs/BEYOND_HIGH_SCORE.md) · [Replay compatibility](docs/REPLAY_COMPATIBILITY.md) · [Seeded wizard-cycle witness](tests/fixtures/beyond-finale.json)

## Arcade polish · v0.3.1

The desktop cabinet fits the available viewport height; use the full-screen control for an unobstructed table. The default Arcade flipper profile accelerates and returns more quickly. Precision retains the original mechanics and its own rankings; choose the profile before starting. Revision 4 Arcade receipts and revision 3 Precision receipts are verified independently.

**Vector Rush · 1988** is an original four-channel arrangement using the pinned VANILLAJS chip-audio engine. The independent Effects style control mixes short synthesized accents into all 31 one-shot mechanical samples or restores the original Steel presentation. Continuous rolling retains the physical sound. Existing saved soundtrack choices are respected; new installations select Vector Rush.

## Copper, Paula & Steel · v0.3.0

Choose a **Soundtrack** beside the cabinet volume. Try *Eightfold: Copper Edition*, or switch to **Adaptive** and shoot the Weyl Ascent. The channel monitor shows the four music lanes and a separate contact relay. Turn off **Reactive lamps** for a stationary display. The cabinet remembers the soundtrack, two mute switches, volume and lamp preference locally.

**Sound Foundry** opens four workbenches. Edit an instrument, write a tracker cell, compare wood and chrome rolling sounds, or choose one of the 240 E8 roots. Export a composition, stereo WAV, or a PCM verification receipt. The same production kernels make the cabinet sounds. [Tracker and music catalogue](docs/TRACKER.md) · [Sound Foundry and formats](docs/SOUND_FOUNDRY.md) · [Owner playtest card](docs/AUDIO_PLAYTEST.md)

![Sound Foundry editing a four-channel tracker pattern](docs/evidence/audio002/foundry.png)

## Mechanical Precision

Aim at the brass **Weyl Ascent** just above the right flipper. A strong shot climbs to the crest, scores 1,000 points and rides the **Gosset Return** to the left inlane. A weak shot rolls back. After a return, shoot the opposite bank or orbit within six seconds for a Symmetry Circuit. The cabinet then names the next target for a Precision Bonus. [Ramp mechanics and awards](docs/RAMP_MECHANICS.md)

Open **Physics lab** in the cabinet menu to run repeatable bench experiments against the production solver, step one tick, inspect contacts and export measurements. The **High scores** menu includes a local replay verifier for historical v0.1.0–v0.3.1 recordings and current Beyond schema-3 receipts. [Laboratory guide](docs/PHYSICS_LAB.md) · [Replay compatibility](docs/REPLAY_COMPATIBILITY.md)

## Inside the machine

- One playable table with three balls per player, a spring plunger, moving flippers, three powered bumpers, two slings, side targets, return lanes, rollovers and an upper orbit.
- Integer enumeration of all 240 scaled E8 roots. Gameplay assigns them as collectibles. Each newly lit dimension builds a ball-end bonus. Mirrored and ascending shots award extra points.
- A painted playfield, original amber matrix numerals, mechanical animation and a silent attract game. The classic four-bar *Eightfold*, six Copper-era four-channel arrangements and Vector Rush accompany the ball, with independent music and effects switches, a master level and Beyond reward phrases.
- Bounded 120 Hz simulation, tick-indexed input recording, a game-over scorecard and a downloadable replay receipt. High scores persist in the local browser when storage is available.
- The simulation and input build on Games2's Orbital Pinball. The vendored VANILLAJS clock is byte-identical to its predecessor in that cabinet. The receipt includes the exact revisions, original paths, hashes and licences. [Upstream inspection](docs/UPSTREAM.md) · [Engine receipt](vendor/ENGINE_PIN.json)

## Verify

Use Node 22 or later. The browser harness drives a temporary local Chrome profile through DevTools pipes. Set `CHROME` to a compatible Chromium executable if needed.

```sh
node --test tests/*.test.mjs
node tests/match-stress.mjs 1000
node tests/multiball-stress.mjs 1000
node --expose-gc tests/core-stress.mjs 1000
node tests/route-endurance.mjs 1000
node tests/mechanics-stress.mjs 1000
node --expose-gc tests/tracker-qualification.mjs 1000
node --expose-gc tests/audio-endurance.mjs mechanical 1000
node --expose-gc tests/audio-endurance.mjs lifecycle 1000
node scripts/offline.mjs
git diff --exit-code -- dist/e8-pinball.html
node scripts/browser.mjs
E8_REPLAY_MATRIX=/tmp/e8-replay-matrix.json node scripts/browser.mjs
node scripts/replay.mjs tests/fixtures/beyond-finale.json
node scripts/replay.mjs path/to/e8-geometry-replay.json
```

### Recorded PR #9 qualification

| Check | Recorded result |
| --- | --- |
| Native Node regressions | 104 passed, 0 failed |
| Seeded matches | 1,000 matches / 1,500 player games across both flipper profiles |
| Deterministic simulation and replay | 5,729,916 ticks each; 2,500 neutral handoffs |
| Campaign coverage | 1,333 relays, 239 circuits, 81 Root Storms, 8 Gosset Finales |
| Audio lifecycle | 1,000 trials passed |
| Chromium | Hosted and disconnected HTTP standalone duel receipts identical; 12-case audio/replay matrix passed |
| Offline packaging | Two identical builds; 44 modules, 464,445 bytes |

These are recorded results from [PR #9's correction evidence](docs/evidence/rules001/pr9/qualification.json), not a new test run. Managed Chromium blocked actual `file://` navigation, so standalone qualification used a local HTTP load followed by network isolation. Physical controller, display, speaker and owner playtest acceptance remain separate gates. The simulation uses JavaScript floating point; verification establishes reproducibility in the tested runtime, not universal cross-browser equivalence.

Read the [verification record](docs/VERIFICATION.md) and [Beyond qualification commands](docs/BEYOND_HIGH_SCORE.md) for the full workload and remaining checks.

## Roadmap · The Lost Arcade Collection

The published Virtual Arcade Cabinet is followed by The Eight Machines candidate and these proposed releases:

| Version | Mission | Scope |
| --- | --- | --- |
| v0.5.0 | E8-MULTI-001 · Multiball Madness | Physical locks, multiball collisions and releases |
| v0.6.0 | E8-CABINET-001 · The Virtual Arcade Cabinet | Cabinet options, 2.5D rendering and hardware characterisation |
| v0.7.0 | E8-TABLES-001 · The Eight Machines | Seven additional hand-tuned tables |
| v0.8.0 | E8-REPLAY-001 · Replay Theatre & Championships | Frame stepping, trajectory inspection and championship progression |
| v0.9.0 | E8-FOUNDRY-001 · The Table Foundry | Custom table creation and creator interoperability |
| v1.0.0 | The Lost Arcade Collection | Eight-machine collection and release qualification |

Multiball is isolated from the v0.4.0 rules and replay identities. See the [full roadmap](ROADMAP.md).

## Deployment and licence

GitHub Pages currently publishes the repository root on the main branch. Accepted changes use relative paths at [the public cabinet](https://qsolkcb.github.io/E8-Pinball/). After publication, the [single-file edition](https://qsolkcb.github.io/E8-Pinball/dist/e8-pinball.html) can be saved for disconnected play. The optional Actions template remains in .github/pages.yml.

Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), [architecture](docs/ARCHITECTURE.md), [physics](docs/PHYSICS.md), [table format](docs/TABLE_FORMAT.md), [E8 mathematics](docs/E8_MATHEMATICS.md) and the [release roadmap](ROADMAP.md).
