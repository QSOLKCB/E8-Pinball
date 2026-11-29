# E8 PINBALL — The Lost Arcade Collection

*Eight dimensions. One steel ball. Infinite possibilities.*

A lost 1996 arcade cabinet, imagined by QSOL-IMC. **The Geometry Machine** is the first of eight proposed original machines. Shoot the side targets to light the dimension bank, collect roots and open the upper orbit for a Gosset jackpot. One early ball save gives you a second chance. The other seven cabinets appear in the collection menu as future machines.

![The ball crossing the chrome Gosset Return after a timed right-flipper shot](docs/evidence/phys002/gosset-return.png)

## Play

Open [the standalone cabinet](dist/e8-pinball.html) from a downloaded checkout in a current browser. The file includes the table, artwork, music, runtime and notices. Rebuild it with the following command.

```sh
node scripts/offline.mjs
# Open dist/e8-pinball.html in your browser, including while disconnected.
```

For local development, run `uv run --no-project python -m http.server 3000 --bind 127.0.0.1` from the checkout, then open `http://127.0.0.1:3000/`. A locally installed Python 3 can serve the same files. No install step, runtime packages, remote assets or account are required.

| Action | Keyboard |
| --- | --- |
| Start | Enter, or press a play control in attract mode |
| Flip left / right | Left / Right Shift, A / D, or left / right arrow |
| Plunge | Hold Space, release to launch. The skill band runs from 42% through 62%. |
| Nudge | Z left, X or N right |
| Pause / resume | P or Escape |

Touch controls sit below the table on small screens. Standard gamepads use the shoulder buttons for flippers and A for the plunger. See [controls](docs/CONTROLS.md).

## Audio foundation candidate

Select a named four-channel arrangement or classic Eightfold in the cabinet soundtrack menu. Effects and music have independent switches. Mechanical cues follow the actual event ledger. The rest of the cabinet uses the accepted Mechanical Precision table. [Tracker and instruments](docs/TRACKER.md) · [Foundation audit](docs/AUDIO_AUDIT.md)

## Mechanical Precision

Aim at the brass **Weyl Ascent** just above the right flipper. A strong shot climbs to the crest, scores 1,000 points and rides the **Gosset Return** to the left inlane. A weak shot rolls back. After a return, shoot the opposite bank or orbit within six seconds for a Symmetry Circuit. The cabinet then names the next target for a Precision Bonus. [Ramp mechanics and awards](docs/RAMP_MECHANICS.md)

Open **Physics lab** in the cabinet menu to run repeatable bench experiments against the production solver, step one tick, inspect contacts and export measurements. The **High scores** menu includes a local replay verifier for both the accepted v0.1.0 cabinet and the new physics configuration. [Laboratory guide](docs/PHYSICS_LAB.md) · [Replay compatibility](docs/REPLAY_COMPATIBILITY.md)

## Inside the machine

- One three-ball table with a spring plunger, moving flippers, three powered bumpers, two slings, side targets, return lanes, rollovers and an upper orbit.
- Integer enumeration of all 240 scaled E8 roots. Gameplay assigns them as collectibles. Each newly lit dimension builds a ball-end bonus. Mirrored and ascending shots award extra points.
- A painted playfield, original amber matrix numerals, mechanical animation and a silent attract game. The four-channel tracker piece *Eightfold* accompanies the ball, with separate music, effects and master volume controls.
- Bounded 120 Hz simulation, tick-indexed input recording, a game-over scorecard and a downloadable replay receipt. High scores persist in the local browser when storage is available.
- The simulation and input build on Games2's Orbital Pinball. The vendored VANILLAJS clock is byte-identical to its predecessor in that cabinet. The receipt includes the exact revisions, original paths, hashes and licences. [Upstream inspection](docs/UPSTREAM.md) · [Engine receipt](vendor/ENGINE_PIN.json)

## Verify

Use Node 22 or later. The browser harness drives a temporary local Chrome profile through DevTools pipes. Set `CHROME` to a compatible Chromium executable if needed.

```sh
node --test tests/*.test.mjs
node --expose-gc tests/core-stress.mjs 1000
node tests/route-endurance.mjs 1000
node tests/mechanics-stress.mjs 1000
node scripts/offline.mjs
node scripts/browser.mjs
node scripts/replay.mjs path/to/e8-geometry-replay.json
```

Read the [verification record](docs/VERIFICATION.md) for workloads, measured results and outstanding hardware checks. The simulation uses JavaScript floating point. Replay verification covers the tested runtime.

## Deployment and licence

GitHub Pages currently publishes the repository root on the main branch. Accepted changes use relative paths at [the public cabinet](https://qsolkcb.github.io/E8-Pinball/). After publication, the [single-file edition](https://qsolkcb.github.io/E8-Pinball/dist/e8-pinball.html) can be saved for disconnected play. The optional Actions template remains in .github/pages.yml.

Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), [architecture](docs/ARCHITECTURE.md), [physics](docs/PHYSICS.md), [table format](docs/TABLE_FORMAT.md), [E8 mathematics](docs/E8_MATHEMATICS.md) and the [release roadmap](ROADMAP.md).
