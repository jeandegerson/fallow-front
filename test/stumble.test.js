import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STUMBLE_SECONDS,beginStumble,stumblePose} from '../docs/life-motion.js';
import {Match,move,player} from '../docs/sim.js';

const impact={region:'limb',point:[.1,.39,0]};
const avatar=()=>Object.assign(player('p','P',0),{x:16,z:-50,vx:0,vz:5,aim:true,sprint:true});
test('temporary stumble is optional and limited to the avatar running animation',()=>{
 for(const change of [{vx:0,vz:0},{wounded:true},{hp:0},{alive:false},{y:.2},{car:0}]){
  const p=Object.assign(avatar(),change);assert.equal(beginStumble(p,impact,()=>0),false);
 }
 assert.equal(beginStumble(avatar(),{...impact,region:'chest'},()=>0),false);
 assert.equal(beginStumble(avatar(),{...impact,point:[0,1.1,0]},()=>0),false);
 assert.equal(beginStumble(avatar(),impact,()=>.95),false);
 const p=avatar();assert.equal(beginStumble(p,impact,()=>0),true);
 assert.equal(p.tripLeft,STUMBLE_SECONDS);assert.equal(p.tripSerial,1);
 assert.equal(beginStumble(p,impact,()=>0),false);
 assert.equal(p.hp,100);
});
test('continuous fall, ground hold, quick recovery envelope has no broken endpoints',()=>{
 assert.equal(stumblePose(STUMBLE_SECONDS).weight,0);
 assert.equal(stumblePose(0).weight,0);
 assert.ok(stumblePose(STUMBLE_SECONDS*.65).weight>.95);
 let old=stumblePose(STUMBLE_SECONDS);
 for(let i=1;i<=120;i++){
  const pose=stumblePose(STUMBLE_SECONDS*(1-i/120));
  assert.ok(Object.values(pose).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.ok(Math.abs(pose.weight-old.weight)<.065);old=pose;
 }
});
test('existing movement inertia carries into stumble and recovers without a stuck avatar',()=>{
 const p=avatar(),z=p.z;
 assert.ok(beginStumble(p,impact,()=>0));
 p.input={mx:0,mz:1,jump:1,sprint:true,aim:true,yaw:0};
 move(p,1/30,[]);assert.ok(p.z>z&&p.vz<5&&!p.aim&&!p.sprint);
 for(let i=0;i<38;i++)move(p,1/30,[]);
 assert.equal(p.tripLeft,0);assert.ok(p.vz>0);assert.equal(p.y,0);
 assert.equal(p.jumpToken,1);
});
test('multiplayer state includes stumble and clears it on restart, no avatar deletion',()=>{
 const m=new Match('pose',()=>0),p=m.add('p','P',false,0);
 Object.assign(p,avatar());assert.ok(beginStumble(p,impact,()=>0));p.tripUntil=m.clock+p.tripLeft;
 const state=m.snapshot(false).players[0];assert.equal(state.tripSerial,1);assert.equal(state.tripLeft,STUMBLE_SECONDS);
 m.input('p',{mx:0,mz:1,yaw:0});for(let i=0;i<45;i++)m.tick(1/30);
 assert.equal(p.tripLeft,0);assert.ok(p.alive&&!p.wounded&&p.moving);
 m.restart();assert.equal(p.tripLeft,0);
});
