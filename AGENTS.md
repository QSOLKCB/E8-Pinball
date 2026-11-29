# Working on E8 Pinball

Run commands at the repository root with Node 22 or newer. Serve index.html from a static server to develop. Run `node --test tests/*.test.mjs` after changing logic and `node scripts/offline.mjs` after changing the module graph. Read docs/VERIFICATION.md for the browser and endurance checks.

Keep simulation at 120 ticks per second. Route device inputs through the recorded bit mask. Keep clocks, browser storage, randomness, sound and rendering out of the simulation. Review table collider and visible hardware changes together. Increment the table revision when changing a shipped table's semantics and keep replay compatibility explicit.

Use relative paths. Ship local assets and native ES modules. Preserve the upstream notices, source paths and hashes when adapting code. Update vendor/ENGINE_PIN.json when changing a pin. Avoid introducing runtime packages. Keep artwork, audio and rules original. Owner approval is required to merge, tag or publish a release.

For Mechanical Precision, keep the tagged legacy verifier byte-identical and validate new receipts against their complete physics configuration. Drive experiments through production kernels. Preserve failing seeds and input prefixes before tuning. Keep experiment state and high scores independent. Run the separate seeded game, contact and route workloads described in docs/VERIFICATION.md.

For Copper, Paula & Steel, produce canonical stereo signed-16 little-endian PCM at 48 kHz. A gameplay tick spans exactly 400 sample frames. Keep device time and all presentation caches outside the recorder. Preserve the classic Eightfold score. Qualify a change to a renderer, tracker effect, instrument or material mapping against the seeded workloads and PCM references in docs/VERIFICATION.md. Intentional PCM changes require a renderer version decision and updated evidence. Exercise the Sound Foundry, muting, disconnected export and teardown with the browser harness.
