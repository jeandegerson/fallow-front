import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CLASSES,equipment} from '../docs/classes.js';
import {Match,player,move,WALLS,gameSpread} from '../docs/sim.js';
import {avatarProfile} from '../docs/cover-pose.js';
test('all six fictional loadouts start and respawn with their own ammunition and equal HP',()=>{
 for(let team=0;team<2;team++)for(const c of CLASSES){
  const m=new Match('test',()=>.5),p=m.add('p','P',false,team,c.id),w=equipment(p);
  assert.equal(p.hp,100);assert.equal(p.ammo,w.capacity);assert.equal(p.reserve,w.reserve);
  p.alive=false;p.respawnAt=.01;m.tick(.02);assert.equal(p.classId,c.id);assert.equal(p.ammo,w.capacity);
  m.restart();assert.equal(p.classId,c.id);assert.equal(p.ammo,w.capacity);assert.equal(p.hp,100);
 }
});
test('class specific timing, reload, and snapshot data remain authoritative',()=>{
 for(let team=0;team<2;team++)for(const c of CLASSES){
  const m=new Match('test',()=>.5),p=m.add('p','P',false,team,c.id),w=equipment(p);
  m.input('p',{fire:true,classId:'assault',ammo:999,reserve:999});m.tick(.01);
  assert.equal(p.ammo,w.capacity-1);assert.equal(p.classId,c.id);
  assert.equal(m.snapshot().events[0].weapon,w.id);
  m.tick(w.interval*.5);assert.equal(p.ammo,w.capacity-1);
  m.input('p',{reload:true});for(let i=0;i<160;i++)m.tick(1/30);
  assert.equal(p.ammo,w.capacity);assert.equal(p.reserve,w.reserve-1);
 }
});
test('balanced practice squads include all classes and unknown class defaults safely',()=>{
 const m=new Match('QA',()=>.3);m.add('x','X',false,0,'made-up');
 assert.equal(m.players.get('x').classId,'rifleman');
 for(let i=0;i<7;i++)m.add('b'+i,'Bot',true,i<3?0:1);
 for(let team=0;team<2;team++)assert.equal(new Set([...m.players.values()].filter(p=>p.team===team).map(p=>p.classId)).size,3);
});
test('aiming increases the on-screen crouch profile above low scenery and releasing restores it',()=>{
 for(const o of WALLS.filter(w=>w.type==='sandbag'||w.type==='crate')){
  const p=player('p','P',0);Object.assign(p,{x:o.x,z:o.z-o.d/2-.39});p.input={crouch:true};
  for(let i=0;i<45;i++)move(p,1/30);
  const height=avatarProfile(p).actionHeight;
  p.input={crouch:true,aim:true};for(let i=0;i<45;i++)move(p,1/30);
  assert.ok(avatarProfile(p).actionHeight>o.h+.03,JSON.stringify(o));
  assert.ok(avatarProfile(p).actionHeight>height);assert.equal(p.x,o.x);
  p.input={crouch:true};for(let i=0;i<45;i++)move(p,1/30);
  assert.ok(Math.abs(avatarProfile(p).actionHeight-height)<.002);
 }
});
test('movement and spread vary by equipment but vulnerability stays common',()=>{
 const r=player('r','R',0,0,false,'rifleman'),a=player('a','A',0,0,false,'assault'),s=player('s','S',0,0,false,'sniper');
 for(const p of [r,a,s]){p.input={mz:1};for(let i=0;i<30;i++)move(p,1/30)}
 assert.ok(a.vz>r.vz);assert.ok(s.vz<r.vz);assert.ok(gameSpread(a,true)>gameSpread(r,true));assert.ok(gameSpread(s,true)<gameSpread(r,true));
 assert.deepEqual(avatarProfile(r),avatarProfile(a));assert.deepEqual(avatarProfile(r),avatarProfile(s));
});
test('explicit trigger presses are single actions for rifle and sniper, held action for assault',()=>{
 for(const c of CLASSES){
  const m=new Match('t',()=>.5),p=m.add('p','P',false,0,c.id),w=equipment(p);
  m.input('p',{fire:true,fireToken:1});m.tick(.01);
  for(let i=0;i<45;i++)m.tick(1/30);
  if(c.id==='assault')assert.ok(p.ammo<w.capacity-1);else assert.equal(p.ammo,w.capacity-1);
  if(c.id!=='assault'){m.input('p',{fire:true,fireToken:2});m.tick(.01);assert.equal(p.ammo,w.capacity-2)}
 }
});
