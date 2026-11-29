# Four-channel tracker

Each arrangement has four monophonic lanes. Bass and percussion share the left loudspeaker. Lead and harmony share the right loudspeaker. The pinball effects mixer runs alongside this stereo music bus. Classic Eightfold uses its original score and renderer. Re-rendering its two archived v0.2.0 source blobs and the candidate produced the same 368,640 frames and PCM checksum. [Classic comparison](evidence/audio001/tracker-classic.json)

## Soundtrack catalogue

The catalogue and its 23 named patterns are original QSOL-IMC composition data released under Apache-2.0. The score source gives each bass rhythm, chord, lead pitch, percussion strike and order entry. The first arrangement develops the G minor, E-flat, B-flat and F bass sequence from Eightfold. [Scores](../game/tracker-scores.js)

| Arrangement | Tempo / speed | Form | One complete order |
| --- | --- | --- | ---: |
| Eightfold: Copper Edition | 125 / 6 | A pulse answers the triangle ostinato over four root changes | 15.36 s |
| The Weyl Ascent | 142 / 6 | The E minor answer climbs through G and A minor to a B dominant crest | 10.14 s |
| Resonant Steel | 109 / 6 | A low A riff leaves space for offbeat bell partials, relay strikes and displaced kicks | 17.61 s |
| Beyond the Lattice | 104 / 6 | Choir and organ trace longer phrases over D-flat, E-flat minor, A and A-flat chords | 18.46 s |
| The Last Ball | 137 / 5 | Short relay strokes and a lower-register answer return to the opening theme | 8.76 s |
| High Score | 126 / 6 | Three bars rise into the upper register, then resolve from E minor to G | 5.71 s |

## Instrument bank

Twelve pitched instruments use periodic additive synthesis. Each coefficient in the voice definition scales an integral harmonic of the fundamental. The wave is centered, normalized to a signed eight-bit magnitude of 116 and circularly rotated so its wrap joins the adjacent pair with the smallest level difference. All 32 source bytes belong to the cycle. The LED filter softens the held samples on the tracker bus.

Copper Pulse, Paula Lead, Lattice Triangle, Gosset Bell, Weyl Pluck, Dimensional Organ, Resonant Steel and Eightfold Choir supply the upper parts. Subharmonic Drive, Square Reactor, Industrial Saw and Mechanical Bass supply the lower parts. The pulse and saw are band-limited harmonic recipes. The choir uses a cluster of harmonic amplitudes.

Six one-shot instruments use damped sinusoids, decaying pitch, seeded noise or combinations of these. Eight-bit Kick and Digital Tom use an integrated falling-frequency phase. Metallic Snare and Noise Hi-hat use differenced noise. Relay Percussion and Industrial Impact mix a short noise impulse with ringing modes. Each one-shot includes a short end taper and removes mean bias using a weight that vanishes at the endpoints. The longest source is 1,536 bytes. A nominal 8 kHz source time defines the drum recipe. The note period determines its actual playback duration. Seeds affect the noise component.

Each instrument record carries its own ID, display name, supported voice recipe, uint32 seed and four envelope indices. The seed, rate indices and recipe reproduce all source bytes in the tested runtime. No sample recording ships with the game. [Bank and synthesis](../game/tracker-bank.js)

### Pitch and envelopes

For MIDI note `m`, the requested frequency is `440 * 2^((m-69)/12)` Hz. The compiler rounds `3546895 / (32 * frequency)` to the nearest integer period and clamps to 124–65,535. A melodic table then plays at `3546895 / (32 * period)` Hz. Imported high notes and transposed arpeggio steps can reach the upper frequency limit of about 894 Hz.

Attack indices 0–15 select 2, 8, 16, 24, 38, 56, 68, 80, 100, 250, 500, 800, 1000, 3000, 5000 or 8000 milliseconds. Decay and release indices use three times those durations. Sustain selects a level of 0–15 in fifteenths of full amplitude. The pinned mixer computes a 0–255 linear level for each frame and starts release from the level it reached immediately before gate-off. Playback and the Foundry envelope inspector agree against a constant-sample reference. Instrument auditions hold their gate for 14,400 frames. Their maximum window including release is eight seconds. Authoring an exceptionally long envelope can leave part of its release outside this window.

## Rows and orders

A composition has a lowercase ID, title, tempo, speed, a bank of patterns and an order list. Each order entry is a zero-based pattern index. A pattern has a name and an array of rows. Every row is a dense four-element array. Use `null` for an empty lane. An example cell follows.

```json
{"instrument":"weyl","note":67,"volume":27,"gate":78,"span":2,"effect":"retrigger"}
```

| Field | Accepted values | Playback |
| --- | --- | --- |
| tempo | 80–200 | Tracker BPM |
| speed | 3–8 | Tracker ticks per row, each 2.5 / BPM seconds |
| note | 30–84 | Integer MIDI pitch |
| volume | 0–64 | Linear level before stereo summation |
| gate | 5–95 | Requested held fraction of this step, in percent |
| span | 1–16, optional | Owned rows including the onset, default one |
| instrument | Bank ID | One of the 1–24 unique definitions in this bank |
| effect | none, cut, retrigger, arpeggio | One command per occupied cell |

Row `r` begins at frame `round(r * 120000 * speed / tempo)` within its pattern. Adjacent absolute edges define row duration and avoid cumulative rounding drift. A new onset on the same lane replaces the previous owner immediately. The end of the requested span or the end of the phrase also closes ownership. Gate duration leaves room for the full release when possible. A user-selected release longer than the complete interval keeps the requested gate and truncates its tail at the next ownership boundary.

- **none** plays one note for the cell interval.
- **cut** takes the smaller of 25% and the requested gate, then releases the note.
- **retrigger** divides the interval into two equal segments and restarts the same sample and envelope at each onset.
- **arpeggio** divides the interval into three and rearticulates the root, major third and perfect fifth. Segment edges round down to whole frames. The effect always spells this major triad, independently of the named song key.

Pitch slide, portamento, vibrato, tremolo, volume slide, sample offset, pattern delay and binary tracker formats are unsupported. Unknown commands fail validation before PCM rendering. Tempo and speed belong to the composition. A new compilation picks up edits.

A composition contains 1–8 patterns of 1–16 rows and an order list of 1–16 entries. The compiler validates even unused patterns. Each pattern independently admits at most 128 expanded events. The tempo limits give a maximum of 192,000 frames per pattern. Up to 196,608 source bytes can be copied into one chip score with the longest drum at every event. The immutable upstream ceilings are 384,000 frames, 128 events and 262,144 source bytes. The complete order limit is 1,536,000 stereo frames, or 6,144,000 PCM bytes. Validation precedes PCM allocation. [Compiler](../game/tracker.js)

## Phrase boundaries

Each phrase starts with fresh voice and LED-filter state. Order rendering concatenates the phrase frames without scheduling gap or overlap. It caches identical compiled pattern references for the duration of the operation. Range rendering reconstructs the filter prefix within the requested phrase. The output of a split call therefore matches the same range of the complete order exactly, including splits across phrase boundaries. Repetition starts the score again at frame zero. Very long user-authored envelopes can produce an audible interruption at phrase end. The shipped orders have measured boundary steps up to 15 PCM units, about 0.046% of full scale. [Upstream interfaces](AUDIO_AUDIT.md)

## Reference measurements

Run the following from the repository root with Node 22 or newer.

```sh
node --test tests/tracker.test.mjs
node --expose-gc tests/tracker-qualification.mjs 1000
```

The qualification compiles three instrument auditions, one Copper phrase and all six orders twice with fresh renderer objects. It compares two full PCM digests with the digest of a partitioned pass. Bytes are stereo interleaved, signed 16-bit little endian at 48 kHz. The digests, exact frame counts, partitions, level measurements and individual phrase-edge deltas are in the raw record. Low, mid, presence and high band RMS estimates use first-order low passes at 250 Hz, 2 kHz and 8 kHz and differences between their outputs. These overlapping band estimates describe spectral balance and have no acoustic calibration. [Reference and workload evidence](evidence/audio001/tracker-qualification.json)

Node 22.18.0 on the Ryzen 9 5950X produced 1,000 distinct arrangements, spanning **45,159,646 stereo frames per pass**. Each ran through four lanes, 18 source recipes across seeds, two generated patterns, three order entries, all four effect settings, varied tempos, gate times, rate indices and per-instrument noise seeds. Each independently reparsed and compiled copy reproduced every sample in two frame partitions. Largest absolute sample was 26,978. The arithmetic upper bound with these source definitions is 29,696 per speaker (two voices × 116 source magnitude × 64 volume × 2). Samples remained within this bound. Post-GC JavaScript heap readings at 100-seed intervals ranged from 5.33 MB to 5.44 MB.

The six complete production orders had zero full-scale samples. Their peaks ranged from 0.351 to 0.437, RMS from 0.050 to 0.098 and absolute DC offset stayed below 0.00018 on the unit scale. The Copper Edition yielded 737,280 stereo frames with PCM SHA-256 `9168be63cb5472517a07ff73b90820caa385e7159b640302c19690798d8c3917`. Median single-instrument generation cost 0.060 ms, Copper phrase compilation 0.674 ms and rendering that 1.92-second phrase 9.136 ms across seven warmed Node trials. Owner listening on the intended cabinet evaluates the arrangements and mechanical cue balance. The interrupted-release investigation and the corrected stage-boundary test remain available with their fixtures. [Investigations](evidence/audio001/tracker-investigations.json)
