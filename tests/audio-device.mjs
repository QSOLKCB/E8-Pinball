// SPDX-License-Identifier: Apache-2.0
// Deterministic lifecycle fixture. It models ownership and the sample clock.
class Parameter {
  value=0;
  setTargetAtTime(value) {this.value=value;}
}
export function audioDevice({fail=false}={}) {
  const contexts=[],live=new Set();
  const counts={created:0,disconnected:0,started:0,buffers:0,closed:0};
  class Node {
    constructor() {counts.created++;}
    gain=new Parameter();
    pan=new Parameter();
    playbackRate=new Parameter();
    connected=false;
    connect(dest){this.connected=true;return dest;}
    disconnect(){if(this.connected)counts.disconnected++;this.connected=false;live.delete(this);}
    start(at=0,offset=0){
      this.at=at;
      this.end=this.loop?Infinity:at+this.buffer.length/48000-offset;
      live.add(this);counts.started++;
    }
    stop(){live.delete(this);}
  }
  class Context {
    constructor(){if(fail)throw Error('No device'); contexts.push(this);}
    currentTime=0;
    state='running';
    destination={};
    createGain(){return new Node();}
    createWaveShaper(){return new Node();}
    createStereoPanner(){return new Node();}
    createBufferSource(){return new Node();}
    createBuffer(n,length){
      counts.buffers++;
      const planes=Array.from({length:n},()=>new Float32Array(length));
      return {length,getChannelData:i=>planes[i]};
    }
    async resume(){this.state='running';this.onstatechange?.();}
    async close(){this.state='closed';counts.closed++;}
  }
  function advance(seconds) {
    const c=contexts.at(-1);
    if(!c || c.state!=='running')return;
    c.currentTime+=seconds;
    for(const n of live) if(n.end<=c.currentTime){live.delete(n);n.onended?.();}
  }
  return {Context,contexts,live,advance,counts};
}
