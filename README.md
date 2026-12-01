# E8 PINBALL — The Lost Arcade Collection

*Eight dimensions. One steel ball. Infinite possibilities.*

A lost 1996 arcade cabinet, imagined by QSOL-IMC. **The Geometry Machine** is the first of eight proposed original machines. Shoot the side targets to light the dimension bank, collect roots and open the upper orbit for a Gosset jackpot. One early ball save gives you a second chance. The other seven cabinets appear in the collection menu as future machines.

![The ball crossing the chrome Gosset Return after a timed right-flipper shot](docs/evidence/phys002/gosset-return.png)

**[Play E8 Pinball on GitHub Pages](https://qsolkcb.github.io/E8-Pinball/)** · [v0.3.1 release notes](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.3.1)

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

## Beyond the High Score · v0.4.0 candidate

Choose **Game rules** in the scoreboard: Beyond · Solo (default), Beyond · 2 players, or Vector Rush · Classic. In Beyond, link distinct numbered targets, upper-orbit completions and Gosset Returns inside a six-second rolling window for escalating chain rewards. Complete four timed challenges to reach the two wizard modes and repeat the campaign for a new cycle.

Two players take alternating turns, three balls each. A saved ball stays with its owner. The next player explicitly presses Start or Enter after each real drain; their score, dimension bank and campaign progress are independent. Both players use the selected flipper profile. Classic, Beyond solo and duel rankings are separate for each mechanical profile. All prior replay formats remain verifiable.

Eleven original stereo chip reward phrases use the existing VANILLAJS mixer. The campaign display shows the challenge, timer, remaining shots, chain and wizard cycles. See [rules and qualification](docs/BEYOND_HIGH_SCORE.md).

## Arcade polish · v0.3.1

The desktop cabinet fits the available viewport height; use the full-screen control for an unobstructed table. The default Arcade flipper profile accelerates and returns more quickly. Precision retains the original mechanics and its own rankings; choose the profile before starting. Revision 4 Arcade receipts and revision 3 Precision receipts are verified independently.

**Vector Rush · 1988** is an original four-channel arrangement using the pinned VANILLAJS chip-audio engine. The independent Effects style control mixes short synthesized accents into all 31 one-shot mechanical samples or restores the original Steel presentation. Continuous rolling retains the physical sound. Existing saved soundtrack choices are respected; new installations select Vector Rush.

## Copper, Paula & Steel · v0.3.0

Choose a **Soundtrack** beside the cabinet volume. Try *Eightfold: Copper Edition*, or switch to **Adaptive** and shoot the Weyl Ascent. The channel monitor shows the four music lanes and a separate contact relay. Turn off **Reactive lamps** for a stationary display. The cabinet remembers the soundtrack, two mute switches, volume and lamp preference locally.

**Sound Foundry** opens four workbenches. Edit an instrument, write a tracker cell, compare wood and chrome rolling sounds, or choose one of the 240 E8 roots. Export a composition, stereo WAV, or a PCM verification receipt. The same production kernels make the cabinet sounds. [Tracker and music catalogue](docs/TRACKER.md) · [Sound Foundry and formats](docs/SOUND_FOUNDRY.md) · [Owner playtest card](docs/AUDIO_PLAYTEST.md)

![Sound Foundry editing a four-channel tracker pattern](docs/evidence/audio002/foundry.png)

## Mechanical Precision

Aim at the brass **Weyl Ascent** just above the right flipper. A strong shot climbs to the crest, scores 1,000 points and rides the **Gosset Return** to the left inlane. A weak shot rolls back. After a return, shoot the opposite bank or orbit within six seconds for a Symmetry Circuit. The cabinet then names the next target for a Precision Bonus. [Ramp mechanics and awards](docs/RAMP_MECHANICS.md)

Open **Physics lab** in the cabinet menu to run repeatable bench experiments against the production solver, step one tick, inspect contacts and export measurements. The **High scores** menu includes a local replay verifier for v0.1.0, v0.2.0 and v0.3.0 recordings. [Laboratory guide](docs/PHYSICS_LAB.md) · [Replay compatibility](docs/REPLAY_COMPATIBILITY.md)

## Inside the machine

- One three-ball table with a spring plunger, moving flippers, three powered bumpers, two slings, side targets, return lanes, rollovers and an upper orbit.
- Integer enumeration of all 240 scaled E8 roots. Gameplay assigns them as collectibles. Each newly lit dimension builds a ball-end bonus. Mirrored and ascending shots award extra points.
- A painted playfield, original amber matrix numerals, mechanical animation and a silent attract game. The classic four-bar *Eightfold* and six new four-channel arrangements accompany the ball, with independent music and effects switches and a master level.
- Bounded 120 Hz simulation, tick-indexed input recording, a game-over scorecard and a downloadable replay receipt. High scores persist in the local browser when storage is available.
- The simulation and input build on Games2's Orbital Pinball. The vendored VANILLAJS clock is byte-identical to its predecessor in that cabinet. The receipt includes the exact revisions, original paths, hashes and licences. [Upstream inspection](docs/UPSTREAM.md) · [Engine receipt](vendor/ENGINE_PIN.json)

## Verify

Use Node 22 or later. The browser harness drives a temporary local Chrome profile through DevTools pipes. Set `CHROME` to a compatible Chromium executable if needed.

```sh
node --test tests/*.test.mjs
node --expose-gc tests/core-stress.mjs 1000
node tests/route-endurance.mjs 1000
node tests/mechanics-stress.mjs 1000
node --expose-gc tests/tracker-qualification.mjs 1000
node --expose-gc tests/audio-endurance.mjs mechanical 1000
node --expose-gc tests/audio-endurance.mjs lifecycle 1000
node scripts/offline.mjs
node scripts/browser.mjs
node scripts/replay.mjs path/to/e8-geometry-replay.json
```

Read the [verification record](docs/VERIFICATION.md) for workloads, measured results and outstanding hardware checks. The simulation uses JavaScript floating point. Replay verification covers the tested runtime.

## Deployment and licence

GitHub Pages currently publishes the repository root on the main branch. Accepted changes use relative paths at [the public cabinet](https://qsolkcb.github.io/E8-Pinball/). After publication, the [single-file edition](https://qsolkcb.github.io/E8-Pinball/dist/e8-pinball.html) can be saved for disconnected play. The optional Actions template remains in .github/pages.yml.

Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), [architecture](docs/ARCHITECTURE.md), [physics](docs/PHYSICS.md), [table format](docs/TABLE_FORMAT.md), [E8 mathematics](docs/E8_MATHEMATICS.md) and the [release roadmap](ROADMAP.md).
