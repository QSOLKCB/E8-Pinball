// SPDX-License-Identifier: Apache-2.0
const KEY = 'qsol.e8-pinball.listening.v1';
const defaults = Object.freeze({music:true,effects:true,volume:.5,track:'arcade',effectsStyle:'arcade',copper:true});

// Listening preferences live under their own key, outside the score and replay formats.
export function loadListening(trackIds,storage) {
  const settings = {...defaults};
  if(!trackIds.includes(settings.track)) settings.track=trackIds.includes('copper')?'copper':trackIds[0];
  try {
    const raw = (storage ?? window.localStorage).getItem(KEY);
    if (!raw || raw.length > 512) return settings;
    const data = JSON.parse(raw);
    for (const name of ['music','effects','copper']) {
      if (typeof data?.[name] === 'boolean') settings[name] = data[name];
    }
    if (Number.isFinite(data?.volume) && data.volume >= 0 && data.volume <= 1) settings.volume = data.volume;
    if (trackIds.includes(data?.track)) settings.track = data.track;
    if (['steel','arcade'].includes(data?.effectsStyle)) settings.effectsStyle=data.effectsStyle;
  } catch { /* The cabinet can use session settings when storage is unavailable. */ }
  return settings;
}

export function saveListening(settings,storage) {
  try { (storage ?? window.localStorage).setItem(KEY,JSON.stringify(settings)); } catch { /* Session only. */ }
}
