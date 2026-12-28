// Original procedural low locomotion, informed by general animation references.
// The quick cycle has a separate silhouette, brief flight, compression and
// extension; no changes to the shared gameplay movement.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const TAU=Math.PI*2;
export const lowStance=run=>mix(.64,.39,clamp(run));
const unit=x=>((x%1)+1)%1;
function pulse(u,a,b,c){
 if(u<=a||u>=c)return 0;
 return u<b?smooth((u-a)/(b-a)):1-smooth((u-b)/(c-b));
}
export function lowStep(phase,stride,run){
 const u=unit(phase/TAU),stance=lowStance(run),amplitude=mix(.235,.435,run)*stride;
 let travel,lift,boot;
 if(u<stance){
  travel=1-2*u/stance;
  lift=0;
  // Rolling push-off remains a continuous ground contact.
  boot=.26*run*smooth((u/stance-.63)/.37)*stride;
 }else{
  const t=(u-stance)/(1-stance),t2=t*t,t3=t2*t;
  const tangent=-2*(1-stance)/stance;
  // Match stance velocity at both joins, with a stronger early swing arc.
  travel=-1+2*(3*t2-2*t3)+tangent*(2*t3-3*t2+t);
  lift=mix(.115,.238,run)*Math.sin(Math.PI*t)**1.5*(1+.18*run*Math.sin(TAU*t))*stride;
  boot=(.26*run*(1-smooth(t))-.18*Math.sin(Math.PI*t)**1.3)*stride;
 }
 const soleHeight=.075*Math.cos(boot)+Math.max(.18*Math.sin(boot),-.075*Math.sin(boot));
 return {z:amplitude*travel,y:soleHeight+lift,boot,lift,planted:u<stance};
}
export function crouchGait(phase,stride,run){
 stride=clamp(stride);run=clamp(run);
 const wave=Math.sin(phase),double=Math.cos(2*phase),u=unit(phase/Math.PI);
 const stance=lowStance(run),flightStart=2*stance;
 const flight=flightStart<1&&u>flightStart?Math.sin(Math.PI*(u-flightStart)/(1-flightStart))**1.5:0;
 // A restrained compression after contact, a clear upward accent at push-off.
 const lowBob=-.014*stride*double;
 const runBob=stride*(-.024*pulse(u,0,.19,.48)+.030*pulse(u,.48,.86,1));
 const body={
  x:mix(.012,.025,run)*Math.cos(phase)*stride,
  y:mix(.626,.646,run)+mix(lowBob,runBob,run),
  z:mix(-.016,.025,run)+.018*run*pulse(u,.40,.76,1)*stride,
  pitch:mix(.16,.70,smooth(run))+mix(.014,.036,run)*stride*Math.sin(2*phase),
  yaw:-mix(.024,.066,run)*wave*stride,
  roll:mix(.020,.034,run)*Math.cos(phase)*stride
 };
 const feet=[lowStep(phase,stride,run),lowStep(phase+Math.PI,stride,run)];
 const clearing=.032*run*stride*flight;
 for(const foot of feet){if(!foot.planted){foot.y+=clearing;foot.lift+=clearing}}
 const arm= mix(.14,.26,run)*wave*stride;
 return {body,feet,flight,arms:[arm,-arm]};
}
