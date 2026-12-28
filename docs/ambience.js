import {equipment} from './classes.js?v=18';
import {HOUSES} from './sim.js?v=30';
const files={outside:'outside-rain.mp3',inside:'inside-rain.mp3',gravel:'foot-gravel.mp3',leaves:'foot-leaves.mp3',stone:'foot-stone.mp3',gear:'gear-clack.mp3',thump:'body-thump.mp3',shot:'shot-recorded.mp3',reload:'reload-recorded.mp3'};
const slots={gravel:6,leaves:7,stone:2,gear:6,thump:2};
export function shelterAt(x,z){return HOUSES.some(h=>!h[4]&&Math.abs(x-h[0])<h[2]/2&&Math.abs(z-h[1])<h[3]/2)}
export function stepSurface(x,z){return shelterAt(x,z)?'stone':Math.abs(x)<4.5||Math.abs(z)<3.35?'gravel':'leaves'}
export class FieldSound{
 constructor(ctx){this.ctx=ctx;this.buffers={};this.loops={};this.active=false;this.lastWeather=null;this.tracks=new Map();this.loading=false;this.played=0;this.recorded={shot:0,reload:0};this.master=ctx.createDynamicsCompressor();this.master.threshold.value=-9;this.master.knee.value=9;this.master.ratio.value=6;this.master.attack.value=.003;this.master.release.value=.13;this.master.connect(ctx.destination)}
 load(){
  if(this.loading)return;this.loading=true;
  for(const [key,file] of Object.entries(files))fetch('./'+file).then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()}).then(b=>this.ctx.decodeAudioData(b)).then(buf=>{this.buffers[key]=buf;if(this.active&&(key==='outside'||key==='inside'))this.loop(key)}).catch(()=>{});
 }
 start(){this.active=true;this.load();this.loop('outside');this.loop('inside')}
 stop(){this.active=false;for(const obj of Object.values(this.loops)){try{obj.src.stop()}catch{}}this.loops={};this.lastWeather=null;this.tracks.clear()}
 loop(key){
  if(!this.active||this.loops[key]||!this.buffers[key])return;
  try{const src=this.ctx.createBufferSource(),gain=this.ctx.createGain(),filter=this.ctx.createBiquadFilter();src.buffer=this.buffers[key];src.loop=true;filter.type='lowpass';filter.frequency.value=key==='inside'?1850:6500;gain.gain.value=0;src.connect(filter).connect(gain).connect(this.master);src.start();this.loops[key]={src,gain};this.lastWeather=null;}catch{}
 }
 weather(listener,paused=false){
  if(!this.active||!listener)return;
  const inside=shelterAt(listener.x,listener.z),mode=paused?'pause':inside?'inside':'outside';if(mode===this.lastWeather)return;this.lastWeather=mode;
  for(const [key,node] of Object.entries(this.loops)){const vol=paused?.018:key==='inside'?(inside?.085:.009):(inside?.018:.095);node.gain.gain.setTargetAtTime(vol,this.ctx.currentTime,.45)}
 }
 cue(key,volume=1,pan=0,rate=1){
  if(!this.active||this.ctx.state!=='running'||!this.buffers[key]||volume<=.005)return false;
  try{const b=this.buffers[key],src=this.ctx.createBufferSource(),g=this.ctx.createGain();src.buffer=b;g.gain.value=volume;src.playbackRate.value=rate*(.94+Math.random()*.12);
   src.connect(g);if(this.ctx.createStereoPanner){const p=this.ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p).connect(this.master)}else g.connect(this.master);
   const count=slots[key]||1,offset=Math.floor(Math.random()*count)*.48;src.start(0,Math.min(offset,Math.max(0,b.duration-.1)),Math.min(.455,b.duration-offset));this.played++;return true;
  }catch{return false}
 }
 recording(key,volume=1,pan=0,offset=0,rate=1){
  if(!this.active||this.ctx.state!=='running'||!this.buffers[key]||volume<=.005)return false;
  // The recording has 405 ms of quiet lead-in before its audible transient.
  // Cue it 4 ms before the attack rather than delaying the in-game sound.
  if(key==='shot')offset=Math.max(offset,.401);
  const b=this.buffers[key];if(offset>=b.duration)return true;
  try{const src=this.ctx.createBufferSource(),gain=this.ctx.createGain();src.buffer=b;if(src.playbackRate)src.playbackRate.value=rate;gain.gain.value=volume;
   src.connect(gain);if(this.ctx.createStereoPanner){const p=this.ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));gain.connect(p).connect(this.master)}else gain.connect(this.master);
   src.start(0,Math.max(0,offset));this.played++;this.recorded[key]++;return true;
  }catch{return false}
 }
 actor(q,rig,listener,yaw){
  if(!this.active||!q?.alive||!rig?.gait)return;
  const dist=Math.hypot(q.x-listener.x,q.z-listener.z),id=q.id;
  let old=this.tracks.get(id);if(!old){old={step:null,reload:0,progress:0,recording:false};this.tracks.set(id,old)}
  const phase=rig.gait.phase,step=Math.floor(((phase%(2*Math.PI)+2*Math.PI)%(2*Math.PI))/Math.PI),pan=(Math.cos(yaw)*(q.x-listener.x)-Math.sin(yaw)*(q.z-listener.z))/9;
  if(step!==old.step&&old.step!==null&&rig.speed>.35&&dist<20&&!(q.y>.04)){
   this.cue(stepSurface(q.x,q.z),(.17+.048*Math.min(5.8,rig.speed))*Math.max(0,1-dist/21),pan,.84+.036*Math.min(5.8,rig.speed));
  }
  if(old.air&&!(q.y>.035)&&dist<20)this.cue(stepSurface(q.x,q.z),.48*Math.max(0,1-dist/21),pan,.85);
  old.air=q.y>.035;old.step=step;
  const w=equipment(q),progress=rig.reloadProgress??0;
  if(q.cycleUntil&&q.cycleUntil!==old.cycle&&dist<17){old.cycle=q.cycleUntil;this.cue('gear',.44*Math.max(0,1-dist/18),pan,.85)}
  if(q.reloadUntil&&q.reloadUntil!==old.reload){old.reload=q.reloadUntil;old.progress=0;old.recording=false}
  if(q.reloadUntil&&dist<17){
   if(!old.recording&&progress<.91)old.recording=this.recording('reload',.82*Math.max(0,1-dist/18),pan,Math.max(0,progress*2.05-.05),2.05/w.reload);
   if(!old.recording)for(const t of [.19,.44,.78])if(old.progress<t&&progress>=t)this.cue('gear',.58*Math.max(0,1-dist/18),pan,.95);
   old.progress=progress;
  }else if(!q.reloadUntil){old.reload=0;old.progress=0;old.recording=false}
 }
 prune(players){for(const id of this.tracks.keys())if(!players.has(id))this.tracks.delete(id)}
}
