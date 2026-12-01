// SPDX-License-Identifier: Apache-2.0
const KEY = 'qsol.e8-pinball.listening.v1';
const defaults = Object.freeze({music:true,effects:true,volume:.5,track:'arcade',effectsStyle:'arcade',copper:true});
const fields=Object.keys(defaults);
function valid(name,value,trackIds) {
  switch(name) {
    case 'music':case 'effects':case 'copper':return typeof value==='boolean';
    case 'volume':return Number.isFinite(value)&&value>=0&&value<=1;
    case 'track':return trackIds.includes(value);
    case 'effectsStyle':return ['steel','arcade'].includes(value);
    default:return false;
  }
}
// Read historical snapshots first, then independent field overrides. Two
// tabs editing unrelated fields never perform a read/modify/write on one key.
export function loadListening(trackIds,storage) {
  const settings={...defaults};
  if(!trackIds.includes(settings.track))settings.track=trackIds.includes('copper')?'copper':trackIds[0];
  try {
    const raw=(storage ?? window.localStorage).getItem(KEY);
    if(raw && raw.length<=512) {
      const data=JSON.parse(raw);
      for(const name of fields)if(valid(name,data?.[name],trackIds))settings[name]=data[name];
    }
  } catch { /* Malformed or unavailable legacy storage. */ }
  for(const name of fields) {
    try {
      const raw=(storage ?? window.localStorage).getItem(KEY+'.'+name);
      if(raw!==null && raw!==undefined && raw.length<=512) {
        const value=JSON.parse(raw);
        if(valid(name,value,trackIds))settings[name]=value;
      }
    } catch { /* A bad override cannot suppress other preferences. */ }
  }
  return settings;
}
// Explicit snapshot API retained for import and historical tests. Field
// overrides take precedence; live cabinet edits use saveListeningField.
export function saveListening(settings,storage) {
  try { (storage ?? window.localStorage).setItem(KEY,JSON.stringify(settings)); } catch { /* Session only. */ }
}
export function saveListeningField(name,value,trackIds,storage) {
  if(!valid(name,value,trackIds))return;
  try {(storage ?? window.localStorage).setItem(KEY+'.'+name,JSON.stringify(value));}
  catch { /* Session only. */ }
}
