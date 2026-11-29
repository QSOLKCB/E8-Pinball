# Weyl Ascent and Gosset Return

Aim through the brass mouth at (221, 300). A forward shot climbs to the chrome return above the bumpers. A slow shot loses its uphill speed and comes back through the same opening. The return feeds the left inlane near (71, 385). The laboratory has separate controls for ramp launch speed and wireform observation.

## Coordinates and transitions

Table units and 120 Hz tick units match the flat playfield. Height z measures the surface elevation above the sloped board. The eighteen surveyed control points give an interpolated plan-view cubic and a monotone smoothstep height between each pair. Twelve chords per span provide the cached three-dimensional arc-distance lookup. Interpolated tangent and horizontal-normal directions change smoothly across chord boundaries. The arc measures approximately 598.34 units, reaching a 40-unit crest at distance 193.35.

One ball owns one of three layers. Two low brass shoes are collision capsules on the field. A forward swept crossing of the open mouth acquires the guided ramp only if the center clears both shoes and carries forward momentum. Entry resolves the center's longitudinal and lateral offsets from the actual crossing and preserves the incoming tangent and lateral velocity components. Once acquired, the ball receives guide forces. Bumpers, targets, slings and flippers act on field-layer balls. Lower balls can pass beneath the raised route between its shoes and exit.

The ramp changes to wire at the crest. Both materials use the same path coordinate and motion, so position and velocity continue through the joint. The final segment reaches z = 0 before its physical end. On leaving the guide, the ball retains the local tangent and lateral velocity; remaining substep travel carries it past the exit plane. Rolling back consumes the remaining backward distance through the entrance in the same manner. Movement remains visible on every substep.

## Guided dynamics

With unit mass, arc coordinate s, tangent T, horizontal normal N and lateral offset q, the guide integrates longitudinal velocity v and transverse velocity u at each production substep Δt = 1/3. Its generalized accelerations are

```text
a_s = gravityY × Ty − gravityZ × Tz
a_q = gravityY × Ny
v'  = (v + a_s × Δt) × (1 − resistance × Δt)
u'  = (u + a_q × Δt) × (1 − resistance × Δt)
s'  = s + v' × Δt
q'  = q + u' × Δt
```

The survey uses gravityY = 0.033 and gravityZ = 0.22 units/tick². Resistance = 0.0008 per tick represents rolling loss on the trough and wire. The center is reconstructed as centerline(s) + qN. The available lateral clearance tapers from 10.6 to 3.1 units. At a wall, penetration is corrected and an outward lateral velocity reflects with restitution 0.32. The lab can record the resulting impulse and contact work. A nudge projects onto the same tangent coordinates. Axial spin carries through as a passive state. The renderer draws a separate elevated rail sheet over field-layer balls, an offset shadow beneath a raised ball, then the raised ball above its guide.

This is a two-coordinate reduced model. Ideal guide forces turn the tangential velocity with the curve. The model neglects curvature-dependent inertia of an offset lane, free flight, rail vibration and transverse spin coupling. The energy observable uses specific kinetic energy ½(v² + u²), optional conserved axial spin energy, and potential gravityZ × z − gravityY × y. Chord interpolation and semi-implicit advancement introduce bounded numerical discrepancies over the qualification workload. It is possible to see small positive increments in stepwise energy. Material drag and lateral restitution dissipate energy. A straight launch needs sufficient longitudinal speed to overcome both the integrated board and elevation gravity.

## Switches and awards

| Physical event | Arcade rule |
| --- | --- |
| Ground mouth crossing | Arms one ascent and starts the mechanical entry cue. |
| First forward crest crossing of an armed traversal | Increments ascents and awards 1,000 × momentum. A new crest within 1,200 ticks raises momentum from 1 toward the cap of 4. |
| Rollback out of the mouth | Returns the same ball to the field, resets momentum and awards zero. |
| Wire exit | Increments returns and opens a 720-tick Symmetry Circuit opportunity. |
| Hit right-bank dimension 5–8 or complete an orbit during that opportunity | Awards 1,800 once, then lights a 480-tick Precision Bonus for the next numbered dimension. The target after an orbit is dimension 1. |
| Hit the designated precision target | Awards 1,200 once. |

A tilt suppresses powered scoring. Drain and save clear the route chain and opportunities. The crest disarms the current traversal even if an external nudge sends the ball backward across it. These point values and names are fictional pinball rules. The exact 240-root collection remains the mathematical system used by the cabinet.

## Qualification

`node tests/route-endurance.mjs 1000` runs 1,000 independent launches with alternating strong and weak speed ranges, seeded lateral offset/slip, actual entry shoes, production substeps and normal rules. The check repeats each seed, verifies the complete state digest, watches both rail boundaries and checks one-shot scoring. The guide-energy tolerance of 1.1 units²/tick² allows for lateral offset against a rotating plan normal (at most 2 × 0.033 × 10.6 units across the mouth) plus interpolation/integration error. A 14-unit bound on center travel per tick catches coordinate jumps across a switch. The workload bounds every shot at 1,600 ticks and writes the first failure receipt to the path in E8_ROUTE_FAILURE.

The `weyl-ascent.json` fixture starts from a fresh shooter. Four held plunger ticks followed by a right bat pulse on ticks 370–387 drive the ball up the ramp, across the crown, and through the return. `weyl-rollback.json` records a six-tick serve whose later field motion produces an inadequate ascent. Both receipts carry actual public inputs. Tests also exercise wrong-direction entry, underpass isolation, a reverse crest, lateral wall contact, capped scoring, corrupted coordinates and malformed geometry.

On the qualified 1,000 seeds, all 500 high-energy launches completed the wire and all 500 low-energy launches returned through the mouth. There were 1,191 measurable side-wall impacts, 80,564 simulated ticks and 1,000 matching repeated state digests. The largest positive guide-energy change relative to entry was 0.00857 units²/tick². No center displaced more than 9.91 units in one production tick. [Raw trial results](evidence/phys002/route-trials.json)

The first integration of the guide validator rejected a non-finite field height but omitted the failing tick in its error. The reproducer starts at seed 1, shooter state, tick zero, assigns NaN to ball.z and applies input mask zero. The initial diagnostic was “Dangling route state on playfield”. The validator now includes the tick in every guide-state exception. The mechanical state regression exercises this exact input.

The return has a separate completion latch. Reversing across the crest cancels eligibility for the return award and subsequent circuit, even if a later impulse sends the ball through the wire exit. A fresh successful ascent re-arms it.

The first complete-game run exposed a taper error on seed 653. After a shoe collision on the third ball at tick 2,906, the ball entered at s = 0.112783 with lateral offset 10.600000. The sampled guide at that station allowed 10.5999573. The next attempted tick (2,907, input mask 2) rejected the out-of-bounds offset. Entry now computes center clearance from the acquired station and reflects an outward wall velocity there. The regression replays the saved inputs from the shooter to the fault and checks both the acquired position and the following tick. The complete original state, mask and replay prefix are retained in the [original failure receipt](evidence/phys002/seed-653-original-failure.json).

### Review regressions

| Reproducer | Observed during review | Corrective check |
| --- | --- | --- |
| Seed 1, ramp experiment at speed 8, ten neutral ticks, then right nudge | At height above 10 the nudge trace reported 24.0270 → 46.4600 energy units. Guided kinetic energy was 27.0740 → 52.2750. | The shared kinetic-energy equation reads path speed, transverse speed and axial spin on guided layers. A regression independently projects the impulse onto T and N and checks both work samples. |
| Seed 1, tick 80, orbit start 1 at tick 60, crown crossed, jackpot lit, circuit deadline 200; finish at orbit 0 | Precision target 1 was armed through tick 560 while the HUD requested eight dimensions. A simultaneous bank completion could also hide the active window. | Each score change derives its hint from the active precision, circuit and jackpot switches in priority order. Tests cover both simultaneous awards and a bank that leaves the circuit open. |
| Six-point survey using nodes 0, 1, 6, 15, 16 and 17, with crest at local node 2 | Table validation passed, then the painter referenced a support node beyond the survey. This occurred while preparing the static art before tick zero. | Seven supports are now placed at fractional arc distances. A paint test validates every submitted coordinate for the shortest admitted survey. |
