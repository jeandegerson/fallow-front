import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WALLS,player,move,Match} from '../docs/sim.js';
import {avatarProfile} from '../docs/cover-pose.js';
const step=(p,n=30)=>{for(let i=0;i<n;i++)move(p,1/30)};
test('side input bends upper avatar with planted root near sandbags, crates and both wall heights',()=>{
 for(const o of [WALLS.find(w=>w.type==='sandbag'),WALLS.find(w=>w.type==='crate'),WALLS.find(w=>w.type==='wall'),WALLS.find(w=>w.type==='stone'&&w.w>w.d)]){
  const p=player('p','P',0);Object.assign(p,{x:o.x,z:o.z-o.d/2-.39});
  const x=p.x,z=p.z;p.input={crouch:true,aim:true,yaw:0,heading:0};step(p);
  for(const sign of [-1,1]){p.input.mx=sign;step(p);assert.ok(p.coverLean*sign>.99);assert.equal(p.x,x);assert.equal(p.z,z);
   const profile=avatarProfile(p);assert.ok(profile.headX*sign>.40);assert.ok(profile.torsoX*sign>.24);assert.equal(p.moving,false);}
  p.input.mx=0;step(p);assert.equal(p.coverLean,0);assert.equal(p.x,x);assert.equal(p.z,z);
 }
});
test('ordinary strafe, forward/backward disengage and looking away never trap the avatar',()=>{
 const p=player('p','P',0);Object.assign(p,{x:0,z:-1.19});
 p.input={crouch:true,aim:true,mx:1,yaw:0};step(p,20);assert.ok(p.coverLean>.9);
 p.input={crouch:true,aim:true,mz:-1,yaw:0};step(p,30);assert.ok(p.z<-2.5);assert.equal(p.coverLean,0);
 p.input={crouch:true,aim:true,mx:1,yaw:0};step(p);assert.ok(p.x>1);assert.equal(p.coverLean,0);
 Object.assign(p,{x:0,z:-1.19,vx:0,vz:0});p.input={crouch:true,aim:false,mx:1,yaw:0};step(p);assert.ok(p.x>1);
 Object.assign(p,{x:0,z:-1.19,vx:0,vz:0});p.input={crouch:true,aim:true,mx:1,yaw:Math.PI};step(p);assert.ok(p.x<-1);assert.equal(p.coverLean,0);
});
test('lean is computed by the simulation and present in multiplayer snapshots',()=>{
 const m=new Match('QA',()=>.5),p=m.add('a','A',false,0);
 Object.assign(p,{x:0,z:-1.19});m.input('a',{crouch:true,aim:true,mx:-1,coverLean:1});
 for(let i=0;i<30;i++)m.tick(1/30);
 const q=m.snapshot().players[0];assert.ok(q.coverLean<-.99);assert.equal(q.x,0);assert.equal(q.z,-1.19);
 m.input('a',{crouch:true,aim:true,mx:0,coverLean:1});
 for(let i=0;i<30;i++)m.tick(1/30);assert.equal(p.coverLean,0);
});
test('held Assault action repeats more quickly than the previous game build, and releasing stops it',()=>{
 for(let team=0;team<2;team++){
  const m=new Match('QA',()=>.5),p=m.add('a','A',false,team,'assault'),start=p.ammo;
  m.input('a',{fire:true,fireToken:1});
  for(let i=0;i<30;i++)m.tick(1/30);
  const used=start-p.ammo;assert.ok(used>=7&&used<=10);
  m.input('a',{fire:false,fireToken:1});for(let i=0;i<12;i++)m.tick(1/30);assert.equal(p.ammo,start-used);
 }
});
