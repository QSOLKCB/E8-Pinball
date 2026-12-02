# v1.0.0 native qualification — owner-supplied run

**Automated gate: passed (23/23 stages). Owner acceptance: not assessed. Release authorized: false.**

The owner ran the full native qualification from a clean detached checkout. The supplied original archive `e8-v100-qualification.tar.gz` was independently read and checked against the owner's published hash. All 48 indexed files matched their recorded byte counts and SHA-256 hashes; all 23 stage stdout/stderr hashes and successful process exits matched the qualification report. The report itself is additionally hashed. [SHA256SUMS](SHA256SUMS) contains all 49 regular files in the archive, relative to the extracted `e8-v100-evidence-03` directory.

- Qualified source: `651e740823cc5d94ad9175481cc01cb3f096f3fb`.
- Qualified tree: `ecf74dece77201b33a3d16927d24675c63897b2b`.
- Published baseline: `9d2dc3b55510da15fffd6ef77d1783d668d201e2`.
- Start: 2026-12-02T20:07:03.193Z; finish: 2026-12-02T20:15:59.625Z (536.432 s).
- Node v22.18.0; Linux x64, kernel 7.0.0-44-generic, AMD Ryzen 9 5950X.
- Chrome 158.0.8127.36, headless, SwiftShader, 1440 × 900, scale 1, 48 kHz audio.
- Checkout and standalone unchanged.
- Original archive SHA-256: `f00a5daf53065a23c71777a0a2717937b26b7fad611f915cb81575378fc1c031`.
- Qualification JSON SHA-256: `587979c9821cefb761e0b6b53366ae030981549dd9a81adbfbeaa4be77df9e7f`.

The raw binary archive is intended to be preserved alongside this summary by the owner using the exact already-verified bytes. The GitHub text connector cannot read the local sandbox archive directly and direct GitHub access failed DNS resolution; the summary and checksum manifest do not replace the original logs. No code or package is changed by this evidence-only record.

## Native workload results

| Workload | Completed / observed | Simulated ticks | Reconstructed ticks |
| --- | --- | ---: | ---: |
| Complete game matrix | 64/64; 240 drains; 24 saves | 460,341 | 460,341 |
| Multiball activation | 16/16 pairs; 20 attempts | 85,285 | 85,285 |
| Precision seeded games | 1,000 | 3,850,616 | 3,850,616 |
| Arcade seeded games | 1,000 | 3,831,244 | 3,831,244 |
| Matches | 1,000; 1,500 player games | 5,729,916 | 5,729,916 |
| Multiball endurance | 756/1,000 completed; 244 bounded partial runs | 16,067,617 | 16,067,617 |
| Collection endurance | 839/1,000 completed; 161 bounded partial runs | 13,170,999 | 13,170,999 |
| Total across these seven workloads | Includes bounded partial runs | 43,196,018 | 43,196,018 |

Native regression: **139/139**, no failures, skips or cancellations. Zero replay divergences in the listed same-runtime workloads. The native totals differ from the earlier adapter assay; retain both with their distinct runtime identity. The multiball endurance reported 7,155 locks, 2,998 starts, 14,907 jackpots and 28,359 collisions. The complete matrix retains all 64 ranking identities. Both profiles each ran 1,000 rail and 1,000 moving-bat contact trials, repeated; maximum analytic position error 2.006122933287951e-9 units, zero observed passive energy gain. Both route workloads each ran 1,000 repeated cases: 500 returns, 500 rollbacks, 80,564 ticks per pass, 1,191 lateral wall contacts.

Tracker: 1,000 seeded independent round trips, 45,159,646 checked stereo frames, four simultaneous voices. Mechanical audio: 1,000 sequences, 4,999,600 frames per pass, two passes, zero clipped samples. Audio lifecycle: 1,000 trials, 942 closures, 58 simulated refused activations, zero invariant failures. Bounded stress intentionally exercises stealing/dropping; do not claim zero drops in the stress fixtures. Native sustained browser playback had zero dropped/stolen/late cues. Mix stress peak 0.979961 FS, zero clipped samples.

Creator project digest 5aefb697, completed practice 2,070 ticks, score 4,425, digest 2c6f94b0.

## Browser and distribution

Hosted and direct disconnected file both completed the cabinet at 28,675 points, digest 1ccd6c8b, duel 41f1d633, Foundry practice ece12990, championship 221,475 score / 2,213 points. Hosted requested 60 resources; file requested one. Both had muted audio RMS 0. The browser replay matrix passed 12 configurations, live precision reference dfa6be53, historical a974c90d, Arcade reference 68108275.

| Performance | Observed |
| --- | ---: |
| Cached rendering, 150 frames | 60.0048 FPS |
| Draw submission p95 | 0.20 ms |
| Diagnostic overlay p95 | 0.20 ms |
| Sustained duration | 120.0118 s |
| Sustained callbacks | 7,201 |
| Live callbacks | 7,136 |
| Sustained mean cadence | 60.0024 FPS |
| Sustained callback interval p95 | 16.80 ms |
| Sustained maximum interval | 16.80 ms |
| Sustained completed games | 1 |
| Sustained audio dropped / stolen / late | 0 / 0 / 0 |

These are software-rendered callback and CPU submission measurements, not physical scanout, GPU completion or hardware input latency. Physical listening, touch and controller acceptance remain owner gates.

Both native read-only builds matched committed distribution: 58 modules, 634,213 bytes, SHA-256 `bd7eecd1e3096b2c37d1caf142440022ba07241135eb4f75485a90b6dfdb1d24`.

## Preservation and release gate

Verify the original archive hash before extraction; after extracting into a fresh directory run `sha256sum -c SHA256SUMS` using this manifest inside the extracted evidence directory. The archive is the primary receipt; this summary is derived. Exact SHA review of the final PR, owner acceptance, merge and tagging remain separate.
