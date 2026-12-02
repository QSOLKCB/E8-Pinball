# E8-MULTI-001 — Multiball Madness

Candidate baseline: 6a3d2d24c152de7abbbf66e140596f802c6a62a6 (v0.4.0 era).

## Operator rules

- Select Multiball Madness, a separate solo rules mode, using either Arcade or Precision. Beyond remains the default and unchanged.
- Two distinct numbered dimension hits arm the two outer rollover scoops. Enter either physical capture circle (radius 12 table units) with the live field ball to lock it for 500 points. A captive ball is transferred into a visible isolated holding trough. A replacement is served without using a stock ball.
- Hit two distinct dimensions again and capture the second ball. Launch the third from the spring plunger to release both captive balls, with fixed release positions and velocities. Start award: 1,000.
- During multiball, completed orbits pay an additional 2,500 and eligible Gosset Returns pay an additional 5,000. Tilt suppresses jackpots. When one or zero live balls remain the jackpot mode ends. Another cycle may be earned from the remaining live ball.
- Individual drains remove a ball but never settle the stock while another live ball remains. On the last drain, the original ball-save and three-ball stock rules apply; unfinished locks are cleared. Lock launches do not refresh the save timer. Tilt affects all live balls.
- Multiball has isolated Arcade and Precision rankings. It does not combine the Beyond campaign or duel with simultaneous balls.

## Physics contract

120 Hz, three fixed substeps, three slots maximum, stable insertion order. Per-ball shooter, rollover and orbit latches; shared target/bumper/sling cooldowns, scoring, stock, tilt and physical flipper motion. Ground pairs receive equal-mass normal impulses with restitution 0.90 and symmetric positional correction, never an attractive impulse. Pair contacts are discrete substep overlaps, not swept ball-to-ball CCD; no ball spin exchange. The elevated route admits one live ball at a time and is isolated from ground collisions. Captive balls are excluded from the live solver. Existing single-ball integration order is retained. This is a bounded arcade model, not a general rigid-body solver.

All balls are drawn; the existing bounded sound bus uses existing reward and contact assets. Continuous rolling audio follows the primary ball, not three independent rolling buses.

## Qualification

```sh
node --test tests/*.test.mjs
node tests/multiball-stress.mjs 1000
node tests/match-stress.mjs 1000
node --expose-gc tests/core-stress.mjs 1000
node scripts/offline.mjs
git diff --exit-code -- dist/e8-pinball.html
node scripts/browser.mjs
```

Owner acceptance: complete a three-ball release using only ordinary controls, exercise both flipper profiles, verify a saved multiball receipt, confirm isolated rankings, audition simultaneous collisions and jackpots, and test hosted plus disconnected file play. Record seeded public-input witnesses, native endurance results and any counterexamples before tagging. Synthetic controlled starts exercise otherwise rare branches but are not proof of ordinary shot reachability. No new dependencies or vendor pins.

## Recorded adapter evidence

[Focused cases and seeded workload](evidence/multi001/adapter-stress.json): all five committed focused cases passed in the V8 adapter. 64 games, 37 reached game over within the 24,000-tick cap (27 bounded partial runs), 1,117,451 simulated and replayed ticks, 471 locks, 203 multiball starts, 1,074 jackpots and 2,009 qualifying ball-to-ball impacts. All receipts reconstructed. These are not native Node or browser results.

[First public-input three-ball release](../tests/fixtures/multiball-release.json): seed 1, Precision, 2,272 ticks, 14,750 points, digest `9a4af9c3`. [Completed public-input witness](../tests/fixtures/multiball-complete.json): seed 2, Arcade, 6,949 ticks, 124,725 points, digest `900bbaef`, one start, three jackpots and 14 qualifying impacts. Neither witness injects physical state or scoring events.

The browser contract drives the release witness through the real keyboard input path, checks three live balls and the HUD, verifies the completed witness in the browser, and compares hosted and disconnected standalone readings. It also includes Multiball in the short portrait control test. These native contracts are authored, not executed in the connector environment.
