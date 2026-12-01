// SPDX-License-Identifier: Apache-2.0
const KEY = 'qsol.e8-pinball.scores.v1';
const PROFILE_KEY = 'qsol.e8-pinball.flippers.v1';
function scoreKey(profile) {
  if(profile==='precision') return KEY;
  if(profile==='arcade') return KEY+'.arcade';
  throw RangeError('Unknown flipper profile');
}
export function loadFlipperProfile(storage) {
  try {return (storage ?? window.localStorage).getItem(PROFILE_KEY)==='precision'?'precision':'arcade';}
  catch {return 'arcade';}
}
export function saveFlipperProfile(profile,storage) {
  scoreKey(profile);
  try {(storage ?? window.localStorage).setItem(PROFILE_KEY,profile);} catch { /* Session only. */ }
}
const valid = n => Number.isSafeInteger(n) && n >= 0;

export function loadScores(storage,profile='precision') {
  const key=scoreKey(profile);
  try {
    const raw = (storage ?? window.localStorage).getItem(key);
    if (!raw || raw.length > 512) return [];
    const scores = JSON.parse(raw);
    if (!Array.isArray(scores) || scores.length > 5 || !scores.every(valid)) return [];
    return scores.sort((a, b) => b - a);
  } catch {
    return [];
  }
}

export function addScore(scores, score, storage,profile='precision') {
  const key=scoreKey(profile);
  if (!valid(score)) return scores;
  // The session list can include scores from a failed write. Merge overlapping
  // rankings without doubling entries that are already present on disk.
  const disk = loadScores(storage,profile);
  const pending = scores.slice();
  for (const n of disk) {
    const match = pending.indexOf(n);
    if (match >= 0) pending.splice(match,1);
  }
  const next = [...disk, ...pending, score].sort((a, b) => b - a).slice(0, 5);
  try {
    (storage ?? window.localStorage).setItem(key, JSON.stringify(next));
  } catch { /* The cabinet still has the current session's scores. */ }
  return next;
}
