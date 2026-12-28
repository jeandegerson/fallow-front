import test from 'node:test';
import assert from 'node:assert/strict';
import {move,player,cast,blocked} from '../docs/sim.js';
for(const crouch of [false,true])for(const side of [-1,1])for(const house of [true,false]){
 test('peek '+[crouch,side,house],()=>{
  const x=house?-13+side*4.8:-8,z=house?-19.72:1.55;
  assert.ok(!blocked(x,z));
  const p=Object.assign(player('a','A',0),{x,z,yaw:0,input:{yaw:0,aim:true,crouch,mx:side}});
  for(let i=0;i<25;i++)move(p,1/30);
  assert.equal(p.x,x);assert.ok(p.coverLean*side>.9);
  assert.ok(cast(p,[]).z>z+4);
  p.input.mx=0;
  for(let i=0;i<20;i++)move(p,1/30);
  assert.equal(p.coverLean,0);
  if(house)assert.ok(cast(p,[]).z<z+1);
  p.input.aim=false;p.input.mx=side;
  for(let i=0;i<8;i++)move(p,1/30);
  assert.ok((p.x-x)*side>0);
 });
}
test('standing aim keeps normal strafing on a broad facade and in open space',()=>{
 for(const [x,z] of [[-13,-10.25],[0,-47]]){
  const p=Object.assign(player('a','A',0),{x,z,yaw:Math.PI,input:{yaw:Math.PI,aim:true,mx:1}});
  move(p,1/30);
  assert.equal(p.coverLeanActive,false);
  assert.ok(p.x<x);
 }
});
