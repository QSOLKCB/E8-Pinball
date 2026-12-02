# E8-CABINET-001 — The Virtual Arcade Cabinet

Baseline: `4a31963233c3a917c2ca6cda7c5f47105440d209` (v0.5.0).

## Presentation contract

Open Cabinet from the menu. The Original preset retains the original flat steel cabinet and 720 × 988 canvas. Showroom uses inclined perspective, brass and warm lighting with reflective glass. Tournament uses a flat graphite service view. Compact uses a deep graphite view at 360 × 494 backing resolution. Each field can be customised independently.

The full table plane (including the existing layer-aware route and ball artwork) is projected as a single static CSS perspective plane at 17° or 27°. Side depth is represented by the rim shadow; glass and lighting are presentation overlays. This is 2.5D, not a new 3D engine, a camera-dependent physics solver or a cabinet geometry authoring tool. Touch controls remain outside the transform. No camera motion or flashes are added. Canvas backing resolution can be changed without modifying logical table coordinates; the renderer's cached static artwork is rebuilt only when backing dimensions change.

Presentation preferences are stored under `qsol.e8-pinball.cabinet.v1` as bounded enumerated fields. Missing, malformed, unknown and unavailable storage fall back safely; a failed save leaves the session usable. No change to physics, rules, input masks, replay identities, audio PCM or ranking keys.

## Hardware observation

The service panel reports CSS viewport and screen dimensions, device-pixel ratio, backing and displayed canvas dimensions, coarse pointer, reduced motion, touch capacity, connected standard gamepads and existing audio device state. It does not open an audio device or request additional permissions.

Start a 120-interval sample. The first animation-frame timestamp anchors the observation; subsequent callback intervals and CPU time spent in the production renderer draw call are summarized by mean callback rate, p50/p95/max intervals, intervals above 1.5 times the median, and p50/p95/max CPU draw cost. There is no calibration or universal FPS pass threshold. A window blur, hidden document, viewport change, presentation change, service close or timestamp discontinuity cancels an in-flight sample. A sample is for the paused/idle cabinet with the service dialog open; it is not a full-load gameplay benchmark. Browser callback rate is not monitor refresh/scanout; CPU draw submission is not GPU completion.

Focus the control probe to observe keyboard presses (A/D, Shift, arrows, Space, Z/X/N and Enter), pointer-downs and rising standard-gamepad controls. Counts do not estimate latency, polling frequency or hardware debounce. The normal cabinet input path ignores modal controls; active gameplay is paused. No raw input history, device IDs, browser user agent or audio fingerprint is retained. Nothing is sent to a server. Export a JSON receipt only through the operator's explicit action. The receipt includes current preferences and hardware context plus any completed or cancelled bounded observation, with the snapshot taken at measurement start.

## Qualification

```sh
node --test tests/*.test.mjs
node tests/multiball-stress.mjs 1000
node tests/match-stress.mjs 1000
node scripts/offline.mjs
git diff --exit-code -- dist/e8-pinball.html
node scripts/browser.mjs
```

The authored browser contract exercises both hosted and disconnected standalone presentation, preference storage, input isolation while paused, sampling, export and cancellation. Physical owner acceptance: 1920 × 1080 desktop, short portrait touch and gamepad; all three perspectives and both backing resolutions; record actual frame observations and verify a saved replay after changing appearance. Browser-driven synthetic frame intervals qualify contract behavior only, not physical performance. No native or physical claims are made without actual results.
