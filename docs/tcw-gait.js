// Lifted from The Coming World v1.103, town.js Animate(), commit
// 75b9267095911b745801f82e523f2c7e95f321bf (owner's existing code).
// Same stride envelope, cadence, hip/knee/ankle rotations and jog/run blend.
// Kept pure so the continuous Fallow Front garment mesh can follow its joints.
const deg=Math.PI/180;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const approach=(x,target,step)=>x+clamp(target-x,-step,step);
export function comingWorldGait(f,amount,pace,elapsed,reverse=false,extraCadence=1,sprintBlend=0){
 f.stride=approach(f.stride||0,clamp(amount),elapsed*4.7);
 pace=clamp(pace);
 const blend=Math.min(1,2*pace),fast=Math.max(0,2*pace-1);
 const run=blend*blend*(3-2*blend)*f.stride;
 const reach=fast*fast*(3-2*fast);
 f.runWeight=run*(.72+.28*reach);
 f.phase=((f.phase||0)+elapsed*((9.5+3.6*pace)*f.stride)*(reverse?-1:1)*extraCadence)%(2*Math.PI);
 const a=Math.sin(f.phase)*f.stride,b=Math.sin(f.phase*2)*f.stride,swing=Math.cos(f.phase)*f.stride;
 const liftL=Math.max(0,-swing),liftR=Math.max(0,swing);
 const body={x:.019*swing,y:.86-.061*a*a,z:0,pitch:3*f.stride*deg,yaw:-a*4*deg,roll:swing*2*deg};
 const legs=[{hip:(a*25-24*liftL)*deg,knee:47*liftL*deg,boot:0},{hip:(-a*25-24*liftR)*deg,knee:47*liftR*deg,boot:0}];
 const arms=[(-a*21+4)*deg,(a*21+4)*deg];
 if(run>0){
  const lean=reverse?.04+.02*reach:.115+.115*reach;
  const length=.297+.053*reach+.085*sprintBlend;
  const height=.813-.009*reach-.026*sprintBlend-(.029+.014*reach+.009*sprintBlend)*Math.cos(2*f.phase);
  body.y+=(height-body.y)*run;
  body.pitch+=(lean-body.pitch)*run;
  body.yaw-=(.055+.04*reach)*a*run;
  for(let i=0;i<2;i++){
   const leg=legs[i],phase=f.phase+i*Math.PI;
   const swing=Math.max(0,-Math.cos(phase)),forward=-length*Math.sin(phase);
   const lift=swing*(.145+.09*reach+.04*sprintBlend-(.065+.055*reach)*forward/length);
   const drop=height-.06*Math.cos(lean)-.072-lift;
   const half=Math.acos(Math.min(1,Math.hypot(drop,forward)/.728));
   const hip=-Math.atan2(forward,drop)-half;
   leg.hip+=(hip-lean-leg.hip)*run;
   leg.knee+=(2*half-leg.knee)*run;
   leg.boot=((.44+.26*reach)*swing-hip-2*half)*run;
  }
  arms[0]-=run*((.13+.26*reach)*a+.11+.06*reach);
  arms[1]+=run*((.13+.26*reach)*a-.11-.06*reach);
 }
 return {body,legs,arms,run,reach,a,b,swing,stride:f.stride};
}
