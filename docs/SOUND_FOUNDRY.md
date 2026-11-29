# Sound Foundry

Open **Sound Foundry** in the cabinet menu. A live game pauses. The four workbenches share the production instrument, tracker and mechanical kernels. The Foundry keeps its draft in memory across menu visits. Export JSON before closing or reloading the page to keep a copy. Selecting a catalogue composition or restoring its original replaces the current tracker draft and bank.

## Instrument bench

Select a voice, MIDI note, volume (0–64) and Paula channel. Channels 0 and 3 play on the left and channels 1 and 2 on the right. The panel shows the signed eight-bit source waveform, its byte length and its adjacent sample difference across a loop boundary. Percussion displays its single source sample. Period is the integer PAL playback divider. The displayed reference frequency assumes a 32-sample cycle. Percussion uses the same divider to change the playback rate of its one-shot sample.

Attack, decay and release select sixteen rate entries. Sustain is a level from 0 to 15. The envelope display samples the mixer's linear, integer-quantized model, including the attained gate-off level. Noise seed is an unsigned 32-bit integer and affects the instruments that use noise. The full instrument model and rate table are in the [tracker guide](TRACKER.md).

**Audition** renders and plays the current selection. **Loop** repeats that audition, including its gate and release. Each instrument edit also applies to that instrument wherever it appears in the open tracker composition.

## Tracker workstation

Select a composition and pattern. Click a channel cell or use the arrow keys in the grid to select a row and channel. Enter focuses the MIDI note field. Delete clears the selected cell. Edit note, instrument, volume, gate percentage, span and effect, then click **Write cell**. Row labels are hexadecimal. The editable order list takes zero-based decimal pattern numbers separated by spaces or commas.

**Duplicate pattern** makes a new pattern with the current notes. Enter its index in the order list to play it in the arrangement. **Playback and WAV** selects the current pattern or the complete order. **Reset composition** restores the catalogue arrangement and bank. Imported projects with custom identifiers reset to Eightfold: Copper Edition. JSON export can carry the complete composition and bank, a single pattern and its bank, or its order list. A pattern import replaces the selected pattern. Conflicting definitions for an existing instrument ID require a complete composition import or an explicit instrument import.

## Mechanical bench

Choose a mechanism and a material. Strength scales its impact. Pan places the result between left and right. Adjust resonance, contact duration in seconds, damping and noise mix. The rolling preset also responds to ball speed in playfield units per tick and to the field, brass-ramp or chrome-wire layer. A recorded preset includes its unsigned noise seed. The bench renders a bounded stereo sample using the cabinet's modal and noise synthesis. Audition gain and device resampling can affect the sound you hear.

## E8 root study

The geometry module supplies 240 distinct integer vectors, each with squared norm eight at twice conventional root scale. The first 112 have two nonzero coordinates of magnitude two. The other 128 have eight coordinates of magnitude one and an even number of negative coordinates.

One original score reads one selected vector from left to right. Its eight coordinate positions select intervals of 0, 2, 3, 5, 7, 9, 10 and 12 semitones. A zero leaves a rest on the lead channel. A positive coordinate adds the interval to the selected tonic and a negative one subtracts it. The attack volume is 24 plus eight times the magnitude. Inverting a root reflects the lead line about its tonic. A bass pulse and a quiet fifth supply a metrical reference. The Dorian intervals, hard-panned voices, timbre and eight-row metre are compositional choices. The mathematical inputs, artistic mapping and produced notes can be inspected in [the implementation](../game/foundry-format.js).

## Signal inspection

After a render, the amber scope shows signed stereo extrema in successive frame buckets. Readouts include the frame count, duration, peak, RMS, DC and count of samples at either signed-16 endpoint. Peak, RMS and DC divide signed samples by 32,768. Full-scale observations can include an accurately represented endpoint. The frame slider inspects the assigned tracker channels, gate stage and voice count, or the single mechanical allocation. During audition it follows the Web Audio context clock. Stereo PCM is canonical at 48 kHz. Preview playback applies gain 0.65. A music phrase can reach its end while a physical device is still draining its output buffer.

The Foundry caches one canonical render and its two-channel browser buffer. It owns at most one active audition source and one context. Stop, blur, visibility loss, changing workbenches and editing a sounding parameter cancel playback. Closing the panel disconnects the source, closes its context and drops the scope, cached PCM and browser buffer. Re-entry retains the draft. The cabinet and Physics Laboratory own their respective gameplay and experiment data separately.

## Portable content and verification

Local UTF-8 JSON files have three top-level fields named `schema`, `kind` and `data`. Schema is `e8.sound.v1`. There is no executable or external sample reference.

| Kind | Data |
| --- | --- |
| `instrument` | One complete procedural instrument definition |
| `pattern` | `pattern` and `bank` |
| `order` | `order` and originating `patternCount` |
| `composition` | `track` with patterns and order, and complete `bank` |
| `mechanical` | One complete mechanical preset |
| `sonification` | `root`, `tonic`, `tempo` and complete `instrument` |
| `receipt` | Renderer identity, configuration, signal measurements and digest |

Each document is limited to 256 KiB before JSON parsing. The structural pass limits nesting to 22 levels, total values to 20,000, array length to 256 and object fields to 48. It rejects accessor properties, unsafe names, sparse arrays, unexpected own properties and non-plain data. Kind-specific validation imposes tighter limits. The tracker accepts 1–24 instruments, 1–8 patterns of 1–16 rows, four cells per row and up to 16 order entries. The compiler limits each pattern to 128 expanded events and the assembled order to 32 seconds. Unrecognised schemas or commands fail validation. An imported frame count never sizes the PCM allocation.

**Save WAV** exports the selected signal as RIFF/WAVE integer PCM. The 44-byte header describes two interleaved channels, 48,000 Hz, 16 signed little-endian bits per channel, block alignment four, byte rate 192,000. Maximum render length is 1,536,000 stereo frames. Maximum WAV size is 6,144,044 bytes.

**Save receipt** exports the game version, renderer version, immutable VANILLAJS revision, content ID, seed, sample rate, channel count and actual frame count. The complete source and its instrument definitions travel with the receipt. A music project uses seed zero at the transport level. Individual instrument seeds appear in its bank. SHA-256 covers interleaved signed-16 little-endian PCM bytes. The WAV header and audition gain are outside that hash. Receipt creation and verification use Web Crypto on a supported secure origin, localhost or standalone file.

Select the receipt using **Import JSON or verify receipt**. The Foundry validates the configuration, renders it independently, compares the measurements and PCM digest, and displays the verified frame count and full digest. Receipts describe the deterministic renderer in the stated runtime. They carry no signature of authorship. A local edit to a score, voice or receipt has no role in gameplay replay verification.

The portable schema describes the native E8 content format. Tracker module interchange with MOD, XM, S3M and IT, general-purpose sample editing and real-time spectral analysis are outside this version. All catalogue music and procedural sounds are original QSOL-IMC contributions under Apache-2.0.
