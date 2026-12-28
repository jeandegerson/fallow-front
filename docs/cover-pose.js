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
// Sideways input is an avatar pose only while aiming and crouched against
// actual scene geometry. Forward/back input always remains locomotion.
export function coverLeanInput(p,walls,heading,x,z,dt){
 let near=false;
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
 const target=near&&Math.abs(x)>.08?clamp(x,-1,1):0;
 const prior=p.coverLean||0;
 p.coverLean=prior+(target-prior)*(1-Math.exp(-Math.max(0,dt)*15));
 if(!target&&Math.abs(p.coverLean)<.003)p.coverLean=0;
 return near&&Math.abs(x)>.08?{x:0,z:0}:{x,z};
}
export function leanOffsets(p){
 const l=clamp(p.coverLean||0,-1,1),cos=Math.cos(p.yaw||0),sin=Math.sin(p.yaw||0);
 return {l,headX:.42*l*cos,headZ:-.42*l*sin,torsoX:.26*l*cos,torsoZ:-.26*l*sin,actionX:.35*l*cos,actionZ:-.35*l*sin};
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
 const base=p.y||0,d=p.crouch?clamp(p.coverDepth||0):0,r=p.crouch?clamp(p.coverRise||0):0;
 return {...leanOffsets(p),head:(p.crouch?1.19-.56*d+.12*d*(1-d)+.46*r:1.65)+base,torso:(p.crouch?.82-.33*d+.31*r:1.13)+base,legs:(p.crouch?.35-.12*d+.13*r:.48)+base,
  headRadius:.245-.055*d,torsoRadius:.38-.11*d,legRadius:.32-.07*d,armRadius:.185-.025*d,armOffset:.35-.08*d,
  actionHeight:(p.crouch?1.03-.49*d+.50*r:1.53)+base,eyeHeight:(p.crouch?1.15-.47*d+.37*r:1.52)+base,depth:d};
}
