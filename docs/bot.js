import {depots} from './supply.js';
import {avatarProfile} from './cover-pose.js?v=28';
// Fictional NPC behaviour for this particular game map.
// All movement is passed through the same player input and collision code.
import {NavGrid} from './nav.js?v=11';
import {makeShelters,sheltered,chooseShelter} from './cover.js?v=34';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const PATROL=[[-16,-9],[16,-9],[-34,13],[34,13],[-12,25],[12,25],[0,-16],[-28,-24],[29,-24],[0,16]];
import {newThrowable,advanceThrowable} from './throwable-game.js?v=21';
export class BotBrains{
 constructor(world,walls,rayBox,rng=Math.random){this.world=world;this.walls=walls;this.rayBox=rayBox;this.rng=rng;this.states=new Map();this.nav=null;this.markers=null}
 reset(id){if(id==null)this.states.clear();else this.states.delete(id)}
 sense(p,q){
  const d=dist(p,q);if(d>36||d<.1)return false;
  // Proximity and line-of-sight are based on the map and rendered avatars.
  if(d>7&&Math.abs(diff(Math.atan2(q.x-p.x,q.z-p.z),p.yaw))>1.85)return false;
  const a=avatarProfile(p),b=avatarProfile(q),ox=p.x+a.headX,oz=p.z+a.headZ,oy=a.eyeHeight,dy=b.torso-oy,dx=q.x+b.torsoX-ox,dz=q.z+b.torsoZ-oz,len=Math.hypot(dx,dy,dz);
  return !this.walls.some(o=>this.rayBox(ox,oy,oz,dx/len,dy/len,dz/len,o)<len-.15);
 }
 state(p,clock){
  let s=this.states.get(p.id);if(s)return s;
  const seed=[...String(p.id)].reduce((n,c)=>((n*31+c.charCodeAt(0))>>>0),0);
  s={mode:'explore',nextThink:clock+seed%5*.013,nextPlan:0,patrol:seed%PATROL.length,route:[],goal:null,planned:null,memory:null,target:null,reactAt:0,lockUntil:0,lastCheck:clock,lastX:p.x,lastZ:p.z,desired:false,lastHP:p.hp,cover:null,lastShelter:-1,recentShelters:[],coverAdvance:false,dangerUntil:0,coverNext:clock+1+seed%6*.11};
  this.states.set(p.id,s);return s;
 }
 patrolGoal(p,s){const [x,z]=PATROL[s.patrol%PATROL.length];return{x:p.team?-x:x,z:p.team?-z:z}}
 ensureNav(){if(!this.nav){this.nav=new NavGrid(this.world,this.walls);this.markers=makeShelters(this.nav,this.walls)}}
 route(p,s,goal,clock){
  this.ensureNav();
  if(!goal){s.route=[];s.planned=null;return}
  if(clock>=s.nextPlan||!s.planned||dist(s.planned,goal)>2.5){
   s.route=this.nav.route(p,goal);s.planned={...goal};s.nextPlan=clock+.85+this.rng()*.35;
   if(!s.cover&&!s.route.length&&dist(p,goal)>2&&s.mode==='explore'){s.patrol=(s.patrol+1)%PATROL.length;s.goal=this.patrolGoal(p,s);}
  }
 }
 clearCover(s,clock,advance=false){
  if(s.cover?.slot){s.lastShelter=s.cover.slot.id;s.recentShelters.push(s.lastShelter);if(s.recentShelters.length>3)s.recentShelters.shift()}
  s.cover=null;s.coverAdvance=advance;s.coverNext=clock+(advance?.35:2.1+this.rng()*1.2);s.nextPlan=0;s.planned=null;s.route=[];
 }
 coverPlan(p,s,players,clock,injured){
  const known=s.memory&&clock-s.memory.at<5?s.memory:null;
  if(injured)s.dangerUntil=clock+1.6;
  if(s.cover){
   const c=s.cover;
   if(known&&s.visible){
    c.threatened=true;
    if(clock-(c.started||0)>.65&&!sheltered(c.slot,known,this.walls,this.rayBox)){
     this.clearCover(s,clock);s.coverNext=clock+.15;return;
    }
   }
   if(c.phase==='travel'){
    if(dist(p,c.slot)<.4){c.phase='wait';c.arrived=clock;c.until=clock+1.05+this.rng()*1.15;s.route=[];s.nextPlan=0}
    else if(clock>c.until){this.clearCover(s,clock)}
   }else if(c.phase==='peek'){
    if(injured||p.reloadUntil||clock>=c.until){
     c.phase='wait';c.until=clock+.65+this.rng()*.65;
    }
   }else if(clock>=c.until){
    if(p.reloadUntil>clock)c.until=p.reloadUntil+.15;
    else if(known&&(c.peeks||0)<3){
     c.phase='peek';c.peeks=(c.peeks||0)+1;c.until=clock+1.55+this.rng()*.65;
     const o=this.walls[c.slot.object];
     c.side=0;
     if(o.h>=1.5){
      const yaw=Math.atan2(known.x-p.x,known.z-p.z);
      for(const side of [-1,1]){
       const test={...p,yaw,crouch:true,coverLean:side};
       if(this.clearShot(test,known)){c.side=side;break}
      }
      if(!c.side)this.clearCover(s,clock,true);
     }
    }else this.clearCover(s,clock,!!known);
   }
   if(s.cover)return;
  }
  if(clock<s.coverNext&&!injured)return;
  const recovery=s.mode==='regroup'||p.reloadUntil>clock;
  const threatened=known&&(injured||recovery||s.coverAdvance||s.mode==='approach'||s.mode==='engage'&&dist(p,known)>7);
  const traveling=s.goal&&dist(p,s.goal)>17&&(s.mode==='explore'||s.mode==='investigate');
  if(!threatened&&!traveling)return;
  this.ensureNav();
  const reserved=[...this.states.entries()].filter(([id,v])=>id!==p.id&&v.cover?.slot).map(([,v])=>v.cover.slot);
  for(const q of players)if(q.id!==p.id&&q.alive&&q.team===p.team&&dist(p,q)<18)reserved.push(q);
  const slot=chooseShelter({nav:this.nav,markers:this.markers,p,known:threatened?known:null,goal:s.goal,last:s.lastShelter,avoid:s.recentShelters,advance:s.coverAdvance&&!injured&&!recovery,reserved,walls:this.walls,rayBox:this.rayBox});
  if(!slot){s.coverAdvance=false;s.coverNext=clock+1.5;return}
  s.cover={phase:'travel',slot,started:clock,until:clock+6,knownAt:known?.at||0,threatened:!!threatened};s.coverAdvance=false;
  if(dist(p,slot)<.4){s.cover.phase='wait';s.cover.arrived=clock;s.cover.until=clock+1.15+this.rng()*1.0}
  s.nextPlan=0;s.planned=null;s.route=[];
 }
 clearShot(p,q){
  const a=avatarProfile(p),b=avatarProfile(q);
  const x=p.x+a.actionX,z=p.z+a.actionZ;
  const dx=q.x+b.torsoX-x,dz=q.z+b.torsoZ-z,dy=b.torso-a.actionHeight,d=Math.hypot(dx,dy,dz);
  return d>.1&&!this.walls.some(o=>this.rayBox(x,a.actionHeight,z,dx/d,dy/d,dz/d,o)<d-.1);
 }
 safeThrow(p,q,players,charge){
  const g=newThrowable(0,p,charge,0);
  for(let i=1;i<=12;i++)advanceThrowable(g,g.flight*i/12,this.walls,this.rayBox);
  return dist(g,q)<2.8&&!players.some(f=>f.alive&&f.team===p.team&&dist(g,f)<4.5);
 }
 // Keep reports local. A second-hand sighting can guide a search but cannot
 // refresh itself, grant visibility, or authorize a shot.
 coordinate(p,s,players,friends,clock){
  const squad=players.filter(q=>q.bot&&q.alive&&!q.wounded&&q.team===p.team);
  const rank=squad.indexOf(p),wing=rank%2===1;
  const partner=squad[wing?rank-1:rank+1];
  if(!s.target){
   for(const q of friends){
    const report=!q.wounded&&this.states.get(q.id)?.memory;
    if(report&&!report.shared&&clock-report.at<1.2&&report.at>(s.memory?.at??-1)
       &&report.at>(s.heardAt??-1)){
     s.memory={...report,shared:true};s.heardAt=report.at;
    }
   }
  }
  return {partner,wing,side:rank%4<2?1:-1};
 }
 offsetGoal(p,goal,side,width,back){
  const d=Math.max(1,dist(p,goal)),x=(goal.x-p.x)/d,z=(goal.z-p.z)/d;
  this.ensureNav();
  for(const sign of [side,-side]){
   const candidate={x:goal.x+sign*z*width-x*back,z:goal.z-sign*x*width-z*back};
   if(this.nav.clear(candidate,candidate,.55))return candidate;
  }
  return {x:goal.x,z:goal.z};
 }
 laneClear(p,e,players){
  const dx=e.x-p.x,dz=e.z-p.z,len=dx*dx+dz*dz;
  return !players.some(q=>{
   if(q===p||q.team!==p.team||!q.alive||!len)return false;
   const t=((q.x-p.x)*dx+(q.z-p.z)*dz)/len;
   return t>0&&t<1&&Math.hypot(q.x-p.x-t*dx,q.z-p.z-t*dz)<.55;
  });
 }
 decide(p,s,players,clock){
  const friends=[],seen=[];
  for(const q of players){if(q.id===p.id||!q.alive)continue;if(q.team===p.team){if(dist(p,q)<16)friends.push(q)}else if(this.sense(p,q))seen.push(q)}
  const priority=q=>dist(p,q)+(q.wounded?40:0);
  seen.sort((a,b)=>priority(a)-priority(b));
  let e=seen.find(q=>q.id===s.target&&priority(q)<priority(seen[0])+3)||seen[0];
  if(e){
   if(s.target!==e.id||!s.memory||clock-s.memory.at>.4)s.reactAt=clock+.22+this.rng()*.32;
   s.target=e.id;s.memory={id:e.id,x:e.x,z:e.z,y:e.y||0,crouch:e.crouch,at:clock};
  }else{s.target=null;if(s.memory&&clock-s.memory.at>5)s.memory=null}
  const {partner,wing,side}=this.coordinate(p,s,players,friends,clock);
  const old=s.mode,injured=p.hp<s.lastHP;
  const needsRecovery=p.reloadUntil>clock||p.ammo===0||(p.hp<32&&p.hp<s.lastHP);
  if(needsRecovery&&clock>=s.lockUntil){
   s.mode='regroup';s.lockUntil=clock+1.4+this.rng()*.65;
   const friend=friends.filter(q=>!q.wounded&&dist(p,q)>3).sort((a,b)=>dist(p,a)-dist(p,b))[0];
   s.goal=friend?{x:friend.x,z:friend.z}:this.patrolGoal(p,s);
  }else if(s.mode==='regroup'&&clock<s.lockUntil){/* finish this short movement instead of changing direction every tick */}
  else if(e){
   const d=dist(p,e),range=p.classId==='sniper'?25:p.classId==='assault'?10:15;
   s.mode=d<range?'engage':'approach';
   const support=friends.some(q=>!q.wounded&&this.states.get(q.id)?.target===e.id);
   const flank=support&&p.classId!=='sniper'&&(wing||p.classId==='assault');
   s.goal=d<range?null:flank?this.offsetGoal(p,e,wing?side:-side,6,range*.65):{x:e.x,z:e.z};
  }else if(s.memory&&dist(p,s.memory)>1.6){s.mode='investigate';s.goal=s.memory.shared?this.offsetGoal(p,s.memory,wing?side:-side,4,1):{x:s.memory.x,z:s.memory.z}}
  else{
   s.mode='explore';s.memory=null;
   if(old!=='explore'||!s.goal||dist(p,s.goal)<2){s.patrol=(s.patrol+3)%PATROL.length;s.goal=this.patrolGoal(p,s)}
  }
  // Pairs share a patrol destination but take separate lanes.
  if(wing&&partner&&s.mode==='explore'&&dist(p,partner)<22){
   const lead=this.states.get(partner.id);
   if(lead?.mode==='explore'&&lead.goal&&dist(p,lead.goal)>6)
    s.goal=this.offsetGoal(partner,lead.goal,side,3.6,2);
  }
  s.visible=e?{id:e.id,x:e.x,z:e.z,y:e.y||0,crouch:e.crouch}:null;
  s.lookBias=(this.rng()-.5)*.058;s.heightBias=(this.rng()-.5)*.040;
  if(old!==s.mode&&!s.cover){s.nextPlan=0;s.route=[]}
  this.coverPlan(p,s,players,clock,injured);s.lastHP=p.hp;
  if(injured&&(!s.cover||s.cover.phase==='travel')&&!p.reloadUntil&&clock>(s.jumpAfter||0)&&this.rng()<.32){
   s.jumpAfter=clock+5;s.jump=(p.jumpToken||0)+1;
  }
  if(e&&(!s.cover||s.cover.phase==='peek')&&!p.reloadUntil&&p.grenadeCount&&!s.toss&&clock>s.reactAt&&clock>(s.checkThrow||0)){
   s.checkThrow=clock+1.5;
   const range=dist(p,e),charge=(range-4)/16;
   if(range>7&&range<19&&this.rng()<.42&&this.safeThrow({...p,crouch:false},e,players,charge)){
    s.toss={until:clock+charge*1.15,goal:{x:e.x,z:e.z}};s.checkThrow=clock+12;
   }
  }
  s.nextThink=clock+.18+this.rng()*.08;
 }
 rescueSafe(p,s,players,clock,goal){
  // Remember a sighting briefly so turning to the patient cannot erase danger.
  if(!s.scanAt||clock>=s.scanAt){
   s.scanAt=clock+.14;s.threats??=new Map();
   for(const e of players){
    if(!e.alive||e.wounded||e.team===p.team){s.threats.delete(e.id);continue}
    if(dist(p,e)<=30&&this.sense(p,e))s.threats.set(e.id,{x:e.x,z:e.z,h:avatarProfile(e).eyeHeight,until:clock+3});
   }
   if(p.hp<s.lastHP)s.unsafeUntil=clock+2;
   s.lastHP=p.hp;
  }
  if(clock<s.unsafeUntil)return false;
  for(const [id,e] of s.threats){
   if(clock>=e.until){s.threats.delete(id);continue}
   const protectedAt=(a,h)=>{
    for(const side of [-.23,.23]){
     const dx=a.x-e.x,dz=a.z-e.z,k=side/Math.max(.1,Math.hypot(dx,dz));
     if(!this.walls.some(o=>this.rayBox(e.x,e.h,e.z,dx+dz*k,h-e.h,dz-dx*k,o)<.99))return false;
    }
    return true;
   };
   if(!protectedAt(p,1.25)||!protectedAt(goal,.48))return false;
   if(dist(p,goal)>1.85){
    this.route(p,s,goal,clock);
    let from=p;
    for(const to of [...s.route,goal]){
     const n=Math.ceil(dist(from,to)/.65);
     for(let i=1;i<=n;i++)if(!protectedAt({x:from.x+(to.x-from.x)*i/n,z:from.z+(to.z-from.z)*i/n},1.25))return false;
     from=to;
    }
   }
  }
  return true;
 }
 aid(p,s,players,clock){
  if(!p.wounded&&!p.kits)return;
  if(!s.aidAt||clock>=s.aidAt){
   s.aidAt=clock+.45;
   if(p.wounded){
    const threat=players.find(q=>q.alive&&!q.wounded&&q.team!==p.team&&this.sense(p,q));
    if(!s.refuge||threat&&dist(p,s.refuge)<1&&!sheltered(s.refuge,threat,this.walls,this.rayBox)){
     this.ensureNav();
     s.refuge=chooseShelter({nav:this.nav,markers:this.markers,p,known:threat,goal:this.patrolGoal(p,s),reserved:[],walls:this.walls,rayBox:this.rayBox});
    }
   }else{
    const candidates=players.filter(q=>q.wounded&&q.alive&&q.team===p.team&&dist(p,q)<32);
    s.patient=candidates.sort((a,b)=>dist(p,a)-dist(p,b)).find(q=>!players.some(f=>f.id!==p.id&&f.alive&&f.team===p.team&&(f.healing===q.id||f.bot&&f.kits&&!f.wounded&&dist(f,q)<dist(p,q)-.1)))?.id;
   }
  }
  const goal=p.wounded?s.refuge:players.find(q=>q.id===s.patient&&q.wounded&&q.alive);
  const idle={mx:0,mz:0,yaw:p.yaw,pitch:0};
  if(p.wounded&&(!goal||dist(p,goal)<.65||players.some(q=>q.healing===p.id)))return idle;
  if(!goal)return;
  if(!p.wounded&&!this.rescueSafe(p,s,players,clock,goal)){
   s.patient=null;s.route=[];s.planned=null;s.nextThink=0;s.aidAt=clock+.65;
   return;
  }
  const d=dist(p,goal);
  if(!p.wounded&&d<1.85&&!this.walls.some(w=>this.rayBox(p.x,.45,p.z,goal.x-p.x,0,goal.z-p.z,w)<1)){
   return {...idle,yaw:Math.atan2(goal.x-p.x,goal.z-p.z),slot:'kit',heal:true,crouch:true};
  }
  this.route(p,s,goal,clock);
  while(s.route.length&&dist(p,s.route[0])<.48)s.route.shift();
  const next=s.route[0]||goal;
  const guarded=!p.wounded&&s.threats?.size>0;
  return {...idle,mz:1,crouch:guarded,sprint:!p.wounded&&!guarded&&d>4,yaw:Math.atan2(next.x-p.x,next.z-p.z)};
 }
 input(p,players,clock,dt){
  const s=this.state(p,clock);
  const care=this.aid(p,s,players,clock);
  if(care)return care;
  if(!p.wounded&&!p.reserve&&!p.ammo){
   const depot=depots[p.team],goal={x:depot.x,z:depot.z+(p.team?-1.5:1.5)};
   this.route(p,s,goal,clock);
   while(s.route.length&&dist(p,s.route[0])<.6)s.route.shift();
   const next=s.route[0]||goal;
   return {mx:0,mz:1,sprint:true,yaw:Math.atan2(next.x-p.x,next.z-p.z),pitch:0};
  }
  if(clock>=s.nextThink)this.decide(p,s,players,clock);
  if(clock-s.lastCheck>.95){
   if(s.desired&&Math.hypot(p.x-s.lastX,p.z-s.lastZ)<.28){s.nextPlan=0;s.route=[];if(!s.cover&&s.mode==='explore'){s.patrol=(s.patrol+1)%PATROL.length;s.goal=this.patrolGoal(p,s)}}
   s.lastX=p.x;s.lastZ=p.z;s.lastCheck=clock;
  }
  const movementGoal=s.cover?(s.cover.phase==='travel'?s.cover.slot:null):s.goal;
  if(movementGoal)this.route(p,s,movementGoal,clock);else{s.route=[];s.planned=null}
  while(s.route.length&&dist(p,s.route[0])<.65)s.route.shift();
  const waypoint=s.route[0]||(s.cover?.phase==="travel"&&dist(p,s.cover.slot)<1.3?s.cover.slot:null);let dx=0,dz=0;
  if(waypoint){const d=Math.max(.001,dist(p,waypoint)),pace=clamp(d/.8,.25,1);dx=(waypoint.x-p.x)/d*pace;dz=(waypoint.z-p.z)/d*pace;}
  // Soft crowd avoidance prevents avatars following exactly the same footprint.
  // Keep the resulting small change within navigable game-map space.
  if(waypoint){
   let sx=0,sz=0;
   for(const q of players)if(q.id!==p.id&&q.alive&&q.team===p.team){const d=dist(p,q);if(d>.03&&d<1.35){const w=(1.35-d)*.45/d;sx+=(p.x-q.x)*w;sz+=(p.z-q.z)*w}}
   if(this.nav.clear(p,{x:p.x+dx+sx,z:p.z+dz+sz},.38)){dx+=sx;dz+=sz}
  }
  const here=Math.hypot(dx,dz);if(here>1){dx/=here;dz/=here}
  s.desired=here>.12;
  const travel=s.desired?Math.atan2(dx,dz):p.yaw;
  // Use perceived positions only; a hidden player does not update a memory.
  const e=s.visible&&players.find(q=>q.id===s.visible.id&&q.alive&&this.sense(p,q));
  if(s.toss){
   const {until,goal}=s.toss;
   const release=clock>=until;
   if(release)s.toss=null;
   if(!release||this.safeThrow(p,goal,players,clamp((clock-p.throwStart)/1.15,0,1))){
    return {yaw:Math.atan2(goal.x-p.x,goal.z-p.z),pitch:0,mx:0,mz:0,slot:'grenade',throwing:!release,throwToken:release?(p.throwConsumed||0)+1:0};
   }
  }
  const seeking=s.cover?.phase==='travel',hiding=s.cover?.phase==='wait',peek=s.cover?.phase==='peek';
  const target=e||((hiding||peek)&&s.memory);
  const mobile=!!e&&s.desired&&p.classId!=='sniper'&&s.mode!=='regroup'&&dist(p,e)<(p.classId==='assault'?22:29);
  const engage=!!target&&!hiding&&(peek||mobile||(!seeking&&s.mode==='engage'));
  const a=avatarProfile(p),b=target&&avatarProfile(target);
  const dxAim=target?target.x+b.torsoX-p.x-a.actionX:0,dzAim=target?target.z+b.torsoZ-p.z-a.actionZ:0;
  const desired=engage||hiding&&target?Math.atan2(dxAim,dzAim)+s.lookBias:travel;
  const yaw=p.yaw+clamp(diff(desired,p.yaw),-dt*5.5,dt*5.5);
  const pitch=engage?Math.atan2(b.torso-a.actionHeight,Math.hypot(dxAim,dzAim))+s.heightBias:0;
  const ready=engage&&e&&clock>=s.reactAt&&Math.abs(diff(desired,yaw))<.11&&!p.reloadUntil&&
   (mobile||Math.hypot(p.vx||0,p.vz||0)<.8)&&Math.sin(clock*2.8+s.patrol)>(mobile?.32:-.25)&&this.clearShot(p,e)&&this.laneClear(p,e,players);
  const jump=s.jump||0;s.jump=0;
  return {heading:peek?yaw:travel,yaw,pitch,mx:peek?s.cover.side:0,mz:clamp(here,0,1),aim:engage&&!mobile,
   fire:!!ready,jump,reload:p.ammo===0||s.mode==='regroup'&&p.ammo<4,
   crouch:!jump&&!!(hiding||peek||(seeking&&!mobile&&s.cover.threatened)),sprint:!!(seeking&&!mobile&&s.cover.threatened&&here>.7)};

 }
}
