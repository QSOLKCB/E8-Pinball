# v1.0.0 — THE LOST ARCADE COLLECTION

The release-hardening candidate starts from the actual v0.9.0 release commit `9d2dc3b55510da15fffd6ef77d1783d668d201e2`. No gameplay, table geometry, audio, legacy verifier, scoring or receipt identity is changed by this mission. Package version, cabinet footer and documentation now identify the 1.0.0 candidate; the v0.9.1 proposal was folded into the published v0.9.0.

## Exact-commit automated gate

Use a clean checkout with Node 22 or newer, Git, and local Chromium/Chrome. No npm installation is necessary. Use a new directory outside the checkout with an existing parent. The runner refuses a dirty checkout or an existing evidence directory. Specify CHROME if the executable is not google-chrome.

```sh
CHROME=chromium node scripts/release-qualification.mjs --out /tmp/e8-v100-evidence
```

The full run executes all stages without treating a short sampling run as release qualification:

| Gate | Contract |
| --- | --- |
| Runtime identity | Byte-identical Git paths under game/ and vendor/ vs v0.9.0 |
| Regressions | Every tests/*.test.mjs file using native Node |
| Complete collection | 64 completed games (8 machines × 4 modes × 2 profiles), real stock drains, score ledger, independent exact same-runtime receipt reconstruction |
| Multiball activation | 16 three-live-ball release witnesses (8 tables × 2 profiles), up to 12 public-input seeds per pair, independently reconstructed including unsuccessful attempts |
| Seeded mechanics | 1,000 games, swept contacts and route trials per mechanical profile |
| Rules and collection | 1,000 match, multiball and new-collection seeded runs each; existing bounded workloads report partial games as such |
| Audio | 1,000 tracker, mechanical-audio and lifecycle trials each; mix regression |
| Creator | Native CLI project validation and completed practice receipt verification |
| Distribution | Two read-only native standalone builds must equal committed bytes |
| Browser | Hosted and disconnected standalone suites, 120-second live benchmark, replay/audio matrix |
| End of run | Clean unchanged checkout, commit/tree and unchanged standalone |

The complete matrix driver retains a receipt for every case and the attempted tick/mask and state on failure; a partial game is a matrix failure. Its seeded controller launches at varying strengths, uses modest flipper input for the first 900 ticks of a continuous playing interval, then releases the bats. It exercises ordinary recorded inputs only. Completion and multiball activation are distinct. No single controller proves reachability of every shot. The separate release-multiball driver searches bounded public-input seeds for a real three-live-ball release on every table and profile, independently reconstructing each attempt and checking slot identity, lock count and activation. The broader collection and multiball workloads also report activation coverage.

`--smoke` uses 16 trials for the other workloads (56 collection runs), retains the full 64-case completion and 16-case activation matrices, omits the 120-second browser benchmark and browser replay matrix. A smoke success is explicitly NOT a release pass. `--headed` selects visible Chrome. `--standalone-http` opts into loading the standalone over loopback and then disconnecting the network if local-file navigation is blocked. That evidence does not establish direct file launch.

The runner does not install packages, merge, tag or publish. It executes all applicable independent stages even after one fails; browser testing is skipped on a package mismatch. Each subprocess has a 45-minute maximum. If interrupted, the last flushed report remains running/incomplete, never a successful release gate. It records the commit and tree, runtime, timestamps, individual commands, exit codes/signals, stdout/stderr and SHA-256 hashes for evidence. Local failure paths are isolated where existing workloads support them. Existing audio/other tools may additionally print paths to temporary failure evidence. A full pass is automated qualification only. Run on the exact candidate; if any source changes, rerun. The report is not a signed attestation and cannot authorize release.

The workflow template [.github/release-checks.yml](../.github/release-checks.yml) is deliberately not an installed workflow. The owner can install it under .github/workflows/ with workflow-write access. Do not treat an inactive template or absent Actions run as green CI.

## Owner gate

Complete [OWNER_ACCEPTANCE.md](OWNER_ACCEPTANCE.md) on actual desktop hardware, keyboard, touch and controller as applicable. Preserve the exact candidate SHA, device details, observations, receipts and any failures. Resolve release-blocking defects and requalify the corrected SHA before tagging. No automatic owner approval, no invented physical results.

The v0.8.0 cross-runtime floating-point caveat remains: exact same-runtime digest verification is the contract, not universal bit-identical execution between JavaScript runtimes. Preserve divergent receipts and characterize them; never weaken a verifier to make a gate pass.

## Evidence boundaries

Historical adapter and native evidence from previous releases remains in its original locations. New release evidence must identify the tested source. An adapter assay is useful for deterministic kernel coverage but is not native Node, actual browser or physical-device evidence.

## Executed candidate evidence (adapter)

The complete-game matrix was executed against source/package commit `901b1371f1ac7153d96f263a9c558d1d3ac56e0a`: 64/64 completed cases, 465,098 simulated and replayed ticks, 240 real stock drains, 24 saves, 64 ranking categories and zero divergences. All seven historical replay fixtures, the eight-round championship and custom-practice witness verified. [Full matrix receipts](evidence/v100/matrix-adapter.json).

The activation gate was executed against `d739302f7870f661ff65d8cc25c755f5948ae992`: 16/16 pairs reached three live balls, 19 bounded attempts, 83,646 simulated and independently reconstructed ticks. [Activation receipts](evidence/v100/multiball-adapter.json). All 64 protected game/vendor Git blobs match the published v0.9.0 baseline. The standalone retains all 58 embedded runtime modules byte-for-byte; only the release footer changed.

These are isolated V8 adapter results, not native Node or Chromium qualification. The 1,000-trial workloads, native release runner, direct-file browser and owner acceptance are still open. The release candidate must not be represented as fully qualified based on these results alone.

## Full native qualification (owner-supplied, 2026-12-03 Adelaide time)

The full native qualification report for `651e740823cc5d94ad9175481cc01cb3f096f3fb` reports **23/23 stages passed**, including 139 native regressions, complete 64-case matrix, 16 activation pairs, extended endurance, direct disconnected file browser qualification and the 12-configuration replay matrix. The archive and all 48 indexed files were independently verified against their SHA-256 hashes. See [native qualification summary](evidence/v100/native/README.md) and [complete file checksum manifest](evidence/v100/native/SHA256SUMS). The previously recorded adapter results remain historical, not substituted for the native counts. The archive itself still requires owner-side binary preservation; no owner physical acceptance or release authorization is asserted.
