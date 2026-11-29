# Mechanical Physics Laboratory

Open **Physics lab** in the cabinet menu. Choose a specimen, adjust its parameter and press **Step one tick** to inspect the first motion. **Run** advances the same fixture until it exits the bench, drains or reaches its observation limit. **Reset** restores the selected starting conditions. Opening the laboratory pauses an active game. Its specimens own separate simulation states and never write cabinet scores.

The continuous trace shows recent measured positions. The dashed cyan prediction advances a private copy of the same state and scripted controls for up to 36 ticks. A cyan arrow gives the current velocity. The contact marker shows the last material point and normal. An amber vector gives the transferred impulse at that contact. A timing-map line connects a measured rising-bat impact to the first upfield crossing at Y=275. Direct joins on the map summarise the attainable range. The separate measured path includes bounces.

## Specimens

| Experiment | Control and observation |
| --- | --- |
| Free roll | Vary downhill acceleration with the same initial horizontal velocity. Read axial spin, velocity and mechanical energy in simulation units. |
| Rail impact | Vary the approach speed at a straight rail and inspect the swept contact and rebound. |
| Capsule endpoint | Adjust the arrival offset at a rounded cap. The offset changes the impact normal. |
| Moving flipper | Drop an incoming ball above an adjustable fraction of the pivot-to-tip distance. The bat rises immediately. |
| Flipper timing map | Sweep the left inlane pulse time with the same 17-tick hold. The scope shows measured crossings for both bats across 242 independent trials. |
| Spring plunger | Set the charge from 1 to 50 ticks. The ordinary plunger code releases and attempts a skill shot. |
| Powered bumper / powered slingshot | Aim at the left pop or lower sling. Contact traces and receipts distinguish the rubber response from the coil impulse. |
| Spin and friction | Vary initial axial spin on a glancing collision. Observe the change in tangential speed and spin. |
| High-speed sweep | Shoot at a rail above cabinet speed, up to 96 drawing units per base tick. The isolated rig bypasses the arcade velocity cap. |
| Cabinet tilt | Select the interval between three directional nudge edges. Watch the cabinet transfer momentum and then accumulate tilt. |
| Energy accounting | Compare kinetic energy across drag and a passive collision. Read the last contact's kinetic-energy change. |
| Weyl Ascent | Set the entrance speed from 1 to 10. At 3 the ball rolls back. At 8 it clears the crest and returns to the floor. |
| Gosset Return | Start at the wire after physically stepping a 6.5–10 speed shot across the ramp. Observe the height, path speed and energy during the return. |
| Timestep comparison | Choose 60, 120, 240 or 480 Hz and 1, 2, 3 or 6 substeps. The reference ring and error readout compare a frictionless, single-impact rail experiment with its analytic solution. Each change starts a fresh run. |

## Units and repeatability

The laboratory shares `rollVelocity`, `advanceRails`, `kineticEnergy` and `stepGame` with the cabinet. Free-roll and rail experiments isolate selected production kernels. Field experiments step the whole production world, including the input switch, actuator and scoring events. Velocity uses drawing units per 120 Hz base tick. X points right, Y points down and positive axial spin turns clockwise on screen. Angular velocity is radians per base tick. Energy uses unit mass with axial inertia 0.4 r². On the floor, potential energy is −g·y, relative to the top edge. A negative potential is valid for that origin. On the guide the kinetic reading uses the constrained path and lateral speeds plus axial spin. Potential adds the table’s vertical gravity multiplied by z. The height line connects the raised ball to its floor projection. The dashed guide rails follow the authored path and its local width.

The wall clock feeds VANILLAJS FixedClock. The ¼× and ¹⁄₁₆× controls change tick consumption. Each solver step keeps its configured duration. The browser and unit tests cover reset, stepping, normal/slow repeatability and prediction isolation. A receipt identifies the table and physics versions, seed, bounded parameters, consumed ticks, endpoint, switch counts, contact counts, accumulated kinetic-energy changes per contact kind, up to 64 recent contact records and about 20 samples per simulated second. A single fixture is bounded to three seconds on the isolated bench or eight seconds on the playfield. Receipt export is local. The pure `verifyExperimentReceipt(receipt)` entry in `game/lab-model.js` reconstructs the bounded specimen and compares its measurements, including sampled positions and contact energy changes.

## Controlled rate study

Run `node tests/lab-rates.mjs` for the complete 32-row ledger. The matrix uses four tick rates, four substep counts and two rail solvers. It follows OPT's method of checking a defined feasible set before comparing measured costs. All code in the study belongs to this project. [OPT problem contract at the inspected commit](https://github.com/QSOLKCB/OPT/blob/2e521bba0f10f84046a59dfd5c3daee31b37d697/OPTIMIZATION-PROBLEM.md) · [Measured rows and raw trials](evidence/lab-rates.json)

Each row repeats 256 identical one-impact launches over 0.25 s. Speeds 7–77 include deliberate overspeed probes. Both methods use the same radius, rail, restitution of 0.81 and zero tangential friction. The discrete control drifts then invokes the retained v0.1.0 capsule projection. The swept candidate calls the production time-of-impact kernel. For a vertical wall with contact plane X=c the impact time is (c−x₀)/vₓ; at T the expected X is c−e·vₓ·(T−t_hit). Y remains y₀+vᵧ·T. The ledger measures position, velocity, rebound angle, timing, penetration, missed and duplicate impacts and kinetic-energy discrepancy against that solution. Timing error applies to observed hits. Large endpoint errors in the discrete overspeed control include missed walls.

A companion gravity/drag trial uses the analytic solution of v′=g−kv over 0.75 s. A third experiment sends identical physical plunger-release times through each config's next-tick switch quantization, isolating their effect on final position at 0.25 s. The ledger reports the bias and standard deviation of position error due to switch quantization. All measurements repeat once per configuration and compare SHA-256 of the complete sequence of numeric endpoints. Timing covers the rail workload alone. Each row warms once and runs seven alternating-order passes for its median. Node, OS and CPU appear in the ledger.

The feasibility gate bounds input quantization at 8⅓ ms, free-roll endpoint error at 0.55 drawing units (under one tenth of a ball radius), rail endpoint error at 10⁻⁶ units, rebound angle error at 10⁻⁷ degrees, unexplained passive energy gain at 10⁻⁷ energy units, and requires exactly one contact for each shot. These are laboratory engineering thresholds.

| Fixed Hz × 3 | Swept median ms / 256 shots | Max free-roll position error | Discrete missed shots | Swept missed shots |
| --- | ---: | ---: | ---: | ---: |
| 60 | 0.279 | 0.981 | 155 | 0 |
| 120 | 0.505 | 0.490 | 86 | 0 |
| 240 | 0.975 | 0.245 | 17 | 0 |
| 480 | 1.906 | 0.123 | 0 | 0 |

**120 Hz with three substeps and swept rails** was the lowest-cost admissible configuration on this measured workload. The 120×3 swept row had a maximum rail endpoint error of 2.04×10⁻⁹ units and no missed contacts. With two substeps, 120 Hz exceeded the free-roll position budget. The 60 Hz rows exceeded the input quantum. Higher frequencies reduced free-roll integration and switch-quantization errors at greater cost. The physical flipper and full-cabinet acceptance workloads qualify the selected configuration separately.
