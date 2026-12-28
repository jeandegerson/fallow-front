import {beginStumble} from './life-motion.js?v=35';
import {transportInput,fleet,drive,leave,hitCar,damage} from './jeep.js?v=35';
import {depots,withinSupply} from './supply.js';
import {THROWABLE_COUNT,chargeFraction,newThrowable,advanceThrowable,virtualBlastHP} from './throwable-game.js?v=21';
import {equipment,classId,botClass,loadout} from './classes.js?v=18';
import {BotBrains} from './bot.js?v=35';
import {updateCoverPose,avatarProfile,coverLeanInput} from './cover-pose.js?v=28';
// Shared game rules: browser practice and authoritative multiplayer server.
export const WORLD={x:62,z:56};
export const SPRINT_SPEED=5.8;
export const CROUCH_RUN_SPEED=4.55;
export const WALLS=[];
const add=(x,z,w,d,h=3,type='stone')=>WALLS.push({x,z,w,d,h,type});
function house(x,z,w,d,broken=false){
 const t=.55,h=broken?2.2:3.5;
 add(x-w/2,z,t,d,h,'stone');add(x+w/2,z,t,d,h,'stone');
 add(x,z+d/2,w,t,h,'stone');
 add(x-w*.31,z-d/2,w*.38,t,broken?1.35:h,'stone');
 add(x+w*.31,z-d/2,w*.38,t,h,'stone');
}
house(-13,-15,10,8);house(14,-16,10,9,true);house(-19,14,12,10,true);
house(19,17,10,11);house(-35,-4,9,7,true);house(35,2,11,8);
house(-35,35,12,8);house(34,-35,12,8,true);
for(const [x,z,w,d,h] of [[-5,-30,7,.65,1.45],[7,31,8,.65,1.3],[-8,5,.65,6,1.2],[8,-4,.65,7,1.3],[-25,-27,7,.7,1.5],[24,28,7,.7,1.5],[-44,17,.7,10,1.5],[44,-17,.7,10,1.5],[-28,0,6,.7,1.15],[27,0,6,.7,1.15]])add(x,z,w,d,h,'wall');
for(const [x,z,w,d] of [[0,0,3.7,1.6],[-7,20,3.5,1.2],[7,-21,3.5,1.2],[-24,-10,3.5,1.2],[24,10,3.5,1.2],[-5,-41,3,1],[5,41,3,1]])add(x,z,w,d,1.10,'sandbag');
for(const [x,z] of [[-3,-11],[4,12],[-25,23],[27,-27],[-43,-23],[43,23],[-16,36],[16,-36]]) add(x,z,1.25,1.3,1.2,'crate');
for(const a of depots)add(a.x,a.z,1.6,.94,.92,'crate');
for(const [k,o] of WALLS.entries())if(o.type==='sandbag')o.bag=k;
export const remainingWalls=broken=>WALLS.filter(o=>o.bag==null||!broken.includes(o.bag));
const roadside=[...[-42,-21,0,21,42].map(z=>({x:6.6,z,w:.24,d:.24})),
 {x:63,z:0,w:2,d:120},{x:-63,z:0,w:2,d:120},{x:0,z:57,w:130,d:2},{x:0,z:-57,w:130,d:2}];
export const HOUSES=[[-13,-15,10,8,false],[14,-16,10,9,true],[-19,14,12,10,true],[19,17,10,11,false],[-35,-4,9,7,true],[35,2,11,8,false],[-35,35,12,8,false],[34,-35,12,8,true]];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const mag=(x,z)=>Math.hypot(x,z);
const SPAWNS=[[[0,-47],[-9,-44],[9,-44],[-16,-48],[17,-48]],[[0,47],[9,44],[-9,44],[16,48],[-17,48]]];
export function spawn(team,index=0){let [x,z]=SPAWNS[team][index%5];return{x,z,yaw:team===0?0:Math.PI}}
export function blocked(x,z,r=.36,walls=WALLS){return Math.abs(x)>WORLD.x-r||Math.abs(z)>WORLD.z-r||walls.some(o=>x>o.x-o.w/2-r&&x<o.x+o.w/2+r&&z>o.z-o.d/2-r&&z<o.z+o.d/2+r)}
export function move(p,dt,walls=WALLS){let i=p.input;if(!p.alive||!i||p.car!=null)return;
 if(p.wounded){p.tripLeft=0;i={mx:i.mx,mz:i.mz,yaw:i.yaw,heading:i.heading,pitch:i.pitch};}
 if(p.tripLeft>0){
  p.tripLeft=Math.max(0,p.tripLeft-dt);
  p.jumpToken=Math.max(p.jumpToken||0,i.jump||0);
  // Keep existing movement collision/inertia; no separate teleport or physics body.
  i={mx:0,mz:0,yaw:p.tripYaw,pitch:p.pitch};
 }

 let x=clamp(i.mx||0,-1,1),z=clamp(i.mz||0,-1,1),m=Math.max(1,mag(x,z));
 p.yaw=Number.isFinite(i.yaw)?i.yaw:p.yaw;p.pitch=clamp(i.pitch||0,-.9,.9);
 p.crouch=!!i.crouch&&!(p.y>0);
 // A request token is consumed once, even if repeated by a network client.
 if(Number.isSafeInteger(i.jump)&&i.jump>0&&i.jump>(p.jumpToken||0)){
  p.jumpToken=i.jump;
  if(!(p.y>0)&&!p.crouch){p.y=0;p.vy=4.25;}
 }
 let height=p.y||0,vertical=p.vy||0;p.aim=!!i.aim;p.sprint=!!i.sprint&&z>0&&!p.aim;
 let speed=p.crouch?(p.sprint?CROUCH_RUN_SPEED:2.05):p.aim?2.8:p.sprint?SPRINT_SPEED:4.1;
 speed=p.wounded?.82:speed*equipment(p).mobility;
 let heading=Number.isFinite(i.heading)?i.heading:p.yaw;
 const lean=coverLeanInput(p,walls,heading,x,z,dt);x=lean.x;z=lean.z;m=Math.max(1,mag(x,z));
 const tx=(Math.cos(heading)*x+Math.sin(heading)*z)*speed/m,tz=(-Math.sin(heading)*x+Math.cos(heading)*z)*speed/m;
 // Actual world-space inertia. A full sprint takes about 0.43 s to stop;
 // fresh directional input immediately begins changing velocity.
 let vx=Number.isFinite(p.vx)?p.vx:0,vz=Number.isFinite(p.vz)?p.vz:0;
 let remaining=Math.max(0,dt);
 while(remaining>1e-7){
  const t=Math.min(remaining,1/30);remaining-=t;
  if(height>0||vertical>0){height+=vertical*t-4.905*t*t;vertical-=9.81*t;if(height<=0){height=0;vertical=0;}}

  const ax=tx-vx,az=tz-vz,d=mag(ax,az),current=mag(vx,vz),target=mag(tx,tz);
  const rate=target<.02?(current>4.1?14:18):target<current?24:32;
  const f=d>0?Math.min(1,rate*t/d):1,nx=vx+ax*f,nz=vz+az*f;
  const dx=(vx+nx)*.5*t,dz=(vz+nz)*.5*t;
  vx=nx;vz=nz;
  if(!blocked(p.x+dx,p.z,.36,walls))p.x+=dx;else vx=0;
  if(!blocked(p.x,p.z+dz,.36,walls))p.z+=dz;else vz=0;
 }
 p.y=height;p.vy=vertical;p.vx=vx;p.vz=vz;p.moving=mag(vx,vz)>.08;updateCoverPose(p,walls,dt);}
export function rayBox(ox,oy,oz,dx,dy,dz,o){
 let t0=0,t1=120;
 for(const [p,d,a,b] of [[ox,dx,o.x-o.w/2,o.x+o.w/2],[oy,dy,0,o.h],[oz,dz,o.z-o.d/2,o.z+o.d/2]]){
 if(Math.abs(d)<1e-7){if(p<a||p>b)return Infinity;continue}
 let u=(a-p)/d,v=(b-p)/d;if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);if(t1<t0)return Infinity}
 return t0
}
function sphereHit(ox,oy,oz,dx,dy,dz,x,y,z,r){
 let ax=x-ox,ay=y-oy,az=z-oz,t=ax*dx+ay*dy+az*dz;if(t<0)return Infinity;let d=ax*ax+ay*ay+az*az-t*t;return d>r*r?Infinity:Math.max(0,t-Math.sqrt(Math.max(0,r*r-d)))}
export function cast(p,players,yaw=p.yaw,pitch=p.pitch,walls=WALLS){
 const ap=avatarProfile(p);let ox=p.x+ap.actionX,oy=ap.actionHeight,oz=p.z+ap.actionZ,dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
 let distance=100,hit=null,region=null;
 for(let w of walls)distance=Math.min(distance,rayBox(ox,oy,oz,dx,dy,dz,w));
 if(dy<-.0001)distance=Math.min(distance,-oy/dy);
 for(let q of players){if(q.id===p.id||q.team===p.team||!q.alive)continue;
  // Simplified avatar volumes tuned for readability and game balance.
  const profile=avatarProfile(q),cy=profile.head,torso=profile.torso,legs=profile.legs;
  const hd=sphereHit(ox,oy,oz,dx,dy,dz,q.x+profile.headX,cy,q.z+profile.headZ,profile.headRadius);
  const bh=sphereHit(ox,oy,oz,dx,dy,dz,q.x+profile.torsoX,torso,q.z+profile.torsoZ,profile.torsoRadius);
  const lh=sphereHit(ox,oy,oz,dx,dy,dz,q.x+(profile.legX||0),legs,q.z+(profile.legZ||0),profile.legRadius);
  const sideX=Math.cos(q.yaw||0)*profile.armOffset,sideZ=-Math.sin(q.yaw||0)*profile.armOffset;
  const al=sphereHit(ox,oy,oz,dx,dy,dz,q.x+profile.torsoX-sideX,torso,q.z+profile.torsoZ-sideZ,profile.armRadius);
  const ar=sphereHit(ox,oy,oz,dx,dy,dz,q.x+profile.torsoX+sideX,torso,q.z+profile.torsoZ+sideZ,profile.armRadius);
  const t=Math.min(hd,bh,lh,al,ar);
  if(t<distance){distance=t;hit=q;region=t===hd?(q.helmet!==false&&oy+dy*t>=cy+.025?'helmet':'head'):t===bh?'chest':'limb'}
 }
 let critical=false;
 if(hit&&region==='chest'){
  const a=avatarProfile(hit);
  critical=Number.isFinite(sphereHit(ox,oy,oz,dx,dy,dz,hit.x+a.torsoX,a.torso+.08,hit.z+a.torsoZ,.135));
 }
 return {hit,region,critical,head:region==='head'||region==='helmet',x:ox+dx*distance,y:oy+dy*distance,z:oz+dz*distance,ox,oy,oz,dx,dz}}
 // Fictional HP values, not medical or firearm modelling.
 export const HIT_DAMAGE=Object.freeze({head:100,helmet:70,chest:42,limb:23});
 export function gameSpread(p,aim=p.aim){
  const motion=clamp(mag(p.vx||0,p.vz||0)/4.1,0,1),air=p.y>.05?1:0;
  const w=equipment(p);return (1+Math.abs(p.rideSpeed||0)*.12)*(aim?w.aimSpread:w.spread)*(1+1.65*motion+.65*air)*(aim&&w.scope&&p.crouch?.78:1);
 }
 export function virtualShot(p,players,rng=Math.random,walls=WALLS){
  const radius=gameSpread(p)*Math.sqrt(rng()),phase=rng()*Math.PI*2;
  return cast(p,players,p.yaw+Math.cos(phase)*radius,p.pitch+Math.sin(phase)*radius,walls);
 }

export function patient(p,players,walls=WALLS){
 let best=null,range=2.1;
 for(const q of players){
  if(!q.alive||!q.wounded||q.team!==p.team||q.id===p.id)continue;
  const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
  if(d>range||walls.some(w=>rayBox(p.x,.45,p.z,dx,0,dz,w)<1))continue;
  range=d;best=q;
 }
 return best;
}
const medical=()=>({wounded:false,kits:1,healing:null,progress:0});
export function player(id,name,team,index=0,bot=false,role='rifleman'){const c=classId(role);return{id,name,team,classId:c,...spawn(team,index),pitch:0,hp:100,...medical(),alive:true,...loadout({team,classId:c}),slot:'rifle',grenadeCount:THROWABLE_COUNT,throwStart:null,throwCharge:0,throwConsumed:0,kills:0,deaths:0,bot,input:{},nextFire:0,fireConsumed:0,cycleUntil:0,reloadUntil:0,respawnAt:0,invuln:0,moving:false,vx:0,vz:0,y:0,vy:0,jumpToken:0,helmet:true,coverDepth:0,coverRise:0,coverLean:0,coverLeanActive:false,coverNearby:false,coverId:-1,coverNX:0,coverNZ:0,tripLeft:0,tripSerial:0,tripYaw:0,tripSide:1}}
export class Match {
 constructor(code,rng=Math.random,vehicles=false){this.vehicles=vehicles;this.rng=rng;this.resetCover();this.code=code;this.players=new Map;this.events=[];this.cars=this.vehicles?fleet():[];this.grenades=[];this.throwSerial=0;this.clock=0;this.score=[0,0];}
 add(id,name,bot=false,team=null,role=null){if(team!==0&&team!==1){let counts=[0,0];for(let p of this.players.values())counts[p.team]++;team=counts[0]<=counts[1]?0:1}let index=[...this.players.values()].filter(q=>q.team===team).length;let p=player(id,name,team,this.players.size,bot,role??(bot?botClass(index):'rifleman'));p.invuln=this.clock+1.7;this.players.set(id,p);return p}
 resetCover(){
  this.broken=[];this.walls=WALLS;this.obstacles=[...WALLS,...roadside];
  this.block=(x,z,r)=>blocked(x,z,r,this.walls);
  this.brains=new BotBrains(WORLD,this.walls,rayBox,this.rng);
 }
 breach(o,j,vx,vz){
  this.broken.push(o.bag);
  this.walls=remainingWalls(this.broken);this.obstacles=[...this.walls,...roadside];
  this.brains.walls=this.walls;this.brains.nav=null;
  for(const s of this.brains.states.values()){s.cover=s.refuge=s.planned=null;s.route=[];s.nextThink=s.nextPlan=0}
  this.events.push({type:'breach',bag:o.bag,x:o.x,z:o.z,vx,vz,id:j.id});
 }
 unseat(id){leave(this,this.players.get(id),this.block,true)}
 remove(id){this.unseat(id);this.players.delete(id);this.brains.reset(id)}
 input(id,i){let p=this.players.get(id);if(!p||!i||typeof i!=='object')return;const n=(v,low,high)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,low,high):0;p.input={ride:n(i.ride,0,1e12),light:n(i.light,0,1e12),mx:n(i.mx,-1,1),mz:n(i.mz,-1,1),yaw:n(i.yaw,-Math.PI*4,Math.PI*4),pitch:n(i.pitch,-.9,.9),heading:typeof i.heading==='number'?n(i.heading,-Math.PI*4,Math.PI*4):n(i.yaw,-Math.PI*4,Math.PI*4),heal:!!i.heal,slot:i.slot==='kit'?'kit':i.slot==='grenade'?'grenade':'rifle',throwing:!!i.throwing,throwToken:Number.isSafeInteger(i.throwToken)&&i.throwToken>0&&i.throwToken<=2147483647?i.throwToken:0,aim:!!i.aim,crouch:!!i.crouch,sprint:!!i.sprint,fire:!!i.fire,fireToken:Number.isSafeInteger(i.fireToken)&&i.fireToken>0&&i.fireToken<=2147483647?i.fireToken:0,reload:!!i.reload,jump:Number.isSafeInteger(i.jump)&&i.jump>0&&i.jump<=2147483647?i.jump:0}}
 tick(dt){this.clock+=dt;
 drive(this,dt,this.block,this.obstacles);
 for(let p of this.players.values()){
 if(!p.alive){if(this.clock>=p.respawnAt){Object.assign(p,spawn(p.team,Math.floor(this.rng()*5)),{hp:100,...medical(),alive:true,...loadout(p),grenadeCount:THROWABLE_COUNT,slot:'rifle',throwStart:null,throwCharge:0,nextFire:0,cycleUntil:0,reloadUntil:0,invuln:this.clock+2,pitch:0,input:{},moving:false,vx:0,vz:0,y:0,vy:0,coverDepth:0,coverRise:0,coverLean:0,coverLeanActive:false,coverNearby:false,coverId:-1,coverNX:0,coverNZ:0,tripLeft:0});this.brains.reset(p.id);this.events.push({type:'spawn',id:p.id})}continue}
 if(p.stunned>this.clock)continue;
 if(p.seat===0){
  if(p.reloadUntil&&this.clock>=p.reloadUntil)p.reloadUntil=0;
  continue;
 }
 if(p.bot)p.input=transportInput(this,p,this.block)||this.brains.input(p,[...this.players.values()],this.clock,dt);
 if(p.car==null)move(p,dt,this.walls);
 else{p.input={...p.input,slot:'rifle',throwToken:0,heal:false};p.pitch=p.input.pitch||0;p.aim=!!p.input.aim;p.yaw=p.input.yaw??p.yaw}
 if(p.wounded){p.slot='wounded';continue}
 if(p.tripLeft>0){
  p.fireConsumed=Math.max(p.fireConsumed||0,p.input.fireToken||0);
  p.throwConsumed=Math.max(p.throwConsumed||0,p.input.throwToken||0);
  p.healing=null;p.progress=0;continue;
 }
 if(p.car==null&&withinSupply(p)&&p.reserve<equipment(p).reserve){
  p.reserve=equipment(p).reserve;
  if(!p.atDepot)this.events.push({type:'resupply',id:p.id});
 }
 p.atDepot=withinSupply(p);
 p.slot=p.input.slot==='kit'?'kit':p.input.slot==='grenade'?'grenade':'rifle';
 const target=p.slot==='kit'&&p.kits&&p.input.heal&&!p.reloadUntil&&p.y===0&&Math.hypot(p.vx,p.vz)<.18?patient(p,this.players.values(),this.walls):null;
 if(!target||target.id!==p.healing){p.healing=target?.id??null;p.progress=0}
 if(target){
  p.progress+=dt;
  if(p.progress>=3-1e-7){
   p.kits--;p.healing=null;p.progress=0;
   Object.assign(target,{wounded:false,hp:65,slot:'rifle',input:{},vx:0,vz:0});
   this.brains.reset(target.id);
   this.events.push({type:'revive',id:target.id,by:p.id});
  }
 }

 if(p.slot==='grenade'&&p.grenadeCount>0&&p.input.throwing){if(p.throwStart===null||p.throwStart===undefined)p.throwStart=this.clock;p.throwCharge=chargeFraction(this.clock-p.throwStart);}
 const token=p.input.throwToken||0;
 if(token>(p.throwConsumed||0)){
  p.throwConsumed=token;
  if(p.slot==='grenade'&&p.grenadeCount>0&&this.grenades.length<48){
   const charge=chargeFraction(p.throwStart==null?0:this.clock-p.throwStart);
   const g=newThrowable(++this.throwSerial,p,charge,this.clock);this.grenades.push(g);p.grenadeCount--;this.events.push({type:'throw',id:p.id,projectile:g.id});
  }
  p.throwStart=null;p.throwCharge=0;
 }else if(p.slot!=='grenade'||!p.input.throwing){p.throwStart=null;p.throwCharge=0;}
 const w=equipment(p);if(p.cycleUntil&&this.clock>=p.cycleUntil)p.cycleUntil=0;
 if(p.reloadUntil&&this.clock>=p.reloadUntil){let n=Math.min(w.capacity-p.ammo,p.reserve);p.ammo+=n;p.reserve-=n;p.reloadUntil=0;}
 if(p.slot==='rifle'&&(p.input.reload||p.ammo===0)&&p.ammo<w.capacity&&p.reserve>0&&!p.reloadUntil&&!p.cycleUntil){p.reloadUntil=this.clock+w.reload;this.events.push({type:'reload',id:p.id})}
 if(p.slot==='rifle'&&p.input.fire&&(w.kind==='compact'||!p.input.fireToken||p.input.fireToken>(p.fireConsumed||0))&&p.ammo>0&&!p.reloadUntil&&!p.sprint&&this.clock>=p.nextFire){p.fireConsumed=p.input.fireToken||0;p.nextFire=(w.kind==='compact'?Math.max(this.clock-dt,p.nextFire):this.clock)+w.interval;if(w.kind==='bolt')p.cycleUntil=p.nextFire;p.ammo--;let r=virtualShot(p,this.players.values(),this.rng,this.walls);hitCar(this,p,r,rayBox,this.block);this.events.push({type:'shot',id:p.id,weapon:w.id,from:[r.ox,r.oy,r.oz],to:[r.x,r.y,r.z]});
 if(r.hit&&r.hit.invuln<=this.clock){let q=r.hit;const fatal=r.region==='head'||r.critical;
 const damage=q.wounded?(fatal?40:20):(HIT_DAMAGE[r.region]||HIT_DAMAGE.chest);
 q.progress=0;q.healing=null;q.hp=Math.max(0,q.hp-damage);const impact={type:'hit',id:q.id,by:p.id,hp:q.hp,region:r.region,damage,point:[r.x,r.y,r.z]};
 this.events.push(impact);
 if(beginStumble(q,impact,this.rng)){q.tripUntil=this.clock+q.tripLeft;this.events.push({type:'stumble',id:q.id,serial:q.tripSerial});}
 if(!q.hp&&!q.wounded&&!fatal){
 const fall={type:'wound',id:q.id,by:p.id,dx:r.dx,dz:r.dz,x:q.x,z:q.z,y:q.y,vx:q.vx,vz:q.vz,region:r.region,point:[r.x,r.y,r.z]};
 Object.assign(q,{wounded:true,tripLeft:0,hp:40,slot:'wounded',aim:false,crouch:false,sprint:false,vx:0,vz:0,reloadUntil:0,cycleUntil:0,throwStart:null,throwCharge:0,coverLean:0,coverRise:0,coverDepth:0,input:{}});
 this.brains.reset(q.id);this.events.push(fall);
 }else if(q.hp===0){q.wounded=false;q.tripLeft=0;q.alive=false;q.moving=false;q.vx=q.vz=q.vy=0;q.deaths++;q.respawnAt=this.clock+4;p.kills++;this.score[p.team]++;this.events.push({type:'down',id:q.id,by:p.id,x:q.x,y:q.y||0,z:q.z,yaw:q.yaw,dx:r.dx,dz:r.dz})}}}
 }
 this.updateThrowables();for(const p of this.players.values())if(p.car!=null&&(!p.alive||p.wounded))this.unseat(p.id);
 }

 updateThrowables(){
  const active=[];
  for(const g of this.grenades){
   if(!advanceThrowable(g,this.clock,this.walls,rayBox)){if(Math.abs(g.x)>WORLD.x||Math.abs(g.z)>WORLD.z){g.x=clamp(g.x,-WORLD.x,WORLD.x);g.z=clamp(g.z,-WORLD.z,WORLD.z);g.settled=true;g.blockedAt=this.clock;}active.push(g);continue;}
   for(const j of this.cars)if(Math.hypot(j.x-g.x,j.z-g.z)<4)damage(this,j,55,this.block);
   this.events.push({type:'blast',id:g.id,x:g.x,y:g.y,z:g.z});
   const owner=this.players.get(g.owner);
   for(const q of this.players.values()){
    if(!q.alive||q.invuln>this.clock||(q.team===g.team&&q.id!==g.owner))continue;
    const dx=q.x-g.x,dz=q.z-g.z,dy=.7+(q.y||0)-g.y,dist=Math.hypot(dx,dy,dz);
    const damage=virtualBlastHP(dist);if(!damage)continue;
    if(dist>.001&&this.walls.some(w=>rayBox(g.x,g.y,g.z,dx/dist,dy/dist,dz/dist,w)<dist-.12))continue;
    q.hp=Math.max(0,q.hp-damage);this.events.push({type:'hit',id:q.id,by:g.owner,hp:q.hp,region:'blast',damage,point:[q.x,(q.y||0)+.8,q.z]});
    if(q.hp===0){q.wounded=false;q.tripLeft=0;q.healing=null;q.alive=false;q.moving=false;q.vx=q.vz=q.vy=0;q.deaths++;q.respawnAt=this.clock+4;q.throwStart=null;q.throwCharge=0;
     if(owner&&owner.id!==q.id){owner.kills++;this.score[owner.team]++;}
     const n=Math.hypot(dx,dz)||1;this.events.push({type:'down',id:q.id,by:g.owner,x:q.x,y:q.y||0,z:q.z,yaw:q.yaw,dx:dx/n,dz:dz/n,blast:true,fragment:damage===100&&dist<1.4});
    }
   }
  }
  this.grenades=active;
 }
 snapshot(drain=true){return{type:'state',broken:this.broken,cars:this.cars,clock:this.clock,score:this.score,grenades:this.grenades.map(({id,x,y,z,settled})=>({id,x,y,z,settled})),players:[...this.players.values()].map(({input,nextFire,aiTimer,aiSide,...p})=>p),events:drain?this.events.splice(0):[]}}
 restart(){for(const p of this.players.values())this.unseat(p.id);this.resetCover();this.cars=this.vehicles?fleet():[];this.grenades=[];this.score=[0,0];let n=0;for(let p of this.players.values()){Object.assign(p,player(p.id,p.name,p.team,n++,p.bot,p.classId),{invuln:this.clock+2,jumpToken:p.jumpToken||0,throwConsumed:p.throwConsumed||0})}this.events.push({type:'reset'})}
}
