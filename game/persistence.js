// SPDX-License-Identifier: Apache-2.0
const KEY = 'qsol.e8-pinball.scores.v1';
const valid = n => Number.isSafeInteger(n) && n >= 0;

export function loadScores(storage) {
  try {
    const raw = (storage ?? window.localStorage).getItem(KEY);
    if (!raw || raw.length > 512) return [];
    const scores = JSON.parse(raw);
    if (!Array.isArray(scores) || scores.length > 5 || !scores.every(valid)) return [];
    return scores.sort((a, b) => b - a);
  } catch {
    return [];
  }
}

export function addScore(scores, score, storage) {
  if (!valid(score)) return scores;
  // The session list can include scores from a failed write. Merge overlapping
  // rankings without doubling entries that are already present on disk.
  const disk = loadScores(storage);
  const pending = scores.slice();
  for (const n of disk) {
    const match = pending.indexOf(n);
    if (match >= 0) pending.splice(match,1);
  }
  const next = [...disk, ...pending, score].sort((a, b) => b - a).slice(0, 5);
  try {
    (storage ?? window.localStorage).setItem(KEY, JSON.stringify(next));
  } catch { /* The cabinet still has the current session's scores. */ }
  return next;
}
