import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,WALLS,move,player} from '../docs/sim.js';
import {THROWABLE_COUNT,virtualBlastHP} from '../docs/throwable-game.js';
const step=(m,n)=>{for(let i=0;i<n;i++)m.tick(1/30)};
function setup(){const m=new Match('QA',()=>.5),p=m.add('p','P',false,0);Object.assign(p,{x:12,z:-50,yaw:0,invuln:0});return {m,p}}
test('virtual grenade slot charges only on held input, throws once per release and preserves rifle ammo',()=>{
 const {m,p}=setup(),ammo=p.ammo;m.input('p',{slot:'grenade',throwing:true,yaw:0,fire:true});step(m,30);
 assert.ok(p.throwCharge>.7);assert.equal(p.grenadeCount,THROWABLE_COUNT);assert.equal(p.ammo,ammo);
 m.input('p',{slot:'grenade',throwToken:1,yaw:0});step(m,1);assert.equal(p.grenadeCount,THROWABLE_COUNT-1);assert.equal(m.grenades.length,1);assert.equal(p.throwCharge,0);
 step(m,10);assert.equal(p.grenadeCount,THROWABLE_COUNT-1);
 m.input('p',{slot:'rifle',throwToken:2,yaw:0});step(m,1);assert.equal(p.grenadeCount,THROWABLE_COUNT-1);
});
test('simulated long hold moves the fictional item farther than a tap; no client-defined range or ammo',()=>{
 const short=setup(),long=setup();
 for(const [s,n] of [[short,1],[long,40]]){s.m.input('p',{slot:'grenade',throwing:true,yaw:0,grenadeCount:1000,charge:99});step(s.m,n);s.m.input('p',{slot:'grenade',throwToken:1,yaw:0});step(s.m,21);}
 assert.ok(long.m.grenades[0].z-short.m.grenades[0].z>5);
 assert.equal(long.p.grenadeCount,1);assert.equal(short.p.grenadeCount,1);
});
test('virtual blast affects nearby opposing avatars, emits one visual event, and resets per round',()=>{
 const {m,p}=setup(),q=m.add('q','Q',false,1),friend=m.add('f','F',false,0);
 m.input('p',{slot:'grenade',throwToken:1,yaw:0});step(m,23);
 const g=m.grenades[0];assert.ok(g.settled);
 Object.assign(q,{x:g.x,z:g.z,invuln:0});Object.assign(friend,{x:g.x+.15,z:g.z+.15,invuln:0});
 step(m,40);assert.equal(q.alive,false);assert.equal(friend.hp,100);assert.equal(m.events.filter(e=>e.type==='blast').length,1);assert.equal(m.events.filter(e=>e.type==='down'&&e.blast).length,1);assert.equal(m.grenades.length,0);
 m.restart();assert.equal(p.grenadeCount,2);assert.equal(m.grenades.length,0);assert.equal(p.slot,'rifle');assert.equal(p.throwConsumed,1);
 assert.equal(virtualBlastHP(0),100);assert.equal(virtualBlastHP(5),0);
});
test('cover cue appears before Aim at a forgiving distance and intentional back movement still releases the pose',()=>{
 const p=player('a','A',0),o=WALLS.find(w=>w.type==='sandbag');Object.assign(p,{x:o.x,z:o.z-o.d/2-.78});
 p.input={crouch:true,aim:false,yaw:0};for(let i=0;i<30;i++)move(p,1/30);
 assert.ok(p.coverNearby&&p.coverDepth>.55);
 p.input={crouch:true,aim:true,mx:-.9,mz:.29,yaw:0};for(let i=0;i<30;i++)move(p,1/30);assert.ok(p.coverLean<-.8);assert.equal(p.x,o.x);
 p.input={crouch:true,aim:true,mz:-1,yaw:0};for(let i=0;i<40;i++)move(p,1/30);assert.equal(p.coverLean,0);assert.equal(p.coverNearby,false);
});
