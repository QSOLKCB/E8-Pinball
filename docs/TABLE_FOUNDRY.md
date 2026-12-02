# E8-FOUNDRY-001 — The Table Foundry

Baseline: v0.8.0, 52a01869f94ab5cc09ab699041abb69ae2d347aa.

## Authoring

Open Table Foundry. Choose any of the eight released machines in the source-template selector to load a fresh clone immediately. The selector, project JSON, geometry handles, canvas and practice all follow the applied project. Reset to template restores the selected source. Replacing an edited project or unapplied draft requires confirmation; cancelling preserves the current project and restores its source selection. Import, JSON apply and local reload also synchronize the selector. Select a geometry handle (bumper, target, switch, bat pivot, rail endpoint or elevated route node). Click near a handle to select it; click elsewhere to move the selected handle in the plan, or enter exact X/Y/Z values and Move selected. The full JSON editor allows editing the dimensions of individual hardware, rest/active angles, route node list, widths and material parameters, name, author and three theme colours. Add/remove passive guide rails, bumpers and auxiliary bats within limits. Apply the draft before test play, save or export. Invalid edits do not replace the last valid project. Save is explicit and local; export/import does not require a network.

The fixed 360 × 494 cabinet footprint, 6-unit ball, drain, spring shooter, enclosure and divider remain protected. A project has eight targets, three rollovers, 2–5 bumpers, 2–4 bats and one elevated route. The first two bats are left/right; auxiliaries share those inputs. Editable ground rails are bounded to 80. Route mouth shoes are derived from the route rather than supplied by the creator. Structural validation checks finite bounds, hardware IDs, strict data fields, lower bat tip clearance (12-unit diameter plus four units), sampled bat sweep and guide bounds, elevation transitions and production route validation. It does not prove all shots are reachable, eliminate every trap or establish play balance.

## Creator interoperability

The JSON project is data-only, schema 1, kind `e8-table-project`. The sourceTable is provenance (one of eight IDs), not an instruction to load remote code. The geometry is explicit. Coordinates use top-left origin, X right, Y down, Z above field, table units and radians. All text is bounded and no URLs, scripts, external assets or custom code fields are interpreted. Import is limited to 128 KiB. The compiler canonicalizes field order, normalizes negative zero and theme case, and recursively freezes the compiled result. The project digest is a deterministic FNV-1a divergence checksum, not a signature. The runtime compiler is authoritative beyond the interchange schema.

| Field | Meaning |
| --- | --- |
| kind, schemaVersion | e8-table-project, 1 |
| name, author, sourceTable | 1–40, 1–60 characters; source template ID |
| theme | Three six-digit hex colours |
| mechanics, bumperKick | Production material parameters and 0–4 pop impulse |
| rails | Editable capsules {a:[x,y],b:[x,y],r,kind}; rail, return, sling |
| bumpers, targets, rollovers | {id,x,y,r,label}; contiguous IDs |
| flippers | {x,y,length,r,rest,active,control}; 0 left, 1 right |
| route | points [x,y,z], crest index, mouthWidth, wireWidth, railRadius, verticalGravity, rollingDrag, wallRestitution |

Tools can emit, normalize and validate JSON without a browser:

```sh
node scripts/table-foundry.mjs template orbital-relay > my-table.json
node scripts/table-foundry.mjs validate my-table.json
node scripts/table-foundry.mjs normalize my-table.json > normalized.json
node scripts/table-foundry.mjs verify-practice e8-foundry-practice.json
```

The example [project](../tests/fixtures/foundry-project.json) and [practice receipt](../tests/fixtures/foundry-practice.json) are portable fixtures. No upstream VANILLAJS format adapter is claimed; this is the E8 creator contract for external authoring tools.

## Practice isolation

Test play runs the existing production 120 Hz/three-substep classic kernel with a repeatable bank bonus, Arcade or Precision, seed 1 in the UI. Custom definitions are immutable and bound by a WeakMap to individual simulation states; the official catalogue never registers a ninth ID. Multiple custom simulations may coexist. The practice cabinet is silent, solo and unranked. Keyboard and touch controls are local to the dialog; pause, blur, hidden and close cancel input. The ordinary cabinet is paused and must be resumed explicitly. No custom ranking, championship admission, audio editing, multiball or Replay Theatre playback is provided in this first foundry release.

Practice receipts use kind `e8-foundry-practice`, schema 1 and mechanics identity `foundry-practice-1`. They embed the full canonical project and project digest, profile, seed, ordered input changes, tick count, score, phase and final state digest. Both partial and complete runs are verifiable. Ten-minute (72,000 tick) and 2 MiB caps. Verification reconstructs the original practice state with exact digest comparison; the v0.8 cross-runtime floating-point portability caveat still applies. Importing a practice receipt never publishes scores.

## Qualification

```sh
node --test tests/*.test.mjs
node scripts/table-foundry.mjs validate tests/fixtures/foundry-project.json
node scripts/table-foundry.mjs verify-practice tests/fixtures/foundry-practice.json
node scripts/offline.mjs
git diff --exit-code -- dist/e8-pinball.html
node scripts/browser.mjs
```

Owner acceptance: edit an elevated path and lower hardware, clone each template, play and export, import into a disconnected standalone, verify receipts and confirm ordinary score/championship isolation. Structural validity is not a playability certificate. Physical device and native browser results are distinct from adapter evidence.

## Recorded adapter evidence

[Qualification record](evidence/foundry001/adapter.json) identifies tested source/package commit `b018e44f8bf9ad5895f178ff5854edd5006a57bc`. Six focused test bodies passed, eight template clones compiled, 16 template/profile practice recordings reconstructed, all seven historical fixtures retained their digests, and the edited demonstrator completed in 2,070 ticks with 4,425 score (digest `2c6f94b0`). Championship verification: passed, eight rounds, 2213 points. Browser contract syntax checked; native Node/CLI, Chromium, packager byte comparison and owner play remain separate gates. Standalone: 58 modules, 631,189 bytes.

Machine-readable structural schema: [schemas/e8-table-project.schema.json](../schemas/e8-table-project.schema.json). The compiler additionally enforces semantic constraints not expressible in the structural schema.

## Template selector correction

The original selector only changed a pending dropdown value, leaving the applied project unchanged until Clone template was clicked. The correction makes selection immediately load a validated clone, guards edits with confirmation and synchronizes source selection after all successful applies. [Regression evidence](evidence/foundry001/template-selection.json) reproduces the original mismatch and exercises all eight switches through the actual packaged panel handlers using DOM/canvas/storage doubles. Native browser qualification remains separate.
