# Mechanical Precision measurements

Tests used Linux x86-64, Node v22.18.0 and an AMD Ryzen 9 5950X. Hardware display runs used Chrome 158.0.8127.36, NVIDIA GeForce RTX 5060 Ti and driver 595.99.02. The browser harness retains the v0.1.0 viewport (1440 × 900), scale factor 1, 720 × 988 playfield, 150-frame render sample and separate 15-second real-time cabinet run.

The simulation measurement times five 120,000-tick trials after 20,000 warm-up ticks with automatic re-serves and a fixed flipper script. It excludes rendering, recording and test assertions. The fresh v0.1.0 median was 2.65 µs/tick; the historical release measured 2.63. [Baseline samples](evidence/phys001/baseline/games.json)

The 600 × 540 lab overlay measurement submits a frozen contact trace and a precomputed forecast to the Canvas renderer. Timing excludes the cost of producing the trajectory. The short and sustained cabinet runs include the actual DOM, game clock, events, audio and rendering. A frame interval measures callback cadence; it does not measure physical scanout or input-to-photon latency.

For separate recording and playback measurements, run `node tests/recording-benchmark.mjs`. After warm-up, each of nine trials plays one three-ball game with and without the recorder, compares the final digest and independently verifies the receipt. Small timing differences between adjacent trials include JIT and scheduling noise. [Foundation recording trials](evidence/phys001/foundation/recording.json)
