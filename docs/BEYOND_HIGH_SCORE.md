# E8-RULES-001 · Beyond the High Score

Candidate base: e483a98e81a9f8898166e91d5635c661141d6fd2 (Vector Rush).

## Rules card

A chain uses distinct numbered dimensions, a completed upper orbit, and a completed Gosset Return (ten possible shots). The first shot opens a six-second rolling window. Each previously unseen shot extends it and pays 200 × (chain length − 1), up to 1,800 for shot ten. A duplicate does not award, extend or restart an active chain. Expiry clears the chain.

| Stage | Objective | Time from first qualifying shot | Completion |
| --- | --- | --- | --- |
| Dimension Relay | Three distinct numbered targets | 18 s | 3,000 |
| Vector Circuit | Upper orbit and Gosset Return, either order | 25 s | 5,000 |
| Root Storm · Wizard I | Four distinct numbered targets | 25 s | 7,500, plus 750 per new target |
| Gosset Finale · Wizard II | Upper orbit and Gosset Return, either order | 30 s | 15,000 |

The next stage becomes ready after completion; the same shot is not reused for the next stage. Only a Gosset Return whose physical completion latch is eligible qualifies for chains or challenges; a disqualified wire exit earns no campaign credit. A failed stage can be retried. Completing the finale increments the wizard cycle and returns to Dimension Relay. All deadlines are inclusive fixed ticks. Tilt, ball save or actual drain clears unfinished objectives and the chain; completed stages survive. Drain/tilt/save events suppress campaign awards on that tick, even if a base shot was logged. The base score ledger still applies independently.

## Match protocol

Both players use the same profile and seed, with independent physical, scoring and campaign state. Exactly one player advances per match tick. Real drains alternate turns; ball saves do not. Each player has three balls. The cabinet waits for explicit handoff confirmation and neutralizes the outgoing flippers and first incoming input sample. Fresh controls held after confirmation take effect on the second incoming tick. The match engine and recorder enforce the neutral first tick; playback rejects a non-neutral first tick. Paused and handoff time does not count. The final summary shows both scores and winner or tie. Duel rankings record both individual scores, in a separate mode/profile category. Classic retains the earlier score keys; Web Locks serialize supported same-origin ranking writes.

Schema 3 binds the rules identity, profile-specific revision, unchanged physics solver, seed, player count, aggregate input stream, ordered scores and full match digest. Historical schema 1/2 verifiers and physical kernels are unchanged. No server, runtime package or upstream pin change is required.

## Audio

Eleven new original stereo 48 kHz signed-16 PCM chip phrases use the pinned VANILLAJS SID-style envelope/Paula-style mixer. They enter the existing bounded strike bus and obey Effects mute, master volume, voice ownership and teardown. Steel style uses existing steel reward voices. Handoffs admit the outgoing drain and earned bonus exactly once and let their tails finish while waiting; match-ending music plays only after both players finish. Adaptive soundtrack may choose the existing High Score or Lattice phrase at the normal pattern boundary. Old score PCM and Foundry exports are unchanged.

## Verification

```sh
node --test tests/*.test.mjs
node tests/match-stress.mjs 1000
node --expose-gc tests/core-stress.mjs 1000
E8_FLIPPER_PROFILE=arcade node --expose-gc tests/core-stress.mjs 1000
E8_FLIPPER_PROFILE=arcade node tests/mechanics-stress.mjs 1000
E8_FLIPPER_PROFILE=arcade node tests/route-endurance.mjs 1000
node tests/arcade-shots.mjs > /tmp/e8-arcade-shot-map.json
node scripts/offline.mjs
git diff --exit-code -- dist/e8-pinball.html
node scripts/browser.mjs
E8_REPLAY_MATRIX=/tmp/e8-replay-matrix.json node scripts/browser.mjs
```

See docs/VERIFICATION.md for the pre-existing audio, renderer and mechanical workloads. The new browser contract completes a hosted and disconnected duel, verifies ordered scores and exact receipt identity, checks stalled handoff time and rejects held input/rules changes at handoff. Owner acceptance: play both rules modes and profiles, finish each wizard, alternate actual controller/keyboard turns, verify a downloaded duel receipt, and audition reward balance. No release or merge without owner approval.

The browser contract also checks a trusted fresh Space press immediately after Enter confirmation, outgoing drain/bonus cue admission, unequal labeled scores and the winner, both Duel/Arcade ranking entries, unchanged rankings in all other categories, and 375 × 568 touch-control bounds in all three modes before and during play. Hosted and standalone comparisons include every receipt field and input transition.

On managed Chromium installations that block `file://` navigation, `E8_STANDALONE_HTTP=1 node scripts/browser.mjs` loads the same standalone HTML from the local test server and disconnects networking after each document load. Evidence records `standaloneTransport: "http"`; this qualifies the self-contained build while disconnected, but does not qualify file-scheme navigation. The default command still exercises an actual disconnected local file.

PR #9 correction evidence: [qualification and tested source blobs](evidence/rules001/pr9/qualification.json). Native Node passed 104 regressions, 1,000 matches (5,729,916 ticks simulated and replayed, 2,500 neutral handoffs) and 1,000 audio lifecycle trials. Headless Chromium passed the strengthened hosted and disconnected HTTP standalone contracts with identical complete duel receipts: scores `[48475,14150]`, 7,969 ticks, digest `41f1d633`. The 12-case audio/replay matrix passed. Two standalone builds matched at 464,445 bytes. Raw results and the initial regressions are retained beside the qualification record. File-scheme and physical-device acceptance remain open as described above.
