# E8-REPLAY-001 — Replay Theatre & Championships

Baseline: v0.7.0, 7f1f677e07eb0aec58741e9b581027e574596f2e.

## Theatre

Import a saved schema-1–5 JSON recording (8 MiB, one hour maximum) or watch the most recent completed game. The original validator checks identity and input transitions. A bounded 600-tick batch advances the original simulation kernel; no frames are exposed until final score(s) and digest verify. Checkpoints preserve aliases and numeric values every 600 ticks; seek reconstructs at most 599 ticks from a checkpoint (or advances a nearby cursor). The transport is silent and independent of game input, ranking storage and live cabinet state. Frame stepping means one fixed 120 Hz simulation tick, not one monitor refresh. Speeds .25/.5/1/2/4× are presentation rates. Paused trajectory inspection reconstructs up to 120 prior ticks with per-player and per-ball identities, coordinates, height, layer and velocity; no line is joined across absent balls, player handoffs or layer transitions. Legacy schema 1 uses the historical mechanical table, a reference screenprint, and no later elevated guide. Browser visibility/blur pauses playback; closing discards the cursor.

## Championship

Eight rounds in catalogue order. Beyond Solo only, seed 1, Arcade or Precision fixed for the entire tour. Each round requires an independently verified completed game, not a partial replay, duel, wrong table or wrong profile. Round points are floor(score/100) capped at 1,000. Medal thresholds: Bronze 25,000; Silver 50,000; Gold 100,000; otherwise Finisher. Raw score is also summed. Maximum 8,000 points. Completion of a round unlocks the next machine regardless of score. No network leaderboard or claim of authorship: the digest checks deterministic divergence, not authenticity.

The panel can launch the correct next round using the ordinary cabinet. Submit the last finished game explicitly or import its receipt. Normal live games still write their ordinary rankings; replay and championship imports never do. The tour stores a separate JSON document (4 MiB maximum, eight original receipts) and re-verifies all rounds on load/import/append in bounded batches. Closing cancels pending admission, retaining the previously verified document. Local storage failure leaves the session usable; export is explicit. One local tour per browser origin, no multi-tab synchronization or automatic competitive identity. New/import replacement requires confirmation if completed rounds exist. An over-limit game cannot be admitted.

## Qualification

Run `node --test tests/*.test.mjs`, `node scripts/offline.mjs`, `git diff --exit-code -- dist/e8-pinball.html` and `node scripts/browser.mjs`. Verify all historical fixtures, arbitrary forward/back seeks, multiball aliases, duel handoffs, tampered and partial receipts, championship order and persistence. Owner acceptance: play and export all eight rounds, reload/import the tour, inspect replay trails and frame stepping on desktop and touch. Native and device results must be recorded separately.

## Executed adapter evidence

[Adapter evidence](evidence/replay001/adapter.json) and [the championship used in that run](https://github.com/QSOLKCB/E8-Pinball/blob/b628785fd61e33796cd9efc7d96f6d9abace444a/tests/fixtures/championship-complete.json). Six focused regression bodies passed: seven historical fixtures, all seven new tables in all four rules modes plus the original duel, arbitrary seeks, multiball identities, invalid receipts, full ordered championship and isolated storage. The public-input Arcade championship witness contains eight completed rounds, 221,350 score and 2,211/8,000 points. All results were reconstructed using released simulation kernels in an isolated V8 adapter, not native Node or Chromium. Standalone: 55 modules, 591,127 bytes. Browser contract syntax checked only.

## Native verification

The original Copper & Paula and Beyond the Lattice recordings finished with the same scores and tick counts in Node 24.22.3 and Chromium 156.0.8078.79. The runtimes produced slightly different flipper tip and ball coordinates, which changed the final state digests. Replay verification requires an exact digest. For a recording rejected on another runtime, try the runtime that recorded it.

The [current championship fixture](../tests/fixtures/championship-complete.json) uses new recordings for those two rounds. Both hold the left flipper throughout play and charge the plunger for 20 ticks per launch. The other six recordings come from the original tour. The eight verified games total 28,872 ticks, 221,475 score and 2,213 championship points.

All 132 native Node tests passed. The standalone build contains 55 modules and is 591,226 bytes (SHA-256 `35ef9328fe0a03cb3f763adbd548716c936ab058c215b20f9bb71b75398cb2af`).

Headless Chromium passed the hosted and disconnected standalone browser suite. Both editions verified the multiball replay at tick 2,272 (digest `9a4af9c3`) and imported and exported the complete tour with identical standings. The standalone requested one document. The browser blocked direct `file://` navigation by policy, so the harness used `E8_STANDALONE_HTTP=1` to disconnect networking after loading the standalone over loopback HTTP. Direct local-file launch and the owner's desktop and touch playtest remain open. [Browser results](evidence/replay001/chromium-http.json)
