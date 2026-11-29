# Precision flippers

Each 65-unit bat has a stationary pivot and sweeps 1.03 radians. The solenoid sets a desired lift speed of 0.18 travel fractions per base tick with acceleration bounded to 0.16 fractions/tick². The spring return uses speed 0.085 and acceleration 0.075. A rising input accelerates in the first substep. Releasing or reversing a moving bat changes its speed within the return acceleration budget. The stops clamp the angular excursion. The rotating surface velocity grows with distance from the pivot. Tangential rubber slip also affects spin and rebound angle.

## Shot map

Each sample starts a radius-6 ball at (52,356) on the left or (258,362) on the right with downward speed 1.4 and zero spin, in the production table. The indicated flipper is held for 17 ticks from the chosen delay. A valid return has a rising-bat contact and a later crossing of Y=275. Position at that crossing is linearly interpolated across the observed tick. The angle in the raw file is measured from straight up immediately after the first rising contact. Rail and target contacts can redirect the ball before the crossing.

![Measured inlane flipper timing and shot map](evidence/phys001/flipper-shot-map.svg)

The sweep tests all 121 delays from 25 to 145 ticks on each side. Fifty-five samples include a rising contact and 51 reach the scoring line. On the left, delays 59–78 give 20 consecutive successful shots across X=84.2–244.1. On the right, delays 50–79 give 30 across X=63.5–271.4. Some timings on the same bat shoot leftward and others shoot rightward. The inputs, initial feed and solver determine every path.

The historical v0.1 regression expected every left delay from 82 to 118 to succeed. In the updated solver its first sample, the left feed with both bats released for 82 ticks followed by Left for 17, missed the crossing. Sweeping the full interval located the shifted windows. The regression now asserts every tick of both revised windows and a landing spread exceeding 100 units. The earlier snapshot also gave 37 and 29 consecutive successful delays respectively. The new left window is narrower. Human timing preference requires playtesting.

A separate test warms each raised bat for 12 ticks, feeds a slow ball at (65,368) or (220,368), then holds for 475 ticks. Both balls settle below 0.15 speed against a held bat. On release, each moves more than 35 field units toward the tip within 100 ticks. The high-speed stress workload includes mirrored toe and mid-bat impacts. Controlled post passes have no dedicated geometry or acceptance measurement in this build.

[Raw timing, fraction, bat angle and angular speed, incoming and outgoing velocities, destination, and validity](evidence/phys001/flipper-shots.json) · [Mechanical regressions](../tests/mechanics.test.mjs)
