import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coverContact,avatarProfile,updateCoverPose} from '../docs/cover-pose.js';
import {WALLS,Match,move,player,blocked,cast} from '../docs/sim.js';
const sit=(p)=>{p.input={crouch:true,yaw:0};for(let i=0;i<40;i++)move(p,1/30);return p};
test('crouched avatar adapts to actual sandbag and crate heights, without moving the root',()=>{
 for(const type of ['sandbag','crate']){
  const o=WALLS.find(w=>w.type===type),p=player('p','P',0);
  Object.assign(p,{x:o.x,z:o.z-o.d/2-.38});
  const x=p.x,z=p.z;assert.ok(!blocked(x,z));sit(p);
  const profile=avatarProfile(p);
  assert.ok(p.coverDepth>.3);assert.ok(profile.head+profile.headRadius<o.h);
  assert.ok(profile.torso+profile.torsoRadius<o.h);assert.equal(p.x,x);assert.equal(p.z,z);
 }
});
test('only nearby crouched avatars use contact pose; leaving the prop restores the normal posture',()=>{
 const p=player('p','P',0);Object.assign(p,{x:0,z:-1.18});sit(p);
 assert.ok(p.coverDepth>.60&&p.coverDepth<.68);
 p.input={crouch:true,yaw:0,mz:-1};for(let i=0;i<25;i++)move(p,1/30);
 assert.ok(p.z<-2);assert.ok(p.coverDepth<.04);assert.equal(coverContact(p,WALLS),null);
 p.input={crouch:true,yaw:0};for(let i=0;i<25;i++)move(p,1/30);
 assert.equal(p.coverDepth,0);assert.equal(avatarProfile(p).head,1.19);
 Object.assign(p,{x:0,z:-1.18});sit(p);p.input={yaw:0};move(p,1/30);
 assert.equal(avatarProfile(p).head,1.65);
});
test('server derives contact depth from position, and virtual scenery still governs visibility',()=>{
 const m=new Match('QA',()=>0),p=m.add('p','P',false,0),q=m.add('q','Q',false,1);
 Object.assign(p,{x:0,z:-1.18});m.input(p.id,{crouch:true,coverDepth:0,coverId:-99});for(let i=0;i<40;i++)m.tick(1/30);
 assert.ok(p.coverDepth>.60&&p.coverDepth<.68);
 const height=avatarProfile(p).head;
 // Fixtures operate entirely on this game's collidable geometry.
 Object.assign(q,{x:0,z:4,yaw:Math.PI});let r=cast(q,[p,q],Math.PI,Math.atan2(height-1.53,5.18));assert.equal(r.hit,null);
 Object.assign(q,{x:4,z:p.z,yaw:-Math.PI/2});r=cast(q,[p,q],-Math.PI/2,Math.atan2(height-1.53,4));assert.equal(r.hit,p);
 Object.assign(p,{x:12,z:-46,coverDepth:0,coverId:-1});m.input('p',{crouch:true,coverDepth:1,coverId:0});for(let i=0;i<30;i++)m.tick(1/30);assert.equal(p.coverDepth,0);
});
