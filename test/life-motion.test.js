import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reloadPose,analogSpeed,RELOAD_SECONDS} from '../docs/life-motion.js';
import {SPRINT_SPEED,move,player} from '../docs/sim.js';
import {stepSurface,shelterAt} from '../docs/ambience.js';
test('graduated joystick reaches the shared sprint speed without a Run button',()=>{
 assert.equal(analogSpeed(0,SPRINT_SPEED),2.25);
 assert.ok(analogSpeed(.5,SPRINT_SPEED)<4.1);
 assert.equal(analogSpeed(1,SPRINT_SPEED),SPRINT_SPEED);
 assert.equal(SPRINT_SPEED,5.8);
 const p=player('t','T',0);p.x=15;p.z=-50;p.input={mx:0,mz:1,yaw:0,sprint:true};for(let i=0;i<30;i++)move(p,1/30);
 assert.ok(Math.abs(p.vz-5.8)<1e-8);
});
test('reload animation releases and regrips the virtual prop, then ends in the original pose',()=>{
 assert.equal(RELOAD_SECONDS,2.05);
 assert.deepEqual(reloadPose(0),{lower:0,free:0,turn:0,inspect:0});
 assert.deepEqual(reloadPose(1),{lower:0,free:0,turn:0,inspect:0});
 assert.ok(reloadPose(.45).free>.9&&reloadPose(.45).lower>.9);
 assert.ok(reloadPose(.85).free<.01&&reloadPose(.85).lower>0);
 for(let i=0;i<=100;i++)assert.ok(Object.values(reloadPose(i/100)).every(v=>v>=0&&v<=1));
});
test('recorded footsteps switch between road, wet ground and sheltered stone',()=>{
 assert.equal(stepSurface(0,-20),'gravel');assert.equal(stepSurface(-50,22),'leaves');assert.equal(stepSurface(-13,-15),'stone');
 assert.ok(shelterAt(-13,-15));assert.ok(!shelterAt(14,-16));
});
test('recorded shot playback skips the quiet 401ms lead-in',async()=>{
 const {FieldSound}=await import('../docs/ambience.js');
 const starts=[],node=()=>({connect(){return this},gain:{value:0},threshold:{},knee:{},ratio:{},attack:{},release:{}});
 const ctx={state:'running',destination:node(),createDynamicsCompressor:node,createGain:node,createBufferSource(){return {...node(),start(time,offset){starts.push([time,offset])}}}};
 const audio=new FieldSound(ctx);audio.active=true;audio.buffers.shot={duration:2.45};audio.buffers.reload={duration:1.9};
 assert.equal(audio.recording('shot',.95),true);assert.equal(audio.recording('reload',.82,0,.2),true);
 assert.deepEqual(starts,[[0,.401],[0,.2]]);
});
test('crouched running reaches a lower sprint speed with independent low walking pace',async()=>{
 const {CROUCH_RUN_SPEED}=await import('../docs/sim.js');const {crouchAnalogSpeed}=await import('../docs/life-motion.js');
 assert.ok(CROUCH_RUN_SPEED<SPRINT_SPEED&&CROUCH_RUN_SPEED>4.1);
 assert.equal(crouchAnalogSpeed(.5,CROUCH_RUN_SPEED),2.05);
 assert.equal(crouchAnalogSpeed(1,CROUCH_RUN_SPEED),CROUCH_RUN_SPEED);
 for(let i=1;i<=20;i++)assert.ok(crouchAnalogSpeed(i/20)>=crouchAnalogSpeed((i-1)/20));
 const p=player('p','P',0);Object.assign(p,{x:12,z:-50});p.input={crouch:true,sprint:true,mz:1,yaw:0};
 for(let i=0;i<30;i++)move(p,1/30);assert.ok(p.crouch&&p.sprint);assert.ok(Math.abs(p.vz-CROUCH_RUN_SPEED)<.0001);
 p.input={crouch:true,aim:true,sprint:true,mz:1,yaw:0};for(let i=0;i<20;i++)move(p,1/30);
 assert.equal(p.sprint,false);assert.ok(Math.abs(p.vz-2.05)<.001);
});
