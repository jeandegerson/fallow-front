// Deliberately stylised arcade-world animation and HP rules, not physical modelling.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const THROWABLE_COUNT=2;
export const chargeFraction=(held)=>clamp(held/1.15);
export function newThrowable(id,p,charge,clock){
 const c=clamp(charge),x=p.x,z=p.z,y=(p.y||0)+(p.crouch?1.04:1.4);
 return {id,owner:p.id,team:p.team,x,y,z,ox:x,oy:y,oz:z,dx:Math.sin(p.yaw),dz:Math.cos(p.yaw),charge:c,started:clock,flight:.56+.46*c,travel:4+16*c,settled:false,blockedAt:null};
}
// Scripted game-space arc. Scene boxes interrupt the animation; no physical
// projectile or real-world equipment calculations are used.
export function advanceThrowable(g,clock,walls,rayBox){
 const t=clamp((clock-g.started)/g.flight);
 if(!g.settled){
  const x=g.ox+g.dx*g.travel*t,z=g.oz+g.dz*g.travel*t,y=g.oy*(1-t)+Math.sin(Math.PI*t)*(1.25+2.0*g.charge);
  const dx=x-g.x,dy=y-g.y,dz=z-g.z,len=Math.hypot(dx,dy,dz);
  let hit=Infinity;
  if(len>.000001)for(const w of walls)hit=Math.min(hit,rayBox(g.x,g.y,g.z,dx/len,dy/len,dz/len,w));
  if(hit<=len){g.settled=true;g.blockedAt=clock;g.y=Math.max(.075,g.y); }
  else{g.x=x;g.z=z;g.y=Math.max(.075,y);if(t>=1)g.settled=true;}
 }
 if(g.blockedAt!==null)g.y=Math.max(.075,g.y-.24);
 return clock-g.started>=g.flight+1.20;
}
// Abstract game HP and cosmetic severity. Not actual blast effects.
export function virtualBlastHP(distance){return distance<2.0?100:distance<4.0?Math.round(100*(4-distance)/2):0;}
