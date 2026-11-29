# Precision flippers

Each 65-unit bat has a stationary pivot and sweeps 1.03 radians. The solenoid sets a desired lift speed of 0.18 travel fractions per base tick with acceleration bounded to 0.16 fractions/tick². The spring return uses speed 0.085 and acceleration 0.075. A rising input accelerates in the first substep. Releasing or reversing a moving bat changes its speed within the return acceleration budget. The stops clamp the angular excursion. The rotating surface velocity grows with distance from the pivot. Tangential rubber slip also affects spin and rebound angle.

## Foundation shot map

Each sample starts a radius-6 ball at (52,356) on the left or (258,362) on the right with downward speed 1.4 and zero spin, in the production table. The indicated flipper is held for 17 ticks from the chosen delay. A valid return has a rising-bat contact and a later crossing of Y=275. Position at that crossing is linearly interpolated across the observed tick. The angle in the raw file is measured from straight up immediately after the first rising contact. Rail and target contacts can redirect the ball before the crossing.

![Measured inlane flipper timing and shot map](evidence/phys001/flipper-shot-map.svg)

The sweep tests all 121 delays from 25 to 145 ticks on each side. Fifty-five samples include a rising contact and 51 reach the scoring line. On the left, delays 59–78 give 20 consecutive successful shots across X=84.2–244.1. On the right, delays 50–79 give 30 across X=63.5–271.4. Some timings on the same bat shoot leftward and others shoot rightward. The inputs, initial feed and solver determine every path.

The historical v0.1 regression expected every left delay from 82 to 118 to succeed. In the updated solver its first sample, the left feed with both bats released for 82 ticks followed by Left for 17, missed the crossing. Sweeping the full interval located the shifted windows. The regression now asserts every tick of both revised windows and a landing spread exceeding 100 units. The earlier snapshot also gave 37 and 29 consecutive successful delays respectively. The new left window is narrower. Human timing preference requires playtesting.

A separate test warms each raised bat for 12 ticks, feeds a slow ball at (65,368) or (220,368), then holds for 475 ticks. Both balls settle below 0.15 speed against a held bat. On release, each moves more than 35 field units toward the tip within 100 ticks. The high-speed stress workload includes mirrored toe and mid-bat impacts. Controlled post passes have no dedicated geometry or acceptance measurement in this build.

[Raw timing, fraction, bat angle and angular speed, incoming and outgoing velocities, destination, and validity](evidence/phys001/flipper-shots.json) · [Mechanical regressions](../tests/mechanics.test.mjs)

## Weyl Ascent shot window

![Final elevated table shot survey](evidence/phys002/flipper-shot-map.svg)

The complete elevated-table timing sweep has 55 rising contact cases and 50 successful crossings in 242 trials. [Raw samples](evidence/phys002/flipper-shots.json)

With the elevated assembly fitted, each of nine consecutive Right press delays from 61 through 69 ticks sends the right inlane feed through the Weyl mouth, over the crest and out of the wireform. Delay 78 does the same on the left. All use one 17-tick pulse and start outside the ramp. On the right, the forward contact ranges from fraction 0.908 to 0.998 of the bat length. The ball enters the mouth eight ticks after each contact. Repeating each trial reproduces all contact and crossing records. The nine sampled delays are separated by 8.33 ms, spanning 66.7 ms from first to last. A right press at 77 also enters the mouth later in the flight and rolls back. Both unflipped control feeds miss the entrance. This is evidence of reachable and repeatable shots under fixed feed conditions. Human judgement of difficulty remains open. [Measured shots and controls](evidence/phys002/route-shot-window.json)

The PR A right feed at delay 54 hit the new mouth rail on tick 67 at (238.25,307.42). Its expected Y=275 crossing was absent at tick 184. At Right delay 79 the ball was at Y=288.38 on the old tick-209 deadline and crossed Y=275 at tick 213. The regression and shot map now both follow the flight for up to 150 ticks after actuation. The new contiguous right return window is 55–79. The unchanged left window is 59–78. For the 50 neutral plunger releases the slowest physical departure took 81 ticks after charging. The 40-tick compression on seed 1 was still playing at the old 4,000-tick drain deadline and drained normally on tick 4,252. The regression now bounds shooter exit to 90 ticks and the full neutral return to 6,000. [First failing tick, inputs, contacts and complete 50-strength survey](evidence/phys002/launch-survey.json)
