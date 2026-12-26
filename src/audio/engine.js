// Original procedural engine/effects synthesis; no recordings or music.
export class RaceAudio {
  constructor(){this.ctx=null;this.level=.65;this.active=false;this.lastGear=1;this.lastDamage=0}
  async start(){try{if(!this.ctx){const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return false;const c=this.ctx=new AudioContext();
    this.master=c.createGain();this.master.gain.value=0;this.master.connect(c.destination);
    this.engine=c.createGain();this.engine.gain.value=.18;this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=480;
    this.filter.connect(this.engine);this.engine.connect(this.master);
    this.oscs=['sawtooth','triangle','sine'].map((type,i)=>{const o=c.createOscillator();o.type=type;const g=c.createGain();g.gain.value=[.20,.30,.25][i];o.connect(g);g.connect(this.filter);o.start();return o});
    const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate);let seed=98765;const samples=buffer.getChannelData(0);for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=(seed/4294967296)*2-1}
    this.noises=['bandpass','lowpass','highpass'].map((type,i)=>{const s=c.createBufferSource();s.buffer=buffer;s.loop=true;const f=c.createBiquadFilter();f.type=type;f.frequency.value=[1000,180,2600][i];const gain=c.createGain();gain.gain.value=0;s.connect(f);f.connect(gain);gain.connect(this.master);s.start();return gain});
  }await this.ctx.resume();this.active=true;this.setVolume(this.level);return true}catch{return false}}
  setVolume(value){this.level=Math.max(0,Math.min(1,value));if(this.ctx)this.master.gain.setTargetAtTime(this.active?this.level*.65:0,this.ctx.currentTime,.07)}
  mute(){this.active=false;if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.04)}
  bump(size){if(!this.ctx||!this.active)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(110,c.currentTime);o.frequency.exponentialRampToValueAtTime(35,c.currentTime+.15);g.gain.setValueAtTime(Math.min(.25,size),c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.18);o.connect(g);g.connect(this.master);o.start();o.stop(c.currentTime+.2)}
  update(car,weather,cam='chase'){if(!this.ctx||!this.active||!car)return;const t=this.ctx.currentTime,rpm=Math.max(800,car.rpm||900),speed=Math.abs(car.speed||0),load=car.controls?.throttle||0;const base=rpm/60*(car.vehicle?.class==='HYPERCAR'?3:4);
    this.oscs[0].frequency.setTargetAtTime(base,t,.025);this.oscs[1].frequency.setTargetAtTime(base*1.99,t,.04);this.oscs[2].frequency.setTargetAtTime(base*.5,t,.04);
    this.filter.frequency.setTargetAtTime(240+rpm*.11+load*600,t,.05);this.engine.gain.setTargetAtTime((.13+load*.21)*(cam==='cockpit'?.65:1),t,.04);
    this.noises[0].gain.setTargetAtTime(Math.min(.23,Math.abs(car.slip||0)*.22),t,.05);this.noises[1].gain.setTargetAtTime(Math.min(.12,speed/500),t,.08);this.noises[2].gain.setTargetAtTime((weather?.rain||0)*.06,t,.09);
    if(car.gear!==this.lastGear){this.bump(.07);this.lastGear=car.gear}if((car.damage||0)>this.lastDamage+.015)this.bump(.22);this.lastDamage=car.damage||0;
  }
}
