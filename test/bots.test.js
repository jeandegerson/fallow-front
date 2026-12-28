import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NavGrid} from '../docs/nav.js';
import {BotBrains} from '../docs/bot.js';
import {WORLD,WALLS,Match,player,blocked,rayBox} from '../docs/sim.js';
let nav;
const grid=()=>nav??=new NavGrid(WORLD,WALLS);
test('game-map paths detour around solid obstacles and reach building entrances',()=>{
 const n=grid(),fixtures=[
  [{x:0,z:-8},{x:0,z:8}],
  [{x:-13,z:-9},{x:-13,z:-21}],
  [{x:-13,z:-15},{x:-13,z:-23}],
  [{x:-50,z:-45},{x:50,z:45}]
 ];
 assert.equal(n.clear(...fixtures[0]),false);
 for(const [a,b] of fixtures){const route=n.route(a,b);assert.ok(route.length);let from=a;
  for(const q of route){assert.ok(n.clear(from,q,.36));assert.ok(!blocked(q.x,q.z));from=q}
  assert.ok(Math.hypot(from.x-b.x,from.z-b.z)<.1)
 }
});
test('CPU terrain perception does not see through game structures or track hidden avatars',()=>{
 const brains=new BotBrains(WORLD,WALLS,rayBox,()=>.5);
 const p=player('p','P',0),q=player('q','Q',1);
 Object.assign(p,{x:12,z:-47,yaw:0});Object.assign(q,{x:12,z:-40});
 assert.ok(brains.sense(p,q));const s=brains.state(p,0);brains.decide(p,s,[p,q],1);
 assert.equal(s.memory.id,q.id);assert.equal(s.memory.z,-40);assert.equal(s.mode,'engage');
 Object.assign(p,{x:0,z:-8,yaw:0});Object.assign(q,{x:0,z:8});
 // Central low obstacle is not tall enough; use a solid house wall as a known occluder.
 Object.assign(p,{x:-13,z:-9,yaw:Math.PI});Object.assign(q,{x:-13,z:-15});
 assert.equal(brains.sense(p,q),false);
 brains.decide(p,s,[p,q],2);assert.equal(s.memory.z,-40);assert.equal(s.mode,'investigate');
 brains.decide(p,s,[p,q],8);assert.equal(s.memory,null);assert.equal(s.mode,'explore');
});
test('seeded practice game uses all movement modes, avoids blocked cells and has non-perfect CPU outcomes',()=>{
 let seed=1,rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const m=new Match('BOT_TEST',rng);for(let i=0;i<8;i++)m.add('p'+i,'P'+i,true,i%2);
 let shots=0,hits=0,modes=new Set(),travel=new Map(),last=new Map();
 for(let i=0;i<3600;i++){m.tick(1/30);for(const e of m.events){shots+=+(e.type==='shot');hits+=+(e.type==='hit')}m.events.length=0;
  for(const p of m.players.values()){assert.ok(!blocked(p.x,p.z));const s=m.brains.states.get(p.id);if(s)modes.add(s.mode);
   const prev=last.get(p.id);if(prev&&p.alive)travel.set(p.id,(travel.get(p.id)||0)+Math.min(1,Math.hypot(p.x-prev.x,p.z-prev.z)));
   last.set(p.id,{x:p.x,z:p.z})
  }
 }
 for(const mode of ['explore','approach','engage','regroup','investigate'])assert.ok(modes.has(mode),mode);
 assert.ok(shots>25&&hits>0&&hits<shots);assert.ok([...travel.values()].every(t=>t>90));
 assert.ok(m.snapshot().players.every(p=>!('memory' in p)&&!('route' in p)));
});
