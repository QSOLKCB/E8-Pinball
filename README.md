# E8 PINBALL — THE LOST ARCADE COLLECTION

*Eight dimensions. One steel ball. Infinite possibilities.*

**No subscriptions. No microtransactions. No additional runtime dependencies. Just pinball.**

A lost 1996 arcade cabinet, imagined by QSOL-IMC. What began as a single E8-inspired mechanical pinball experiment is now a complete collection of eight original machines, with physically distinct hardware, deterministic simulation, original chip music, local competition, a physics laboratory and a custom-table creation environment.

**[▶ Play the arcade](https://qsolkcb.github.io/E8-Pinball/)** · **[v1.0.0 — Latest release](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v1.0.0)** · [Standalone offline cabinet](https://qsolkcb.github.io/E8-Pinball/dist/e8-pinball.html) · [Changelog](CHANGELOG.md) · [Apache-2.0](LICENSE)

**v1.0.0 is published.** The original development roadmap is complete. The release consolidates the eight-machine collection and its creator tools without changing the released mechanical or recording identities.

![E8 Pinball v1.0.0 — the ball crossing the Gosset Return](docs/screenshots/gosset-return-v1.0.0.png)

## The collection at a glance

| Machines | Game modes | Mechanical profiles | Local ranking categories |
| :---: | :---: | :---: | :---: |
| **8** | **4** | **2** | **64** |

- Fixed-step 120 Hz mechanical simulation, with three physics substeps.
- Physical ramps and wireforms, moving flippers, powered bumpers, ball locks and multiball collisions.
- Original E8-inspired scoring, 240 scaled roots, dimension banks, shot chains and wizard cycles.
- Original four-channel tracker music, mechanical audio, Copper display and Sound Foundry.
- Configurable 2.5D virtual cabinet, Physics Lab and hardware characterisation.
- Deterministic Replay Theatre, eight-machine championships and portable custom-table projects.
- Keyboard, touch and standard gamepad controls; local saves and high scores.
- A single self-contained HTML distribution. No account, remote assets, installation or server is required for offline play.

## Play now

Open the [live cabinet](https://qsolkcb.github.io/E8-Pinball/) in a modern browser, or download [the tagged standalone HTML](https://github.com/QSOLKCB/E8-Pinball/blob/v1.0.0/dist/e8-pinball.html) using GitHub's download control and open the file locally. The standalone includes its artwork, music, runtime and licence notices.

For local development, serve the repository root using Python's standard library:

```sh
uv run --no-project python -m http.server 3000 --bind 127.0.0.1
```

Open `http://127.0.0.1:3000/`. A locally installed Python 3 works equally well. No npm installation is required.

### Controls

| Action | Keyboard |
| --- | --- |
| Start / confirm player handoff | Enter or Start; a play control also starts from attract mode |
| Left flipper | Left Shift, A or Left Arrow |
| Right flipper | Right Shift, D or Right Arrow |
| Plunger | Hold Space, release to launch; skill band 42–62% |
| Nudge left / right | Z / X (or N for right) |
| Pause / resume | P or Escape |

Touch controls sit below the table. Standard gamepads use the shoulder buttons for flippers and A for launch. Choose the machine, rules and mechanical profile before starting. See [full controls](docs/CONTROLS.md).

## The eight machines

Choose **Machines** in the cabinet menu. Each machine has its own surveyed elevated route, ground hardware, mechanical tuning and artwork. The later seven tables share the proven outer enclosure and shooter, not a single interchangeable physical layout.

| Cabinet | Machine | Physical character / objective |
| --- | --- | --- |
| 01 | **The Geometry Machine** | Weyl Ascent, Gosset Return, E8 dimension banks |
| 02 | **Critical Mass** | Central Reactor Lift, five pops, three distinct reactor bumpers |
| 03 | **Circuit Overdrive** | Left Apex Ramp, upper-right flipper, two ascending combinations |
| 04 | **Orbital Relay** | Elevated horseshoe, two central pops, two upper orbits |
| 05 | **The Difference Engine** | Diagonal Gear Train, upper-left flipper, two mirrored pairs |
| 06 | **Copper & Paula** | Curved Copper Bus, four-pop sound bank, three upper rollovers |
| 07 | **The Machine Dreams** | Dream Loop, asymmetric slings, four flippers, two eligible returns |
| 08 | **Beyond the Lattice** | Crossing elevated wire, staggered bats, target/bumper/orbit/return objective |

All eight support four game modes and both mechanical profiles. Auxiliary flippers follow their assigned left/right input. Adaptive music selects from the original catalogue.

[Physical layouts, mechanical objectives and qualification](docs/EIGHT_MACHINES.md)

## Game modes

| Mode | Rules |
| --- | --- |
| **Vector Rush · Classic** | Original pinball scoring, dimension banks, orbits and eligible elevated returns. |
| **Beyond · Solo** | Three-ball wizard campaign with escalating distinct-shot chains. Default rules mode. |
| **Beyond · 2 players** | Local alternating three-ball games, independent scores and campaign progress, winner/tie summary. |
| **Multiball Madness** | Physical capture locks, replacement balls, third-ball release and multiball jackpots. |

**Arcade** provides faster flipper rise and return; **Precision** preserves the original response. The 64 table/mode/profile ranking categories remain isolated. Scores are local and replay verification never publishes them.

### Beyond the High Score

Link distinct dimension targets, upper orbits and eligible returns within the six-second chain window. Duplicates neither award a chain bonus nor extend the window.

| Campaign stage | Objective | Deadline | Completion award |
| --- | --- | ---: | ---: |
| Dimension Relay | Three distinct targets | 18 s | 3,000 |
| Vector Circuit | Upper orbit and eligible return | 25 s | 5,000 |
| Root Storm · Wizard I | Four distinct targets | 25 s | 7,500 + 750 per new target |
| Gosset Finale · Wizard II | Upper orbit and eligible return | 30 s | 15,000 |

Deadlines use simulation ticks, not wall-clock time. Tilt, saves and drains clear unfinished objectives while preserving completed stages. Local two-player matches hand control over only on a real drain; a saved ball stays with its owner.

[Campaign rules](docs/BEYOND_HIGH_SCORE.md) · [Multiball mechanics](docs/MULTIBALL.md) · [Arcade flipper profile](docs/ARCADE_POLISH.md)

## Replay Theatre & Championships

**Replay Theatre** reconstructs verified schema-1–5 recordings without changing live gameplay or rankings. Play silently at 0.25×–4×, pause, step one simulation tick at a time, seek the timeline and inspect ball coordinates, elevation, velocities, input masks, digests and one-second trajectory trails. Legacy schema 1 uses its original mechanical layout.

**Championships** provides an ordered tour of all eight machines under Beyond Solo, with a fixed seed and mechanical profile. Each completed game earns a maximum of 1,000 championship points, for a total ceiling of 8,000. Progress is derived from verified receipts, can be saved locally and exported as portable JSON.

[Replay Theatre & championship format](docs/REPLAY_THEATRE.md) · [Historical replay compatibility](docs/REPLAY_COMPATIBILITY.md) · [Complete championship witness](tests/fixtures/championship-complete.json)

## The Table Foundry

Create a custom pinball machine from any of the eight templates. Select and reposition geometry handles, enter exact coordinates, add guide rails, bumpers or auxiliary flippers, and edit materials, elevated route nodes and colour themes in the full portable JSON definition.

Validate and apply the project before testing it. **Reset to template** restores the selected source; replacing edited projects requires confirmation. Custom practice runs silently using the production mechanical kernel, with independent verifiable receipts and no official ranking or championship admission.

| Creator contract | Format / limit |
| --- | --- |
| Table project | `e8-table-project`, schema 1; 128 KiB |
| Practice recording | `e8-foundry-practice`, schema 1; 2 MiB |
| Editable guide rails | 0–80 |
| Bumpers / flippers | 2–5 / 2–4 |
| Elevated route nodes | 6–48 |
| Practice duration | Up to 72,000 ticks (10 minutes) |

External creator tools can use the dependency-free command-line interface:

```sh
node scripts/table-foundry.mjs template orbital-relay > my-table.json
node scripts/table-foundry.mjs validate my-table.json
node scripts/table-foundry.mjs normalize my-table.json > normalized.json
node scripts/table-foundry.mjs verify-practice tests/fixtures/foundry-practice.json
```

Structural validation does not prove arbitrary custom layouts playable. The protected outer cabinet footprint and shooter remain fixed. Custom multiball and Replay Theatre playback of custom receipts are not part of this release.

[Creator documentation](docs/TABLE_FOUNDRY.md) · [JSON Schema](schemas/e8-table-project.schema.json) · [Example custom project](tests/fixtures/foundry-project.json) · [Practice witness](tests/fixtures/foundry-practice.json)

## Copper, Paula & Steel

Original tracker arrangements and electromechanical sounds use the pinned VANILLAJS audio kernels. Choose Adaptive, Vector Rush or another soundtrack; music and effects have independent mute controls and share a master volume. The Copper channel monitor displays four music lanes and a separate contact relay.

**Sound Foundry** provides four workbenches: edit an instrument, write a tracker cell, compare mechanical material sounds or audition one of the 240 E8 roots. Export compositions, stereo WAV and PCM verification receipts.

![Sound Foundry editing a four-channel tracker pattern](docs/evidence/audio002/foundry.png)

[Tracker and music catalogue](docs/TRACKER.md) · [Sound Foundry formats](docs/SOUND_FOUNDRY.md) · [Audio engine](docs/AUDIO_ENGINE.md)

## The virtual cabinet & Physics Lab

**Cabinet** offers Original, Showroom, Tournament and Compact presets, flat/inclined/deep perspectives, trim, glass, lighting and two backing resolutions. These are presentation options, not mechanical changes. The hardware panel measures bounded browser callback intervals and CPU draw-submission costs, observes supported inputs and exports a local JSON hardware receipt.

**Physics lab** runs reproducible bench experiments against the production solver. Step individual ticks, inspect contacts, compare launch strengths and investigate elevated ascent, rollback and return.

[Virtual Arcade Cabinet](docs/VIRTUAL_CABINET.md) · [Physics Lab](docs/PHYSICS_LAB.md) · [Ramp mechanics](docs/RAMP_MECHANICS.md) · [E8 mathematics](docs/E8_MATHEMATICS.md)

## v1.0.0 native release qualification

**23/23 automated stages passed · 139/139 native regression tests passed.**

The full native run used Node.js 22.18.0 and Chrome 158.0.8127.36 on an AMD Ryzen 9 5950X under Linux, with SwiftShader software rendering. Its exact tested source was `651e740823cc5d94ad9175481cc01cb3f096f3fb`. Only evidence/documentation changed between that commit and the published release.

| Qualification | Recorded result |
| --- | ---: |
| Complete table/mode/profile matrix | 64/64 completed |
| Physical three-ball activation | 16/16 table/profile pairs |
| Precision / Arcade seeded games | 1,000 each |
| Match endurance | 1,000 matches |
| Multiball endurance | 756 completed / 1,000 attempts |
| Collection endurance | 839 completed / 1,000 attempts |
| Tracker / mechanical audio / lifecycle workloads | 1,000 trials each |
| Simulated ticks across seven gameplay workloads | 43,196,018 |
| Independently reconstructed ticks | 43,196,018 |
| **Combined simulation and reconstruction ticks** | **86,392,036** |
| Same-runtime replay divergences in those workloads | **0** |
| Browser replay matrix | 12/12 configurations |
| Hosted and disconnected direct-file browser suites | Passed |
| Internal indexed evidence checksums | 48/48 matched |

Bounded partial endurance runs are retained and verified, not counted as completed games.

### Sustained performance

| Measurement | Native observation |
| --- | ---: |
| Sustained duration | 120.0118 s |
| Sustained callbacks | 7,201 |
| Mean sustained cadence | 60.0024 FPS |
| Sustained callback interval p95 | 16.80 ms |
| Maximum sustained callback interval | 16.80 ms |
| Separate cached-render draw submission p95 | 0.20 ms |
| Sustained dropped / stolen / late audio cues | 0 / 0 / 0 |

These measurements describe the tested browser's callback cadence and CPU draw submission, not physical display latency or GPU completion.

### Offline distribution and replay identity

The hosted and disconnected file editions reproduced the same 28,675-point game with digest `1ccd6c8b`, the same duel digest `41f1d633` and the same Foundry practice digest `ece12990`. The disconnected edition requested one local document.

The 634,213-byte standalone includes 58 embedded ES modules. Two native byte comparisons matched the committed package. All 64 protected runtime/vendor blobs are unchanged from v0.9.0.

Standalone SHA-256:

```text
bd7eecd1e3096b2c37d1caf142440022ba07241135eb4f75485a90b6dfdb1d24
```

[Native qualification summary](docs/evidence/v100/native/README.md) · [Evidence checksums](docs/evidence/v100/native/SHA256SUMS) · [Release qualification](docs/RELEASE_QUALIFICATION.md) · [Verification history](docs/VERIFICATION.md)

The [original native qualification archive](docs/evidence/v100/native/e8-v100-qualification.tar.gz), its hash and all internal checksums are preserved on main. The archive was added after the v1.0.0 tag and does not change the qualified runtime. Exact same-runtime replay verification is the contract. Universal bit-identical results across JavaScript runtimes, all possible shot paths, and physical controller, touch or audio acceptance are not established by the automated report.

## Build & verify

Use Node.js 22 or later. No third-party runtime packages need to be installed.

```sh
node --test tests/*.test.mjs
node scripts/offline.mjs --check
node scripts/replay.mjs tests/fixtures/beyond-finale.json
```

To regenerate the standalone:

```sh
node scripts/offline.mjs
```

From a clean exact-commit checkout, run full release qualification with a local Chrome executable and a fresh output directory outside the repository:

```sh
CHROME=google-chrome node scripts/release-qualification.mjs \
  --out /tmp/e8-v100-evidence
```

Use `--smoke` for a preliminary check; smoke mode is not full release qualification. The runner records exact commit/tree identity, commands, logs, exit statuses and SHA-256 checksums. It never merges, tags or authorises a release. See the [qualification contract](docs/RELEASE_QUALIFICATION.md) and [owner acceptance card](docs/OWNER_ACCEPTANCE.md).

## Development history — original roadmap complete

| Version | Milestone |
| --- | --- |
| [v0.1.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.1.0) | The Geometry Machine |
| [v0.2.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.2.0) | Mechanical Precision |
| [v0.3.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.3.0) | Copper, Paula & Steel |
| [v0.3.1](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.3.1) | Vector Rush |
| [v0.4.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.4.0) | Beyond the High Score |
| [v0.5.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.5.0) | Multiball Madness |
| [v0.6.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.6.0) | The Virtual Arcade Cabinet |
| [v0.7.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.7.0) | The Eight Machines |
| [v0.8.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.8.0) | Replay Theatre & Championships |
| [v0.9.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v0.9.0) | The Table Foundry |
| **[v1.0.0](https://github.com/QSOLKCB/E8-Pinball/releases/tag/v1.0.0)** | **THE LOST ARCADE COLLECTION** |

[Full roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Release qualification PR #17](https://github.com/QSOLKCB/E8-Pinball/pull/17)

## Architecture, provenance and licence

The deterministic simulation records public tick-indexed input independently of rendering, browser storage, clocks and audio. The original simulation and input build on Games2's Orbital Pinball; the vendored VANILLAJS clock is byte-identical to its predecessor in that cabinet. Upstream paths, revisions, licence notices and hashes are retained.

[Architecture](docs/ARCHITECTURE.md) · [Physics model](docs/PHYSICS_MODEL.md) · [Table format](docs/TABLE_FORMAT.md) · [Upstream inspection](docs/UPSTREAM.md) · [Pinned engine receipt](vendor/ENGINE_PIN.json)

GitHub Pages publishes the repository root from main using relative paths. The optional deployment template is in [.github/pages.yml](.github/pages.yml).

Licensed under [Apache-2.0](LICENSE). See [NOTICE](NOTICE).

---

**QSOL-IMC — THE LOST ARCADE COLLECTION**

Original mathematics. Original mechanics. Original music.
