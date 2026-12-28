import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ImpactParticles,floorContact,separate} from '../docs/impact-visual.js';
test('floor contact turns downward momentum into a bounded bounce with friction',()=>{
 const p={x:1,y:-.05,z:2},old={x:.8,y:.15,z:1.8};assert.ok(floorContact(p,old,.10,.15,.60));
 assert.ok(Math.abs(p.y-.10)<1e-9);
 assert.ok(p.y-old.y>0&&p.y-old.y<.04);
 assert.ok(Math.abs(p.x-old.x-.12)<1e-9);
 assert.equal(floorContact(p,old,.10),false);
});
test('nonadjacent body contact separates coincident and overlapping visual joints',()=>{
 const a={x:0,y:0,z:0},b={x:0,y:0,z:0};assert.ok(separate(a,b,.14));assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-.14)<1e-9);
 const x={x:0,y:.1,z:.1},y={x:.06,y:.1,z:.1};assert.ok(separate(x,y,.14));assert.ok(Math.abs(y.x-x.x-.14)<1e-9);
});
test('blood and dust are bounded cosmetic events that expire, including ground marks',()=>{
 const fx=new ImpactParticles(20);for(let i=0;i<8;i++)fx.burst('blood',{x:0,y:.12,z:0},1,0,7);
 assert.equal(fx.particles.length,20);
 for(let i=0;i<60;i++)fx.step(1/60);
 assert.ok(fx.particles.every(p=>p.kind==='spot'&&p.y>=.035));
 for(let i=0;i<6*30;i++)fx.step(1/30);assert.equal(fx.particles.length,0);
 fx.burst('dust',{x:1,y:.06,z:0},0,1,4);assert.equal(fx.particles.length,4);fx.clear();assert.equal(fx.particles.length,0);
});
