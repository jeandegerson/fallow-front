import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,blocked} from '../docs/sim.js';
import {damage} from '../docs/jeep.js';
function setup(){
 const m=new Match('jeeps',Math.random,true),j=m.cars[0];
 const run=n=>{for(let k=0;k<n;k++)m.tick(1/30)};
 const p=m.add('driver','Driver',false,0);
 m.input(p.id,{ride:1});run(1);assert.equal(p.seat,0);
 return {m,j,run,p}
}
test('two cars, four seats, driver cannot fire, passenger can, no duplicate boarding',()=>{
 const {m,j,run,p}=setup();
 assert.equal(m.snapshot().cars.length,2);
 for(let i=1;i<=4;i++){
  const a=m.add('p'+i,'P',false,0);
  Object.assign(a,{x:4,z:-46});m.input(a.id,{ride:1});run(1);
  assert.equal(a.seat,i===4?undefined:i)
 }
 m.input('p1',{fire:true});m.input(p.id,{ride:1,mz:1,light:1,fire:true});run(12);
 assert.ok(j.lights&&j.z>-46&&p.ammo===8&&m.players.get('p1').ammo===7);
 m.input(p.id,{ride:2});run(1);assert.equal(p.car,0);
 run(35);m.input(p.id,{ride:3});run(1);assert.equal(p.car,null);
 m.remove('p1');assert.equal(j.seats[1],null);m.restart();assert.equal(m.cars.length,2);assert.ok(m.cars.every(c=>!c.seats.some(Boolean)))
});
test('steering, reverse, collision, damage and replacement',()=>{
 const {m,p,j,run}=setup();
 m.input(p.id,{mz:-1,mx:1});run(15);assert.ok(j.z<-46&&j.yaw<0);
 Object.assign(j,{x:-5,z:-33,yaw:0,v:11,turn:0});m.input(p.id,{mz:1});run(10);
 assert.ok(j.z<-32&&j.hp<100);
 damage(m,j,100,blocked);assert.equal(p.car,null);assert.equal(j.hp,0);
 m.clock+=91;run(1);assert.equal(j.hp,100);assert.equal(m.cars.length,2);
});
for(const speed of [4,7,12])test('impact at '+speed,()=>{
 const {m,j,run,p}=setup();
 const q=m.add('q','Other',false,1);Object.assign(q,{x:2,z:-43.9,invuln:0});j.v=speed;
 run(1);assert.ok(q.stunned>m.clock);
 assert.equal(q.wounded,speed===7);assert.equal(q.alive,speed<10);assert.equal(p.kills,speed>=10?1:0)
});
test('CPU passenger boards and exits',()=>{
 const {m,j,run,p}=setup();const b=m.add('bot','B',true,0);b.x=4;b.z=-46;run(2);assert.equal(b.seat,1);
 m.input(p.id,{ride:2});run(2);assert.equal(b.car,null)
})
import {contact,integrate} from '../docs/jeep.js';
test('angled scrape preserves travel along wall, direct impact rebounds',()=>{
 const wall={x:0,z:0,w:1,d:40};
 for(const angle of [.26,Math.PI/2]){
  const {m,j,p}=setup();
  Object.assign(j,{x:-2.6,z:0,yaw:angle,v:11});
  for(let n=0;n<14;n++){
   integrate(m,j,.033,{},p,blocked,[wall]);m.clock+=.033;
   assert.equal(contact(j,wall),null)
  }
  if(angle<1){assert.ok(j.z>3);assert.equal(j.hp,100)}
  else{assert.ok(j.hp<100);assert.ok(j.v<=0)}
 }
});
test('opposing jeeps do not pass through one another',()=>{
 const {m,j,run}=setup(),k=m.cars[1];
 Object.assign(j,{x:0,z:-36,v:12});Object.assign(k,{x:0,z:-31,v:12});
 run(6);assert.ok(j.z<k.z&&j.hp<100&&k.hp<100);assert.equal(contact(j,k),null)
});
test('fast impact breaches cover once, scoped to this room and round',()=>{
 const {m,j,p,run}=setup();
 Object.assign(j,{x:-5,z:-44,yaw:0,v:11});
 m.input(p.id,{mz:1});run(20);
 const s=m.snapshot();
 assert.equal(s.events.filter(e=>e.type==='breach').length,1);
 assert.equal(s.broken.length,1);
 assert.ok(j.z>-41 && j.v<11);
 assert.equal(m.block(-5,-41),false);
 assert.deepEqual(m.snapshot().broken,s.broken);
 assert.equal(new Match('other').block(-5,-41),true);
 m.restart();assert.equal(m.block(-5,-41),true);
});
test('slow contact rebounds without opening a gap',()=>{
 const {m,j,run}=setup();
 Object.assign(j,{x:-5,z:-44,yaw:0,v:3});
 run(20);assert.ok(j.z<-41);assert.deepEqual(m.broken,[]);
 assert.ok(m.events.some(e=>e.type==='crash'));
});
test('stone wall sends jeep backwards even under throttle',()=>{
 const {m,j,p,run}=setup();
 Object.assign(j,{x:-5,z:-33,yaw:0,v:11});
 m.input(p.id,{mz:1});run(6);assert.ok(j.v< -2);
 const z=j.z;run(4);assert.ok(j.z<z);
});
test('default matches stay infantry-only after restart',()=>{
 const m=new Match('infantry');
 assert.deepEqual(m.snapshot().cars,[]);
 m.restart();m.tick(1/30);
 assert.deepEqual(m.snapshot().cars,[]);
});
