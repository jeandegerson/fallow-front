import {avatarProfile} from './cover-pose.js?v=21';
// Fictional NPC behaviour for this particular game map.
// All movement is passed through the same player input and collision code.
import {NavGrid} from './nav.js?v=11';
import {makeShelters,sheltered,chooseShelter} from './cover.js?v=12';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const PATROL=[[-16,-9],[16,-9],[-34,13],[34,13],[-12,25],[12,25],[0,-16],[-28,-24],[29,-24],[0,16]];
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
    if(dist(p,c.slot)<.85){c.phase='wait';c.arrived=clock;c.until=clock+1.05+this.rng()*1.15;s.route=[];s.nextPlan=0}
    else if(clock>c.until){this.clearCover(s,clock)}
   }else if(c.phase==='wait'){
    if(injured)c.until=Math.min((c.arrived??clock)+3.3,Math.max(c.until,s.dangerUntil));
    if(clock>=c.until){
     // When the game's warning has faded, continue via another map marker
     // if one exists rather than committing to a long exposed roam.
     const advance=!!(known&&s.goal&&dist(p,s.goal)>9&&clock>=s.dangerUntil);
     this.clearCover(s,clock,advance);
    }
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
  if(dist(p,slot)<.85){s.cover.phase='wait';s.cover.arrived=clock;s.cover.until=clock+1.15+this.rng()*1.0}
  s.nextPlan=0;s.planned=null;s.route=[];
 }
 decide(p,s,players,clock){
  const friends=[],seen=[];
  for(const q of players){if(q.id===p.id||!q.alive)continue;if(q.team===p.team){if(dist(p,q)<16)friends.push(q)}else if(this.sense(p,q))seen.push(q)}
  seen.sort((a,b)=>dist(p,a)-dist(p,b));
  let e=seen.find(q=>q.id===s.target&&dist(p,q)<dist(p,seen[0])+3)||seen[0];
  if(e){
   if(s.target!==e.id||!s.memory||clock-s.memory.at>.4)s.reactAt=clock+.22+this.rng()*.32;
   s.target=e.id;s.memory={id:e.id,x:e.x,z:e.z,y:e.y||0,crouch:e.crouch,at:clock};
  }else{s.target=null;if(s.memory&&clock-s.memory.at>5)s.memory=null}
  const old=s.mode,injured=p.hp<s.lastHP;
  const needsRecovery=p.reloadUntil>clock||p.ammo===0||(p.hp<32&&p.hp<s.lastHP);
  if(needsRecovery&&clock>=s.lockUntil){
   s.mode='regroup';s.lockUntil=clock+1.4+this.rng()*.65;
   const friend=friends.filter(q=>dist(p,q)>3).sort((a,b)=>dist(p,a)-dist(p,b))[0];
   s.goal=friend?{x:friend.x,z:friend.z}:this.patrolGoal(p,s);
  }else if(s.mode==='regroup'&&clock<s.lockUntil){/* finish this short movement instead of changing direction every tick */}
  else if(e){
   const d=dist(p,e),range=p.classId==='sniper'?25:p.classId==='assault'?10:15;
   s.mode=d<range?'engage':'approach';
   s.goal=d<range?null:{x:e.x,z:e.z};
  }else if(s.memory&&dist(p,s.memory)>1.6){s.mode='investigate';s.goal={x:s.memory.x,z:s.memory.z}}
  else{
   s.mode='explore';s.memory=null;
   if(old!=='explore'||!s.goal||dist(p,s.goal)<2){s.patrol=(s.patrol+3)%PATROL.length;s.goal=this.patrolGoal(p,s)}
  }
  s.visible=e?{id:e.id,x:e.x,z:e.z,y:e.y||0,crouch:e.crouch}:null;
  s.lookBias=(this.rng()-.5)*.058;s.heightBias=(this.rng()-.5)*.040;
  if(old!==s.mode&&!s.cover){s.nextPlan=0;s.route=[]}
  this.coverPlan(p,s,players,clock,injured);s.lastHP=p.hp;
  s.nextThink=clock+.18+this.rng()*.08;
 }
 input(p,players,clock,dt){
  const s=this.state(p,clock);
  if(clock>=s.nextThink)this.decide(p,s,players,clock);
  if(clock-s.lastCheck>.95){
   if(s.desired&&Math.hypot(p.x-s.lastX,p.z-s.lastZ)<.28){s.nextPlan=0;s.route=[];if(!s.cover&&s.mode==='explore'){s.patrol=(s.patrol+1)%PATROL.length;s.goal=this.patrolGoal(p,s)}}
   s.lastX=p.x;s.lastZ=p.z;s.lastCheck=clock;
  }
  const movementGoal=s.cover?(s.cover.phase==='travel'?s.cover.slot:null):s.goal;
  if(movementGoal)this.route(p,s,movementGoal,clock);else{s.route=[];s.planned=null}
  while(s.route.length&&dist(p,s.route[0])<.65)s.route.shift();
  const waypoint=s.route[0];let dx=0,dz=0;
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
  const seeking=s.cover?.phase==='travel',hiding=s.cover?.phase==='wait';
  const engaging=!seeking&&s.mode==='engage'&&!!e&&clock>=s.reactAt;
  const perceived=s.visible;
  const desired=e&&s.mode!=='regroup'&&!seeking?Math.atan2(perceived.x-p.x,perceived.z-p.z)+(s.lookBias||0):travel;
  const yaw=p.yaw+clamp(diff(desired,p.yaw),-dt*5.5,dt*5.5);
  const pitch=e&&s.mode!=='regroup'&&!seeking?Math.atan2((perceived.y||0)+(perceived.crouch?.92:1.30)-(p.y||0)-(p.crouch?1.03:1.53),Math.max(.5,dist(p,perceived)))+(s.heightBias||0):0;
  // A deliberate pause before a virtual action, rather than perfect tracking.
  const ready=engaging&&Math.abs(diff(desired,yaw))<.14&&Math.hypot(p.vx||0,p.vz||0)<.8;
  return {heading:travel,yaw,pitch,mx:0,mz:clamp(here,0,1),aim:engaging,fire:ready&&Math.sin(clock*2.8+s.patrol)>-.15,reload:p.ammo===0||s.mode==='regroup'&&p.ammo<4,crouch:!!hiding||!!(seeking&&s.cover.threatened),sprint:!!seeking&&!!s.cover.threatened&&here>.7};
 }
}
