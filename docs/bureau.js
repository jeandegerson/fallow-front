// Keep rain confined to the glass, behind the frame, lamp and radio.
const canvas=document.getElementById('rain'),ctx=canvas.getContext('2d');
const still=matchMedia('(prefers-reduced-motion: reduce)');
const drops=Array.from({length:103},(_,i)=>({
 x:Math.random()*285,y:Math.random()*300,v:i<16?Math.random()*1.25+.25:6+Math.random()*13
}));
ctx.beginPath();
ctx.rect(5,6,95,110);ctx.rect(117,6,90,110);
ctx.rect(5,129,95,72);ctx.rect(5,201,73,40);ctx.rect(117,129,36,70);
ctx.clip();
setInterval(()=>{
 if(document.hidden||still.matches||!document.body.classList.contains('menu-mode')||!document.getElementById('classmenu').hidden)return;
 ctx.clearRect(0,0,242,272);
 ctx.fillStyle='rgba(187,210,222,.09)';ctx.fillRect(0,0,242,272);
 for(const d of drops){
  d.y=(d.y+d.v)%300;
  const slow=d.v<3,x=d.x-(slow?0:d.y*.14);
  ctx.strokeStyle=slow?'rgba(218,225,218,.43)':'rgba(202,219,230,.26)';
  ctx.beginPath();ctx.moveTo(x,d.y);ctx.lineTo(x+(slow?0:2),d.y-d.v*.9);ctx.stroke();
 }
},65);

export function bureauMusic(inBattle){
 let enabled=true,ac,current,wanted;
 const cache=new Map(),buttons=document.querySelectorAll('.musicSwitch');
 try{enabled=localStorage.getItem('front-music')!=='off'}catch{}
 function labels(){for(const b of buttons){
  b.textContent=enabled?'Music · On':'Music · Off';b.setAttribute('aria-pressed',String(enabled));
 }}
 function fadeOut(immediate){
  if(!current)return;
  const {gain,source}=current,t=ac.currentTime;
  gain.gain.cancelScheduledValues(t);gain.gain.setValueAtTime(gain.gain.value,t);
  gain.gain.linearRampToValueAtTime(0,t+(immediate?.02:1.6));
  source.stop(t+(immediate?.03:1.65));current=null;
 }
 async function sync(hidden=false){
  const battle=inBattle(),name=battle?'distant':'bureau';
  if(!enabled||hidden||document.hidden){wanted=null;fadeOut(true);return}
  if(!ac)return;
  if(ac.state!=='running')ac.resume().catch(()=>{});
  if(wanted===name)return;
  wanted=name;fadeOut(false);
  try{
   if(!cache.has(name))cache.set(name,fetch('./'+name+'.mp3').then(r=>{
    if(!r.ok)throw Error('Music unavailable');return r.arrayBuffer()
   }).then(b=>ac.decodeAudioData(b)));
   const buffer=await cache.get(name);
   if(wanted!==name||current)return;
   const source=ac.createBufferSource(),gain=ac.createGain();
   source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(ac.destination);
   gain.gain.setValueAtTime(0,ac.currentTime);
   gain.gain.linearRampToValueAtTime(battle?.16:.57,ac.currentTime+2.4);
   source.start();current={source,gain};
  }catch{cache.delete(name);if(wanted===name)wanted=null}
 }
 function unlock(){
  if(!enabled)return;
  try{ac??=new (window.AudioContext||window.webkitAudioContext)();sync()}catch{}
 }
 for(const ev of ['pointerup','keydown','click'])window.addEventListener(ev,e=>{
  if(!e.target.closest?.('.musicSwitch')&&(!ac||ac.state!=='running'||!wanted))unlock();
 },true);
 for(const b of buttons)b.onclick=()=>{
  enabled=!enabled;labels();
  try{localStorage.setItem('front-music',enabled?'on':'off')}catch{}
  if(enabled)unlock();else sync();
 };
 labels();return sync;
}
