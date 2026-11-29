# The cabinet sound engine

A three-ball game owns its recorder and its machine state. After each step the cabinet passes the completed event ledger and read-only state to an independent audio consumer. A game-over call can also carry the cabinet's personal-best comparison. The consumer never writes a field back. The Physics Laboratory uses its own machine. Attract rendering keeps the output silent.

## Strikes and surfaces

The 32 original presets live in `game/steel.js`. Each finite impact sums three damped sinusoids and an independently seeded, first-difference noise transient. Secondary strikers supply delayed contact, coil or trough knocks. The initial ramp spans 24 samples and the final taper spans up to 96. A tapered mean correction removes the signed impulse area before resampling. The five materials provide distinct modal ratios. Rubber modes decay quickly, wood has lower modes, and the brass, chrome and steel presets retain a longer ring. These frequencies, damping constants and striker timings are artistic choices.

| Hardware or event | Cabinet response |
| --- | --- |
| Flipper engagement, end of rising travel, release and end of return travel | Solenoid, stop, disengagement and spring. Bat lift and the recorded input mask provide the edges. Each bat pans toward its side. |
| Moving bat | Heel or tip rubber, chosen by post-step distance from the pivot using a 57% length threshold. Exact impact position exists only in optional diagnostics. |
| Steel rail | A glancing brush below 2 units of normal approach speed, otherwise a ringing impact. |
| Pop bumper and sling | A rubber arrival and short delayed striker in one owned sample. Bumper loudness uses outgoing speed. Sling speed changes playback rate. |
| Board fixtures | Mechanical target, rollover, plunger compression at charge tick one, launch and cabinet start. |
| Trough | Drain and save use a central cabinet pan, including settlements that already replaced the ball with a shooter ball. |
| Guided mechanisms | Brass ramp entry, rollback, chrome wire entry and reversal, material-dependent wall strike, and a return landing with a delayed upper mode. |
| Motion and tilt | Directional cabinet knock, mechanical warning on crossing 1.5 heat, and a three-strike tilt alarm. |
| Rules | Bonus relay chime, two-note symmetry/sequence/orbit/ascent call, and a multi-strike award for a bank, skill shot, precision, circuit or jackpot. |
| Ball ending | A descending short close at game over. A personal best plays the complete three-pattern High Score fanfare when music is enabled. |

One continuously looping roughness sample follows the ball. Six integer harmonics and seeded starting phases close the underlying source cycle. The three layers use fundamental cycle counts of 9, 19 and 31 per 0.2-second source turn with different overtones. Field speed uses planar velocity. The two guides use path and lateral velocity. Each fourth gameplay tick sets rate to `0.38 + 0.092s` and target gain to `0.075 sqrt(s/16)`, for speed `s` clamped to 0–16. Zero speed targets silence. Native gain smoothing has a 24 ms time constant. A layer change releases the previous loop before starting its replacement. Foundry rolling previews round a complete source turn to the nearest output frame and use linear interpolation.

Where the ledger reports impact, the transient strength is `sqrt(clamp(impact,0,16)/16)`. Other switch events use a nominal strength, or post-step ball speed for targets, launches and bumpers. The resampling ratio ranges from 0.85 to 1.15. Horizontal ball position maps to a pan in −0.85…+0.85. No per-substep diagnostic stream is needed. Spring, hard-stop and warning cues are presentation edges derived from authoritative measurements. A tilt drops the tracker until a replacement ball is ready.

## Clock domains and ownership

Each 120 Hz simulation tick corresponds to exactly 400 samples at 48 kHz. Within one epoch only strictly increasing ticks are consumed. Device activation, mute changes and repeated calls do not grant new ownership of a completed tick. A new game explicitly resets the epoch. The consumer emits derived hardware edges first, followed by ledger entries in array order. Each tick examines up to 32 ledger entries.

The native scheduler anchors the first accepted live tick at device time plus 8 ms. Ordinary onsets use the anchor plus elapsed ticks divided by 120, bounded below by the current device time. Device starts have a maximum 100 ms lookahead. If the audio device trails the simulation by over 100 ms the epoch is rebased and scheduled future strikes are cancelled. If an onset is over 50 ms stale the scheduler discards the current tick and eleven further catch-up ticks, matching one fixed-clock batch. A terminal settlement can close the game immediately. A suspended device, pause or reset releases sources and invalidates the anchor. A failed activation leaves gameplay running. Device and browser sampling, interpolation, event dispatch and final speaker output depend on the host.

The original Eightfold renders 368,640 stereo frames, PCM16LE SHA-256 `8e353f44e602c98db5f5bc994dea3247e8d0cf55bc0e969d354a0fea1657b04b`, matching the v0.2.0 tag. The original tracker and expanded arrangements each use four logical voices. One native stereo buffer normally carries a phrase. A second native source may be queued for the next boundary. A following phrase starts at the scheduled end of the preceding source. Late delivery into a phrase trims the elapsed samples. If deferred preparation misses an entire phrase, the next available phrase restarts once with a fresh time origin. The activity display applies the production ADSR level and the finite lifetime of one-shot source samples. The adaptive transport commits the next order eight ticks before the current phrase ends. Competing requests resolve in descending order of precision/jackpot, symmetry circuit, wire return, ramp/crest and bank. Equal priorities preserve the earlier event. A selected motif owns one phrase and then the transport returns to Copper or The Last Ball. Mute, pause or a soundtrack selection starts a fresh phrase on subsequent live play. Notifications for essential impacts and awards run immediately on their separate bus.

A bounded offline one-shot bounce accepts 1–240 ticks, up to 128 records and at most 32 distinct ordinals per tick. Timestamps and all presets are validated before rendering. Each event starts at `400 * tick`. A repeated or decreasing tick/ordinal pair is rejected. The renderer sums stereo PCM in insertion order, writes only the requested time window and retires voices after their finite samples. Music and rolling previews have dedicated render paths. The live scheduler and bounce share the same priority and replacement function. At capacity the oldest lowest-priority strike yields to an equal or higher priority. A lower-priority newcomer is discarded.

## Gain structure and bounds

| Bus | Gain before master |
| --- | ---: |
| Music | 0.16 |
| Mechanical | 0.24 × contact strength |
| Scoring | 0.10 × cue strength |
| Cabinet | 0.16 × cue strength |
| Rolling | 0–0.075, with speed smoothing |
| Master | 0–1, initially 0.65 |

At most 24 finite effect sources, one rolling source and two music sources are owned. The two music buffers meet at a sample boundary. Across all 24 effect slots the peak-gain sum is at most 5.76 before pan. The stateless master curve has unity slope through 0.70 full scale. Beyond the knee its absolute amplitude is `0.98 - 0.28 exp(-(|x|-0.70)/0.28)`. The native path divides the input by eight and uses an 8,193-point waveshaper to address that domain, then applies the user's master volume. A device without a waveshaper retains the one-eighth conservative scale. The offline mechanical bounce uses the analytic curve. The canonical Foundry audition/export emits the selected source at its specified strength and pan. Original score PCM retains the vendor's own bounded mix.

The cabinet prepares immutable shipped PCM between tasks. On an early trusted interaction it completes the selected opening phrase, closing music and finite effect palette before returning to gameplay. Classic is generated on selection. Each device creates local AudioBuffers on demand and reuses them. A full working set contains 59 asset keys including the classic, 23 expanded patterns, the complete high-score close, 31 finite strikes and three rolling textures. Their planar float sample storage totals 23,105,552 bytes, with at most one more local copy per key in an active device. Asset bounds exclude implementation-specific native resampling storage. Foundry edits cannot enter this cache. Every source disconnects its whole signal chain on completion, replacement or cancellation. Disposal also disconnects the master chain, clears the device buffer cache and closes the context. The original prepared library can serve another cabinet in the same document.

## Qualification

Run each workload separately from the repository root with Node 22 or newer.

```sh
node --expose-gc tests/audio-endurance.mjs mechanical 1000
node --expose-gc tests/audio-endurance.mjs lifecycle 1000
node tests/audio-mix.mjs
node --test tests/*.test.mjs
```

The 1,000 independently repeated mechanical bounces included 6,165 strikes, 4,999,600 stereo frames per pass and all five materials. The concatenated little-endian PCM SHA-256 was `670ab3c685694230fc95323ca69b3ad5272d18e7ed803d988e705bf0d29fbcdc`. There were zero clipped samples. One thousand additional rolling previews varied layer and synthesis parameters. [Mechanical trials](evidence/audio001/mechanical-1000.json)

The 1,000 simulated device lifecycles offered 108,075 events, closed 942 activated devices and exercised 58 failed activations. The maximum observed population was 24 effects, one continuous source and 24 future starts. The short lifecycle bursts stayed inside one musical phrase. The adjacent-buffer regression and live cabinet exercise longer transports. GC samples include the harness and its measurement vectors. The first uninterrupted synchronous run kept promise reactions pending until after the final heap sample. Yielding the event loop before each GC checkpoint drained these reactions, and activation now registers only the first warm-up task. [Lifecycle trials](evidence/audio002/lifecycle-1000.json) · [Initial heap series](evidence/audio001/lifecycle-initial-heap.json)

The simultaneous mix probe sums 24 full-strength coincident chrome impacts, rolling and the Copper opening at full master. Peak was 0.979961 FS with zero clipped samples. A separate level comparison measures each isolated cue over its entire finite duration. Owner listening determines cabinet balance. [Mix measurements](evidence/audio001/mechanical-mix.json)

The original acceptance probes exposed a biased heel impulse, duplicated fixture timestamps, a word-wrap at frame 3,422 in a maximum-noise rolling preset, and a 24 ms handoff gap under scheduler jitter. The raw inputs and observations document the corrections. The first mechanical endurance file also retains the pre-adjustment gain structure. [Failure records](evidence/audio001/mechanical-initial-failures.json) · [Initial mix workload](evidence/audio001/mechanical-initial-gains.json)
