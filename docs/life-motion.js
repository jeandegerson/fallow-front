// Visual animation envelopes; no game rules or weapon mechanisms.
export const RELOAD_SECONDS=2.05;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
export function reloadPose(t){
 t=clamp(t);
 return {lower:pulse(t,0,.19,.72,1),free:pulse(t,.17,.39,.53,.77),turn:pulse(t,.08,.30,.63,.91),inspect:pulse(t,.36,.52,.69,.91)};
}
export function analogSpeed(pace,maxSprint){pace=clamp(pace);return 2.25+2.35*pace+(maxSprint-4.6)*Math.max(0,2*pace-1)**2}

// Same floating joystick travel controls the low run, with a gentle lower band.
export function crouchAnalogSpeed(pace,max=4.55){
 pace=clamp(pace);return 1.35+.70*Math.min(1,pace*2)+(max-2.05)*Math.max(0,2*pace-1)**1.35;
}
