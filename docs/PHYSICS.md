# The Geometry Machine mechanics

The game advances one 1/120-second tick for each input mask. The cabinet's vendored VANILLAJS FixedClock accumulates elapsed time and calls the simulation independently of painting. It pauses and discards accumulated time on focus loss. The cabinet limits a frame to 0.1 seconds and 12 catch-up ticks. A stalled browser can therefore slow game time. Replay records the ticks actually simulated.

## Contacts and energy

The playfield uses 360 × 494 drawing units with positive Y pointing toward the player. The steel ball is a circle of radius 6. Velocity is measured in units per 120 Hz tick. Three integration steps per tick advance gravity, apply linear rolling resistance, move the ball, resolve contacts, then advance the bats. Gravity adds 0.033 units/tick². The linear drag coefficient is 0.00012 per tick. The speed cap of 11 units/tick limits substep travel to 3.67 units. The cap applies before integration and after powered hardware response.

A rail is a segment with rounded ends. Projection onto the closest point determines penetration and the contact normal. The solver pushes the ball clear, then reflects the approaching normal component of relative velocity. Restitution is 0.81 at stationary rails and 0.69 at bats. Each 65-unit bat rotates through 1.03 radians. Full lift takes roughly 46 ms and return takes 98 ms. Contact velocity interpolates from the stationary pivot to the moving tip using its displacement across the substep. A held bat can cradle a slow ball. A rising bat can direct it across the table.

The powered pops add 2.2 units/tick radially. A slingshot's front rubber kicks toward the center and upfield. Its sides remain passive. Each pop or target has an eight-tick rearming interval. A sling has a twelve-tick interval. Each rollover closes on entry and must open before it can score again.

## Launch, return and tilt

Fifty held ticks fully compress the spring. Launch speed ranges from 6.67 to 10.1 units/tick and release at 21–31 held ticks arms the skill shot. The award occurs when the ball physically clears the shooter's exit. A one-way gate then closes. A saved ball returns to the spring for another manual launch. One drain per game is eligible during the first five seconds following a launch. Tilt cancels that protection.

Each rising nudge edge adds one unit of tilt heat. Heat falls by one unit per five seconds. An accepted nudge adds 1.9 horizontal and −2.5 vertical velocity, with a two-second recharge. Presses during recharge also accumulate heat. Above 2.6 the machine tilts until that ball drains. Tilt disables the bats, powered scoring and ball-end bonus.

## Return and shot checks

The live playfield ends at the ball-return trough at Y=462. The shooter lane is isolated from this trough. An earlier test with the drain below the full 494-unit cabinet let seed 36 travel outside the board behind the apron. The trough now collects at the ends of the lower guides. The inner guides feed the bat area and the outer channels pass below the pivots. A test drops a ball into each outlane at 1.4 units/tick with both bats raised. Both drains consume one ball within 100 ticks.

A separate timing sweep feeds the left inlane from (52,356) and the right inlane from (258,362) at the same initial vertical velocity. It pulses the corresponding bat for 17 ticks, varying the start one tick at a time. All 37 left start times from ticks 82–118 and all 29 right start times from ticks 47–75 send the ball back above Y=275. Each sweep spans more than 100 horizontal units at that crossing. These are synthetic feeds. The 1,000-game public-input workload separately measures naturally reached targets and jackpot counts.

## Rate experiment

Run `node tests/core-rate-benchmark.mjs` for the isolated maximum-speed rail workload. It launches 8,192 balls at different incident angles and offsets toward one vertical capsule. Each shot lasts 0.3 simulated seconds. The experiment compares 120 and 240 outer ticks per second, each with three integration substeps. It uses the production capsule function, preserves physical velocity, and checks hit count, final velocity, tangential position and absence of penetration. No flippers, scoring, rendering or gravity enter this calculation. A closed-form trajectory gives the expected endpoint.

| Measure | 120 Hz | 240 Hz |
| --- | ---: | ---: |
| Failures per measured trial | 0 | 0 |
| Mean absolute endpoint error, units | 1.4654 | 0.7305 |
| Maximum absolute endpoint error, units | 2.9700 | 1.4849 |
| Median elapsed ms, 5 trials after warm-up | 3.196 | 6.002 |

Measurements used Node v22.18.0 on Linux x64 with an AMD Ryzen 9 5950X. The smaller timestep reduced endpoint error and increased cost for this rail workload. Both rates contained all shots. The playable build retains the 120 Hz Games2 baseline. Neither this comparison nor the stress workload measures human flipper preference.

## Model limits

The implementation inherits the Games2 single-ball circle/capsule solver, spring curve, five-second save, moving bat response and three-substep baseline. The Geometry Machine supplies its own table hardware and scoring. Contact response is sequential and discrete. The rate experiment measures the positional error caused by correcting overlap at the end of a substep. Corners and simultaneous contacts depend on the defined hardware iteration order. The model omits spin, elasticity along a finite contact patch, three-dimensional ramps, gravity calibration in SI units and ball-to-ball contact. No continuous time-of-impact guarantee is claimed.

## v0.2.0 Mechanical Precision

The values and timing windows above describe the accepted v0.1.0 reference. For the new 120 Hz/three-substep cabinet, see the [production equations and input model](PHYSICS_MODEL.md), [swept collision ordering and tolerances](COLLISION_MODEL.md) and [measured flipper timing map](FLIPPER_CHARACTERISATION.md). The root enumeration, skill-shot band and three-ball stock are retained.

The elevated machine adds a constrained longitudinal and transverse guide above the board, including energy-limited rollback, projected gravity and a descending return to the left inlane. [Route mechanics](RAMP_MECHANICS.md)
