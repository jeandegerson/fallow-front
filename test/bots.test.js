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
