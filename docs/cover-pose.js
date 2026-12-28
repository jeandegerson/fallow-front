// Contact-adaptive posture for the fictional avatar and the existing scene boxes.
// No new immunity, movement snapping, or opponent-position queries.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function coverContact(p,walls){
 if(!p.crouch||p.y>.035)return null;
 const speed=Math.hypot(p.vx||0,p.vz||0);
 if(speed>2.0)return null;
 let best=null;
 for(let k=0;k<walls.length;k++){
  const o=walls[k];
  if(o.h<.72||o.h>=1.52)continue;
  const hx=o.w/2,hz=o.d/2,x=p.x-o.x,z=p.z-o.z;
  const dx=x-clamp(x,-hx,hx),dz=z-clamp(z,-hz,hz),distance=Math.hypot(dx,dz);
  const limit=p.coverId===k?1.1:.88;
  if(distance<.001||distance>limit)continue;
  const depth=clamp(o.type==='sandbag'?(1.49-o.h)/.62:(1.555-o.h)/.57)*clamp((2.0-speed)/1.20);
  if(depth<.025)continue;
  // Prefer the nearest usable prop and hold a current surface at a seam.
  const score=distance-(p.coverId===k?.035:0);
  if(!best||score<best.score)best={id:k,depth,height:o.h,nx:dx/distance,nz:dz/distance,score};
 }
 return best;
}
// A standing peek needs an exposed end, not just a nearby building.
// Check the complete footprint, including adjoining boxes at house corners.
function edgeNearby(p,walls,heading){
 const fx=Math.sin(heading),fz=Math.cos(heading);
 let contact=false,left=false,right=false;
 for(const o of walls){
  if(o.h<1.05)continue;
  const x=p.x-o.x,z=p.z-o.z,hx=o.w/2,hz=o.d/2;
  if(Math.abs(x)>hx+1.85||Math.abs(z)>hz+1.85)continue;
  const dx=x-clamp(x,-hx,hx),dz=z-clamp(z,-hz,hz);
  const dist=Math.hypot(dx,dz);
  if(dist>.001&&dist<=(p.coverNearby?1.12:.95)&&dx*fx+dz*fz<-.15*dist)contact=true;
  for(const sign of [-1,1]){
   const a=x+sign*.68*fz,b=z-sign*.68*fx;
   const u=fx>=0?1:-1,v=fz>=0?1:-1;
   const ax=Math.max(.000001,Math.abs(fx)),az=Math.max(.000001,Math.abs(fz));
   if(Math.max(0,(-hx-u*a)/ax,(-hz-v*b)/az)<=Math.min(1.25,(hx-u*a)/ax,(hz-v*b)/az)){
    if(sign<0)left=true;else right=true;
   }
  }
  if(left&&right)return false;
 }
 return contact;
}
// Sideways input is an avatar pose only while aiming against
// actual scene geometry. Forward/back input always remains locomotion.
export function coverLeanInput(p,walls,heading,x,z,dt){
 let near=!p.crouch&&!(p.y>.035)&&edgeNearby(p,walls,heading);
 if(p.crouch&&!(p.y>.035)){
  for(const o of walls){
   if(o.h<.72)continue;
   const dx=p.x-o.x-clamp(p.x-o.x,-o.w/2,o.w/2),dz=p.z-o.z-clamp(p.z-o.z,-o.d/2,o.d/2);
   const distance=Math.hypot(dx,dz);
   if(distance<.001||distance>(p.coverNearby?1.10:.89))continue;
   // Do not grab unrelated scenery behind the avatar.
   if((dx*Math.sin(heading)+dz*Math.cos(heading))/distance>(p.coverLeanActive?.70:.44))continue;
   near=true;break;
  }
 }
 p.coverNearby=near;
 near=near&&p.aim&&(Math.abs(z)<.34||Math.abs(x)>Math.abs(z)*1.65)&&Math.hypot(p.vx||0,p.vz||0)<2.1;
 p.coverLeanActive=near;
 let target=near&&Math.abs(x)>.08?clamp(x*1.35,-1,1):0;
 // Limit a diagonal lean before the head enters a solid wall.
 if(target||p.coverLean){
  const cx=Math.cos(p.yaw||0),cz=-Math.sin(p.yaw||0);
  let lo=-1,hi=1;
  for(const o of walls){
   if(o.h<(p.crouch?.95:1.4))continue;
   const a=p.x-o.x,b=p.z-o.z,hx=o.w/2+.09,hz=o.d/2+.09;
   if(Math.abs(a)>hx+.75||Math.abs(b)>hz+.75)continue;
   const dx=a-clamp(a,-hx,hx),dz=b-clamp(b,-hz,hz);
   const dot=.75*(cx*dx+cz*dz);
   if(dot>0)lo=Math.max(lo,-(dx*dx+dz*dz)/dot);
   if(dot<0)hi=Math.min(hi,-(dx*dx+dz*dz)/dot);
  }
  target=clamp(target,lo,hi);
  p.coverLean=clamp(p.coverLean||0,lo,hi);
 }
 const prior=p.coverLean||0;
 p.coverLean=prior+(target-prior)*(1-Math.exp(-Math.max(0,dt)*15));
 if(!target&&Math.abs(p.coverLean)<.003)p.coverLean=0;
 return near&&Math.abs(x)>.08?{x:0,z:0}:{x,z};
}
export function leanOffsets(p){
 const l=clamp(p.coverLean||0,-1,1),cos=Math.cos(p.yaw||0),sin=Math.sin(p.yaw||0);
 return {l,headX:.75*l*cos,headZ:-.75*l*sin,torsoX:.48*l*cos,torsoZ:-.48*l*sin,actionX:.68*l*cos,actionZ:-.68*l*sin};
}
export function updateCoverPose(p,walls,dt){
 const c=coverContact(p,walls);
 // Only the on-screen avatar rises, proportionate to the scene object.
 const target=c?(p.aim?Math.min(c.depth,clamp((1.03-c.height-.09)/.49)):c.depth):0;
 const rise=c&&p.aim?clamp((c.height+.09-1.03)/.50):0;
 p.coverRise=(p.coverRise||0)+(rise-(p.coverRise||0))*(1-Math.exp(-Math.max(0,dt)*13));
 const prior=p.coverDepth||0,f=1-Math.exp(-Math.max(0,dt)*(target>prior?12:15));
 p.coverDepth=prior+(target-prior)*f;
 if(c){
  p.coverId=c.id;
  const n=1-Math.exp(-Math.max(0,dt)*18);
  p.coverNX=(p.coverNX||0)+(c.nx-(p.coverNX||0))*n;
  p.coverNZ=(p.coverNZ||0)+(c.nz-(p.coverNZ||0))*n;
 }else if(p.coverDepth<.004&&p.coverRise<.004){p.coverId=-1;p.coverDepth=0;p.coverNX=0;p.coverNZ=0;}
}
export function avatarProfile(p){
 if(p.wounded){
  const x=Math.sin(p.yaw),z=Math.cos(p.yaw),y=p.y||0;
  return {l:0,headX:.56*x,headZ:.56*z,torsoX:.2*x,torsoZ:.2*z,legX:-.4*x,legZ:-.4*z,
   head:y+.34,torso:y+.24,legs:y+.15,headRadius:.19,torsoRadius:.26,legRadius:.2,armRadius:.14,armOffset:.26,
   actionX:0,actionZ:0,actionHeight:y+.28,eyeHeight:y+.36,depth:0};
 }
 const base=p.y||0,d=p.crouch?clamp(p.coverDepth||0):0,r=p.crouch?clamp(p.coverRise||0):0;
 return {...leanOffsets(p),head:(p.crouch?1.19-.56*d+.12*d*(1-d)+.46*r:1.65)+base,torso:(p.crouch?.82-.33*d+.31*r:1.13)+base,legs:(p.crouch?.35-.12*d+.13*r:.48)+base,
  headRadius:.245-.055*d,torsoRadius:.38-.11*d,legRadius:.32-.07*d,armRadius:.185-.025*d,armOffset:.35-.08*d,
  actionHeight:(p.crouch?1.03-.49*d+.50*r:1.53)+base,eyeHeight:(p.crouch?1.15-.47*d+.37*r:1.52)+base,depth:d};
}
