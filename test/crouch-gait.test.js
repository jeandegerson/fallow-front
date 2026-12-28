import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crouchGait,lowStep,lowStance} from '../docs/crouch-gait.js';
const TAU=Math.PI*2;
test('crouched idle and low run have a stable lower body, balanced alternating steps',()=>{
 for(const run of [0,.5,1]){
  const heights=[];let planted=0,lifted=0;
  for(let i=0;i<240;i++){const phase=i/240*TAU,g=crouchGait(phase,1,run);heights.push(g.body.y);
   for(const foot of g.feet){
    assert.ok([foot.y,foot.z,foot.boot,foot.lift].every(Number.isFinite));
    const toe=.18*Math.sin(foot.boot),heel=-.075*Math.sin(foot.boot),lowest=foot.y-.075*Math.cos(foot.boot)-Math.max(toe,heel);
    if(foot.planted){assert.ok(Math.abs(lowest)<1e-9);planted++}else{assert.ok(lowest>=-1e-9);lifted++}
   }
  }
  assert.ok(Math.max(...heights)-Math.min(...heights)<.06);assert.ok(planted>0&&lifted>0);
 }
 for(const phase of [0,1,2,3]){const g=crouchGait(phase,0,0);assert.ok(g.feet.every(f=>Math.abs(f.z)<1e-9&&Math.abs(f.y-.075)<1e-9));assert.equal(g.body.y,.626)}
});
test('low gait ankle path has continuous positions and velocities through step boundaries',()=>{
 for(const stride of [.2,.6,1])for(const run of [0,.5,1]){
  const stance=lowStance(run);
  for(const boundary of [0,stance*TAU,TAU]){
   const e=1e-5,a=lowStep(boundary-e,stride,run),b=lowStep(boundary,stride,run),c=lowStep(boundary+e,stride,run);
   for(const key of ['z','y','boot']){
    assert.ok(Math.abs(a[key]-b[key])<.0001&&Math.abs(c[key]-b[key])<.0001);
    assert.ok(Math.abs((b[key]-a[key])/e-(c[key]-b[key])/e)<.025,key);
   }
  }
 }
});

test('crouched running has a distinct driven silhouette and true aerial intervals',()=>{
 const still=crouchGait(0,0,0),run=crouchGait(0,1,1);
 assert.ok(run.body.pitch-still.body.pitch>.50);
 let walkFlight=0,runFlight=0,minLift=0,headLift=0;
 for(let i=0;i<360;i++){
  const phase=i/360*TAU,walk=crouchGait(phase,1,0),fast=crouchGait(phase,1,1);
  if(walk.feet.every(f=>!f.planted))walkFlight++;
  if(fast.feet.every(f=>!f.planted)){runFlight++;minLift=Math.max(minLift,Math.min(...fast.feet.map(f=>f.lift)))}
  headLift=Math.max(headLift,fast.body.y);
 }
 assert.equal(walkFlight,0);assert.ok(runFlight/360>.2&&runFlight/360<.25);
 assert.ok(minLift>.045);assert.ok(headLift>.67);
});
