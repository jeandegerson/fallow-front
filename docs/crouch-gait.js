// Dedicated low locomotion cycle: fixed foot contact phase, continuous swing,
// stable pelvis. This is purely a visual pose for the existing game movement.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const TAU=Math.PI*2;
export function lowStep(phase,stride,run){
 const u=((phase/TAU)%1+1)%1,stance=mix(.64,.45,run);
 const amplitude=mix(.235,.435,run)*stride;
 let travel,lift,boot;
 if(u<stance){
  travel=1-2*u/stance;
  lift=0;
  // The sole stays flat through most of the support phase.
  boot=.17*run*smooth((u/stance-.72)/.28)*stride;
 }else{
  const t=(u-stance)/(1-stance),t2=t*t,t3=t2*t;
  const tangent=-2*(1-stance)/stance;
  // Hermite joins both stance endpoints with the same horizontal velocity.
  travel=-1+2*(3*t2-2*t3)+tangent*(2*t3-3*t2+t);
  lift=mix(.115,.190,run)*Math.sin(Math.PI*t)**1.5*stride;
  boot=(.17*run*(1-smooth(t))-.18*Math.sin(Math.PI*t)**1.3)*stride;
 }
 // Account for boot-sole rotation rather than lifting a planted foot visually.
 const soleHeight=.075*Math.cos(boot)+Math.max(.18*Math.sin(boot),-.075*Math.sin(boot));
 return {z:amplitude*travel,y:soleHeight+lift,boot,lift,planted:u<stance};
}
export function crouchGait(phase,stride,run){
 stride=clamp(stride);run=clamp(run);
 const wave=Math.sin(phase),double=Math.cos(2*phase);
 const body={
  x:.012*Math.cos(phase)*stride,
  y:mix(.626,.675,run)-.014*stride*double,
  z:mix(-.016,.014,run),
  pitch:mix(.16,.31,run)+.014*stride*Math.sin(2*phase),
  yaw:-.024*wave*stride,
  roll:.020*Math.cos(phase)*stride
 };
 return {body,feet:[lowStep(phase,stride,run),lowStep(phase+Math.PI,stride,run)],arms:[.14*wave*stride,-.14*wave*stride]};
}
