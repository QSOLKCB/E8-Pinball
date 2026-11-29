// SPDX-License-Identifier: Apache-2.0
// Coordinates are twice the conventional roots. All arithmetic here is integral.
export function enumerateRoots() {
  const roots = [];
  for (let a = 0; a < 7; a++) {
    for (let b = a + 1; b < 8; b++) {
      for (const x of [-2,2]) for (const y of [-2,2]) {
        const root = Array(8).fill(0);
        root[a] = x;
        root[b] = y;
        roots.push(root);
      }
    }
  }
  for (let mask = 0; mask < 256; mask++) {
    const root = Array.from({length:8}, (_,i) => mask & (1 << i) ? -1 : 1);
    if (root.filter(x => x < 0).length % 2 === 0) roots.push(root);
  }
  return roots;
}
export const ROOTS = Object.freeze(enumerateRoots().map(Object.freeze));
