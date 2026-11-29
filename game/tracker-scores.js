// SPDX-License-Identifier: Apache-2.0
// Original Geometry Machine scores. Pitches are MIDI notes and all onsets use tracker rows.
// Each section names a bass root, upper chord intervals and a written lead line.
import {freezeTree} from './tracker-values.js';

const arrangements = [
  {id:'copper',title:'Eightfold: Copper Edition',tempo:125,speed:6,
    instruments:['sub','copper','triangle'], bass:[[0,0,4],[6,12,2],[8,0,4],[14,7,2]],
    lead:[2,5,9,12,14], harmony:[0,2,4,6,8,10,12,14], drum:'break',order:[0,1,0,2,0,1,3,2],
    sections:[['Octant',43,[0,7,10,15],[67,70,69,62,65]],['Glass',39,[0,7,12,16],[67,65,63,58,62]],
      ['Mirror',46,[0,4,7,12],[70,74,72,69,67]],['Copper',41,[0,7,10,16],[65,69,67,60,62]]]},
  {id:'weyl',title:'The Weyl Ascent',tempo:142,speed:6,
    instruments:['reactor','paula','weyl'],bass:[[0,0,3],[4,7,2],[7,12,1],[8,0,3],[12,7,2],[15,12,1]],
    lead:[0,3,6,10,12,15],harmony:[2,5,8,11,14],drum:'climb',order:[0,1,0,2,1,3],
    sections:[['Foot',40,[0,3,7,10],[64,67,69,71,67,69]],['Rise',43,[0,4,7,11],[67,69,71,74,71,73]],
      ['Switchback',45,[0,3,7,10],[69,72,74,76,72,74]],['Crest',47,[0,4,7,10],[71,75,78,81,78,75]]]},
  {id:'steel',title:'Resonant Steel',tempo:109,speed:6,
    instruments:['bass','steel','saw'],bass:[[0,0,3],[3,0,1],[7,7,1],[9,0,2],[12,10,1],[14,7,1]],
    lead:[1,6,9,14],harmony:[3,7,10,15],drum:'press',order:[0,0,1,0,2,1,3,2],
    sections:[['Trough',33,[0,7,10,12],[57,64,60,55]],['Solenoid',38,[0,5,7,10],[62,65,57,60]],
      ['Rivet',36,[0,7,12,16],[60,67,64,62]],['Anvil',40,[0,3,7,10],[64,67,62,59]]]},
  {id:'lattice',title:'Beyond the Lattice',tempo:104,speed:6,
    instruments:['sub','choir','organ'],bass:[[0,0,7],[8,7,3],[12,12,4]],
    lead:[0,5,10,14],harmony:[0,3,5,8,11,13,15],drum:'orbit',order:[0,1,2,3,1,2,0,3],
    sections:[['Prism',37,[0,4,7,11],[65,68,63,60]],['Arc',39,[0,3,7,14],[66,70,65,61]],
      ['Far field',33,[0,4,7,11],[64,68,71,66]],['Return',44,[0,5,7,10],[68,70,66,63]]]},
  {id:'last',title:'The Last Ball',tempo:137,speed:5,
    instruments:['sub','weyl','copper'],bass:[[0,0,2],[3,0,1],[6,7,2],[8,0,2],[11,0,1],[14,12,2]],
    lead:[0,4,7,11,14],harmony:[2,6,10,14],drum:'clock',order:[0,0,1,2,0,3],
    sections:[['Spinner',43,[0,3,7,10],[62,58,57,55,58]],['Save',39,[0,4,7,11],[63,62,58,55,57]],
      ['Outlane',38,[0,3,7,10],[62,57,60,57,53]],['Held breath',38,[0,4,7,10],[62,60,57,54,57]]]},
  {id:'high',title:'High Score',tempo:126,speed:6,
    instruments:['bass','paula','gosset'],bass:[[0,0,4],[6,7,2],[8,12,4],[12,7,3]],
    lead:[0,3,6,8,12],harmony:[0,4,8,12],drum:'salute',order:[0,1,2],
    sections:[['Initials',43,[0,4,7,12],[67,71,74,79,78]],['Laurel',40,[0,3,7,12],[76,79,78,74,71]],
      ['Home',43,[0,4,7,12],[74,71,69,67,67]]]}
];
const drums = {
  break:[[0,'kick'],[2,'hat'],[4,'snare'],[6,'hat'],[8,'kick'],[11,'kick'],[12,'snare'],[14,'hat']],
  climb:[[0,'kick'],[3,'relay'],[4,'snare'],[7,'hat'],[8,'kick'],[10,'relay'],[12,'snare'],[15,'hat']],
  press:[[0,'impact'],[2,'relay'],[4,'snare'],[7,'kick'],[9,'relay'],[11,'impact'],[12,'snare'],[15,'relay']],
  orbit:[[0,'kick'],[3,'hat'],[6,'tom'],[8,'kick'],[11,'hat'],[14,'snare']],
  clock:[[0,'kick'],[2,'relay'],[4,'hat'],[6,'relay'],[8,'kick'],[10,'relay'],[12,'snare'],[14,'relay']],
  salute:[[0,'tom'],[3,'snare'],[6,'tom'],[8,'kick'],[12,'snare']]
};
const drumNotes={kick:53,snare:63,hat:70,relay:65,tom:56,impact:53};

function writePattern(arrangement, section, phrase) {
  const [name,root,chord,line]=section;
  const [bass,lead,harmony]=arrangement.instruments;
  const rows=Array.from({length:16},()=>[null,null,null,null]);
  function put(row,ch,note,instrument,volume,span=1,gate=70,effect='none') {
    rows[row][ch]={note,instrument,volume,span,gate,effect};
  }
  for (const [row,delta,span] of arrangement.bass) put(row,0,root+delta,bass,row%8===0?36:28,span,79);
  arrangement.lead.forEach((row,i)=>{
    const span=(arrangement.lead[i+1]??16)-row;
    put(row,1,line[i],lead,i===0?32:27,span,arrangement.id==='steel'?42:84);
  });
  arrangement.harmony.forEach((row,i)=>{
    const offset=(i+phrase)%4;
    const effect=arrangement.id==='high' && i<3?'arpeggio':'none';
    put(row,2,root+12+chord[offset],harmony,arrangement.id==='steel'?15:18,2,64,effect);
  });
  for (const [row,drum] of drums[arrangement.drum]) {
    const fill=phrase%2===1 && row===14;
    const instrument=fill?'tom':drum;
    const effect=fill?'retrigger':instrument==='relay'?'cut':'none';
    put(row,3,drumNotes[instrument],instrument,instrument==='hat'?12:30,1,82,effect);
  }
  return {name,rows};
}
export const TRACKS = freezeTree(arrangements.map(a=>({
  id:a.id,title:a.title,tempo:a.tempo,speed:a.speed,order:a.order,
  patterns:a.sections.map((s,i)=>writePattern(a,s,i))
})));
