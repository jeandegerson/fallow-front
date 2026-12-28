import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../docs/sim.js';
import {depots} from '../docs/supply.js';
import {equipment} from '../docs/classes.js';
for(const team of [0,1])for(const role of ['rifleman','assault','sniper']){
 test('base replenishes '+team+' '+role,()=>{
 const m=new Match('support'),p=m.add('a','A',false,team,role);
 const place=i=>Object.assign(p,depots[i],{x:depots[i].x+1.6});
 p.ammo=p.reserve=p.kits=p.grenadeCount=0;
 place(1-team);m.tick(1/30);assert.equal(p.reserve,0);
 place(team);p.wounded=true;m.tick(1/30);assert.equal(p.reserve,0);
 p.wounded=false;m.tick(1/30);assert.ok(p.reloadUntil);assert.equal(p.ammo,0);
 for(let i=0;i<120;i++)m.tick(1/30);
 assert.equal(p.ammo,equipment(p).capacity);assert.equal(p.reserve,equipment(p).reserve);assert.equal(p.kits+p.grenadeCount,0)
 })
}
test('medic stops an exposed rescue and remembers the danger',()=>{
 const m=new Match('medic'),a=m.add('a','A',true,0),b=m.add('b','B',false,0);
 Object.assign(a,{x:0,z:-38,yaw:0});Object.assign(b,{x:0,z:-37,wounded:true});
 for(let i=0;i<20;i++)m.tick(1/30);
 assert.equal(a.healing,b.id);
 const e=m.add('e','E',false,1);Object.assign(e,{x:0,z:-32});
 for(let i=0;i<9;i++)m.tick(1/30);
 assert.equal(a.healing,null);assert.equal(a.kits,1);assert.ok(b.wounded);
 assert.ok(m.brains.states.get(a.id).threats.has(e.id));
});
test('CPU returns for ammunition',()=>{
 const m=new Match('supply'),p=m.add('b','B',true,0);
 Object.assign(p,{ammo:0,reserve:0,x:-6,z:-36});
 for(let i=0;i<300;i++)m.tick(1/30);
 assert.ok(p.ammo&&p.reserve)
});
test('remembered threat permits aid behind solid cover',()=>{
 const m=new Match('safe'),a=m.add('a','A',true,0),b=m.add('b','B',false,0),e=m.add('e','E',false,1);
 Object.assign(a,{x:-5,z:-31,yaw:0});Object.assign(b,{x:-4,z:-31,wounded:true});
 Object.assign(e,{x:-5,z:-25});
 const state=m.brains.state(a,0);
 state.threats=new Map([[e.id,{x:e.x,z:e.z,h:1.55,until:5}]]);
 for(let i=0;i<95;i++)m.tick(1/30);
 assert.ok(!b.wounded&&a.kits===0)
});
