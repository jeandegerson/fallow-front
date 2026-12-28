import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../docs/sim.js';
test('practice match mixes peeks, mobile fire, jumps and throws',()=>{
 let seed=42;
 const m=new Match('bots',()=>((seed=seed*16807%2147483647)/2147483647));
 for(let i=0;i<8;i++)m.add('bot'+i,'bot',true,i%2);
 let peek=0,mobile=0,jump=0,toss=0,lean=0;
 for(let i=0;i<5400;i++){
  m.tick(1/30);
  for(const p of m.players.values()){
   if(p.input.jump&&p.vy>0)jump++;
   assert.ok(Number.isFinite(p.x+p.z+p.yaw+p.pitch));
  }
  for(const e of m.events.splice(0)){
   if(e.type==='throw')toss++;
   if(e.type==='shot'){
    const p=m.players.get(e.id);
    if(Math.hypot(p.vx,p.vz)>2)mobile++;
    if(m.brains.states.get(p.id)?.cover?.phase==='peek')peek++;
    if(Math.abs(p.coverLean)>.4)lean++;
   }
  }
 }
 console.log({peek,mobile,jump,toss,lean});
 assert.ok(peek&&mobile&&jump&&toss)
});
test('arena keeps its score and respawns past both former limits',()=>{
 const m=new Match('arena'),p=m.add('user','Player');
 m.score=[27,26];p.alive=false;p.respawnAt=485;
 for(let i=0;i<15000;i++)m.tick(1/30);
 assert.equal(p.alive,true);
 assert.deepEqual(m.score,[27,26]);
 assert.ok(!m.events.some(e=>['end','reset'].includes(e.type)));
 assert.ok(!('round' in m.snapshot()));
});
test('nearby bots share a last sighting without relaying it or firing blindly',()=>{
 const m=new Match('pairs'),a=m.add('a','A',true,0),b=m.add('b','B',true,0),c=m.add('c','C',true,0);
 const ai=m.brains,sa=ai.state(a,0),sb=ai.state(b,0),sc=ai.state(c,0);
 sa.memory={at:2,x:10,z:12,id:'opponent'};
 ai.coordinate(b,sb,[a,b,c],[a],2.1);
 assert.equal(sb.memory.shared,true);assert.equal(sb.target,null);
 sa.memory.x=5;assert.equal(sb.memory.x,10);
 ai.coordinate(c,sc,[a,b,c],[b],2.2);assert.equal(sc.memory,null);
 ai.coordinate(c,sc,[a,b,c],[a],4);assert.equal(sc.memory,null);
 Object.assign(a,{x:0,z:0});Object.assign(b,{x:0,z:4});
 assert.equal(ai.laneClear(a,{x:0,z:10},[a,b]),false);
 b.x=2;assert.equal(ai.laneClear(a,{x:0,z:10},[a,b]),true);
});
