# Upstream integration

The target began with README.md and its Apache-2.0 licence at `0bb2d991618ce16fe423155f0694eb4003c8737d`. The engine receipt records the SHA-256 of each donor file and its Git blob. Copied modules preserve the tagged bytes. Modified source carries a local attribution and an entry in the receipt. [Engine receipt](../vendor/ENGINE_PIN.json)

## Games2

The Orbital Pinball cartridge on Games2 main was inspected at `d14e1510f932ac481d14dce8ed1e7f0d5be3b41c`. The original includes a 120 Hz world with three substeps, circle–capsule projection, contact-point flipper velocity, powered bumper contacts, a shooter lane, finite early save, charge-banded skill shot and timed nudge. Its tests cover every launch strength, one-shot saving, moving flippers, deterministic repeated games, bounded synthesis voices and persistence failures. Those upstream test files passed locally. [Pinned cartridge](https://github.com/QSOLKCB/Games2/tree/d14e1510f932ac481d14dce8ed1e7f0d5be3b41c/pinball)

Sources inspected included the cartridge README, contributor notes, tests, `src/world.js`, `view.js`, `app.js`, `synth.js`, `record.js`, `offline.js` and the package and verification scripts. Geometry Machine adapts the contact/serve model, per-source input ownership, quick-tap retention and bounded voice cleanup. Its own pipeline embeds the relative ES module graph for direct offline execution. Games2 uses a verified, service-worker-installed package. Its existing artwork, score and Asterion theme remain with the donor cartridge.

## VANILLAJS

GitHub's latest published release returned v3.5.0, with both draft and prerelease flags false. The tag resolves to `9d95d74b355ec17add32db0b55f0f71130f9c004`. The Games2 cartridge's v3.1.0 pin for `modules/time/index.js` and the v3.5.0 module have the same Git blob, `60c1532aaaac36beceb3e81f1a935c59478976b2`. Tagged upstream tests for time, gamepad and chip-audio were executed in a separate archive checkout. [Stable release](https://github.com/QSOLKCB/VANILLAJS/releases/tag/v3.5.0) · [Pinned modules](https://github.com/QSOLKCB/VANILLAJS/tree/9d95d74b355ec17add32db0b55f0f71130f9c004/modules)

| Source module | Verified interface and application |
| --- | --- |
| time | `FixedClock.advance(seconds, update)` delivers bounded fixed ticks with a carry. `setPaused` clears timing debt. |
| gamepad | `defaultGamepadProfile` validates configurable button indices. `createGamepadMapper(profile).read(sample)` reads a supplied sample. The cabinet polls standard-mapped controllers, detects edges and owns cancellation. The upstream adapter derives from SubHunt v0.1.0. |
| chip-audio | `makeChipWave` creates local Int8 PCM. `createChipAudio` renders four channels to 48 kHz interleaved Int16 stereo with sample-indexed ADSR, Paula period playback and optional approximate filtering. The polish pass supplies the original pattern and Web Audio output. |
| math / geometry | `seededRandom`, vector and quaternion operations, `StaticAABBIndex` and frustum classification support other workloads. The pinball game uses small exact integer arrays for roots. Its v0.1 cabinet adapted the Games2 solver. Mechanical Precision adds a game-owned swept-capsule solver, bat actuation and spin. |
| collision / trajectory | `castSegment`, `sweepAABB`, `createTrajectoryWorld` and `stepTrajectory` serve box/trajectory applications. Moving flipper capsule contacts belong to the table simulation. |
| input | `Actions` and `attachKeyboard` cover generic bindings. The cabinet tracks multiple simultaneous key and pointer owners for one flipper, latches fast taps and cancels a charged plunger on focus loss. |
| blit / copper / sprite2d | `BitplaneSurface`, `CopperDisplay` and `generateSprite` offer bounded pixel pipelines. This cabinet uses native Canvas 2D, which accommodates continuous flipper rotation and painted geometry. |
| replay-audit / integer-replay | `sealReplayReceipt` and `verifyIntegerReplay` serve their upstream formats. Geometry Machine's replay records a single-ball floating-point world and the game-owned tick input mask. |
| creator-interop | `createCreatorProject`, `sealCreatorPackage` and `openCreatorPackage` support engine creator projects. The local table schema is documented independently. |
| render-packing | `BoxVertexStream` packs bounded box vertex data for 3D rendering. The static cabinet uses 2D geometry. |

The Git references above identify inspected sources. The game imports only the local leaf modules named in the receipt. Full upstream notices and licences accompany the sources. [VANILLAJS SubHunt integration](https://github.com/QSOLKCB/VANILLAJS/blob/9d95d74b355ec17add32db0b55f0f71130f9c004/docs/SUBHUNT_INTEGRATION.md)

## Mechanical Precision inspection

The published E8-Pinball v0.1.0 tag and the starting main ref both resolved to d27d88ff054b9ae8f2a7465236887e125cfdd2da. Games2 main still pointed to the inspected d14e1510f932ac481d14dce8ed1e7f0d5be3b41c cartridge. VANILLAJS v3.5.0 at 9d95d74b355ec17add32db0b55f0f71130f9c004 remained the latest published release. Its `sweepAABB` and `castSegment` operate on box colliders; its `stepTrajectory` uses an independent trajectory world. Geometry Machine shares its own finite capsule and bat contacts between the cabinet and diagnostics. `BitplaneSurface` and `CopperDisplay` were inspected for rendering. The existing cached canvas lets the table draw continuous slopes, ball shadows and mechanical geometry with its original artwork.

OPT was inspected at 2e521bba0f10f84046a59dfd5c3daee31b37d697. Its OPT-PARETO-001 and OPT-HYBRID-001 descriptions motivate rejecting failed configurations before comparing measured alternatives, using separate analytical oracles, and retaining the workloads that exposed defects. The investigation uses these techniques directly. No OPT source or additional runtime engine modules were imported. [Pinned OPT method](https://github.com/QSOLKCB/OPT/blob/2e521bba0f10f84046a59dfd5c3daee31b37d697/optimizations/OPT-PARETO-001-bounded-pareto-frontier.md)

On 29 November 2026 the VANILLAJS main ref resolved to `3a825cfb1b4eb674e299a6ae4f0fbecb47dbdfff`, twelve commits after the v3.5.0 tag. All three imported module directories had identical bytes at the two refs. The E8-Pinball receipt continues to identify the tagged release. The Mechanical Precision audit matched all 20 source records (including SubHunt provenance) to their immutable Git blobs and SHA-256 hashes, and matched all verbatim local copies to their donor bytes. Direct test execution under Node v22.18.0 passed all ten Games2 cartridge cases and all 22 tagged VANILLAJS time, gamepad and chip-audio cases. [Inspected VANILLAJS main revision](https://github.com/QSOLKCB/VANILLAJS/commit/3a825cfb1b4eb674e299a6ae4f0fbecb47dbdfff)
