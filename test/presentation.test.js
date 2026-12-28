import {test} from 'node:test';
import assert from 'node:assert/strict';
import {opponentInView,blendPose} from '../docs/presentation.js';
const me={id:'me',team:0},eye={x:0,y:1.5,z:0},other={id:'other',team:1,alive:true,x:0,z:10};
test('visual readiness respects central view, friendly figures, dead figures and occlusion',()=>{
 const ready=(q,walls=[],wasReady=false)=>opponentInView(me,eye,0,0,[q],walls,wasReady);
 assert.equal(ready(other),true);
 assert.equal(ready({...other,team:0}),false);
 assert.equal(ready({...other,alive:false}),false);
 assert.equal(ready({...other,x:8}),false);
 assert.equal(ready({...other,z:-8}),false);
 assert.equal(ready(other,[{x:0,z:5,w:5,d:1,h:3}]),false);
 assert.equal(ready({...other,x:2},[],true),true);
 assert.equal(ready({...other,x:2}),false);
});
test('pose transitions remain smooth and independent of render rate',()=>{
 const run=(hz,value,target)=>{for(let i=0;i<hz/2;i++)value=blendPose(value,target,1/hz);return value};
 assert.ok(Math.abs(run(30,0,1)-run(60,0,1))<1e-12);
 assert.ok(Math.abs(run(30,1,0)-run(60,1,0))<1e-12);
 assert.ok(blendPose(0,1,1/30)>0&&blendPose(0,1,1/30)<.5);
 assert.ok(run(30,1,0)<.04);
});
import {spring,strideSample,twoBoneMid} from '../docs/presentation.js';
test('underdamped movement conserves momentum, overshoots, and settles independently of frame rate',()=>{
 const at=(hz,time)=>{let s=[0,7];for(let i=0;i<Math.round(hz*time);i++)s=spring(...s,0,1/hz,19,.45);return s};
 for(const hz of [30,60,120]){
  assert.ok(at(hz,.1)[0]>.12);
  assert.ok(at(hz,.25)[0]<0);
  assert.ok(Math.abs(at(hz,1)[0])<.002);
  assert.ok(Math.abs(at(hz,.5)[0]-at(60,.5)[0])<1e-9);
 }
});
test('gait has a real support and pronounced swing, continuous through foot placement',()=>{
 for(const r of [0,.5,1]){
  const stance=.64-.16*r;
  assert.equal(strideSample(0,r).planted,true);
  assert.equal(strideSample(stance/2,r).lift,0);
  assert.ok(strideSample(stance+(1-stance)*.5,r).lift>.99);
  assert.ok(Math.abs(strideSample(stance-1e-6,r).travel-strideSample(stance+1e-6,r).travel)<.001);
  assert.ok(Math.abs(strideSample(1-1e-6,r).travel-strideSample(0,r).travel)<.001);
 }
});
test('two-bone articulation respects both segment lengths for bent reachable poses',()=>{
 const a={x:0,y:0,z:0},b={x:.1,y:-.5,z:.1},hint={x:.05,y:-.2,z:.3};
 const m=twoBoneMid(a,b,hint,.33,.32);
 const distance=(x,y)=>Math.hypot(x.x-y.x,x.y-y.y,x.z-y.z);
 assert.ok(Math.abs(distance(a,m)-.33)<1e-9);
 assert.ok(Math.abs(distance(b,m)-.32)<1e-9);
 assert.ok(m.z>.1);
});
import {garmentDefinition,writeGarment} from '../docs/garments.js';
test('continuous garment remains one finite joint-following surface in a deep bend',()=>{
 for(const arm of [true,false]){
  const def=garmentDefinition(arm),out=new Float32Array(def.uvs.length/2*3);
  writeGarment(def,{x:0,y:.8,z:0},{x:0,y:.4,z:.1},{x:0,y:.5,z:.45},out);
  assert.ok(out.every(Number.isFinite));assert.ok(def.indices.every(i=>i>=0&&i<out.length/3));
  for(let i=0;i<def.profile.length;i++){
   const a=i*(def.N+1)*3,b=(i*(def.N+1)+def.N)*3;
   assert.ok(Math.hypot(out[a]-out[b],out[a+1]-out[b+1],out[a+2]-out[b+2])<1e-6);
  }
 }
});
test('swing velocity joins the planted step continuously',()=>{
 for(const r of [0,.5,1]){
  const e=.000001,s=.64-.16*r;
  const l=(strideSample(s,r).travel-strideSample(s-e,r).travel)/e;
  const next=(strideSample(s+e,r).travel-strideSample(s,r).travel)/e;
  assert.ok(Math.abs(l-next)<.001);
 }
});
import {comingWorldGait} from '../docs/tcw-gait.js';
test('Coming World v1.103 gait reproduces its walking joint angles and pelvis height',()=>{
 const deg=Math.PI/180;
 let f={phase:Math.PI/2,stride:1};
 let g=comingWorldGait(f,1,0,0);
 assert.ok(Math.abs(g.body.y-.799)<1e-9);
 assert.ok(Math.abs(g.legs[0].hip-25*deg)<1e-9);
 assert.ok(Math.abs(g.legs[1].hip+25*deg)<1e-9);
 f={phase:0,stride:1};g=comingWorldGait(f,1,0,0);
 assert.ok(Math.abs(g.legs[1].hip+24*deg)<1e-9);
 assert.ok(Math.abs(g.legs[1].knee-47*deg)<1e-9);
});
test('Coming World sprint reproduces its forward lean, knee solution and cadence',()=>{
 const f={phase:0,stride:1};let g=comingWorldGait(f,1,1,0);
 assert.equal(g.run,1);assert.ok(Math.abs(g.body.pitch-.23)<1e-9);
 assert.ok(Math.abs(g.body.y-(.813-.009-.043))<1e-9);
 // Formula from the original forward leg pose at zero phase.
 const expected=2*Math.acos(Math.min(1,(g.body.y-.06*Math.cos(.23)-.072)/.728));
 assert.ok(Math.abs(g.legs[0].knee-expected)<1e-9);
 for(const hz of [30,60,120]){
  const p={phase:0,stride:1};for(let i=0;i<hz;i++)comingWorldGait(p,1,1,1/hz);
  assert.ok(Math.abs(p.phase-(13.1%(2*Math.PI)))<1e-9);
  comingWorldGait(p,0,0,.25);assert.equal(p.stride,0);
 }
});
test('Fallow Front sprint uses longer strides instead of speeding up the old gait',()=>{
 const a={phase:0,stride:1},b={phase:0,stride:1};comingWorldGait(a,1,1,.1);comingWorldGait(b,1,1,.1,false,.905,1);
 assert.ok(b.phase<a.phase);
 for(let k=0;k<32;k++){const phase=k/32*Math.PI*2;
  const g=comingWorldGait({phase,stride:1},1,1,0,false,.905,1);
  assert.ok(g.legs.every(l=>Object.values(l).every(Number.isFinite)));
 }
 const old=comingWorldGait({phase:Math.PI/2,stride:1},1,1,0);
 const revised=comingWorldGait({phase:Math.PI/2,stride:1},1,1,0,false,.905,1);
 assert.ok(Math.abs(old.legs[0].hip-revised.legs[0].hip)>.03);
});
