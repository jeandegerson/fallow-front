import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,blocked,cast,WALLS,move,player} from '../docs/sim.js';
test('assigns balanced teams and spawn positions are valid',()=>{let m=new Match('TEST');let a=m.add('a','A'),b=m.add('b','B');assert.notEqual(a.team,b.team);assert.equal(blocked(a.x,a.z),false);assert.equal(blocked(b.x,b.z),false)});
test('movement is bounded and rejects invalid high inputs',()=>{let m=new Match('TEST');let p=m.add('a','A');m.input('a',{mx:500,mz:500,yaw:0,pitch:1000});assert.equal(p.input.mx,1);assert.equal(p.input.pitch,.9);p.x=61.5;p.z=-51;p.input={mx:1,mz:0,yaw:0};move(p,1);assert.ok(p.x<=61.64&&p.x>=61.5&&!blocked(p.x,p.z))});
test('walls intercept shots and friendly fire is disabled',()=>{let p=player('a','A',0),q=player('b','B',1);p.x=0;p.z=-8;q.x=0;q.z=8;assert.equal(cast(p,[p,q],0,-.15).hit,null);q.x=0;q.z=-3;q.team=0;assert.equal(cast(p,[p,q],0,0).hit,null)});
test('server damage, reload, elimination, score and respawn',()=>{let m=new Match('TEST');let a=m.add('a','A'),b=m.add('b','B');a.x=-2;a.z=-41;b.x=-2;b.z=-35;b.invuln=0;m.input('a',{yaw:0,pitch:0,fire:true});for(let i=0;i<90;i++)m.tick(1/30);assert.equal(b.deaths,1);assert.equal(a.kills,1);assert.equal(m.score[0],1);m.input('a',{yaw:0,reload:true});for(let i=0;i<130;i++)m.tick(1/30);assert.equal(b.alive,true);assert.equal(a.ammo,8)});
test('sprint release decelerates continuously, goes forward, and settles',()=>{
 let p=player('a','A',0);p.x=12;p.z=-50;p.input={mx:0,mz:1,yaw:0,sprint:true};
 for(let i=0;i<30;i++)move(p,1/30);
 assert.ok(Math.abs(p.vz-5.8)<1e-9);
 p.input={yaw:0};const z=p.z;let prior=p.vz;
 for(let i=0;i<18;i++){move(p,1/30);assert.ok(p.vz<=prior+1e-8&&p.vz>=-1e-8);prior=p.vz;if(i===0)assert.ok(p.vz>5&&p.z>z)}
 assert.equal(p.vz,0);assert.ok(p.z-z>.9&&p.z-z<1.4);const stopped=p.z;move(p,1/30);assert.equal(p.z,stopped);
});
test('movement re-engages promptly and collision cancels residual inertia',()=>{
 let p=player('a','A',0);p.x=12;p.z=-50;p.input={mx:0,mz:1,yaw:0,sprint:true};
 for(let i=0;i<10;i++)move(p,1/30);p.input={yaw:0};move(p,1/30);const speed=p.vz;
 p.input={mx:0,mz:1,yaw:0,sprint:true};move(p,1/30);assert.ok(p.vz>speed);
 p.x=61.5;p.z=-51;p.vx=6.9;p.vz=0;p.input={};move(p,1/30);assert.equal(p.x,61.5);assert.equal(p.vx,0);
});
test('jump has a single physical arc and a repeated token cannot jump again',()=>{
 let p=player('a','A',0);p.x=12;p.z=-50;p.input={jump:1,mz:1,yaw:0};let peak=0;
 for(let i=0;i<32;i++){move(p,1/30);peak=Math.max(peak,p.y)}
 assert.ok(peak>.85&&peak<.95);assert.equal(p.y,0);assert.equal(p.vy,0);assert.ok(p.z>-48);
 move(p,1/30);assert.equal(p.y,0);
 p.input={jump:2};move(p,1/30);assert.ok(p.y>0);
});
test('jump does not bypass existing walls or bounds, and a midair request cannot chain',()=>{
 const p=player('a','A',0);p.x=61.5;p.z=-51;p.input={jump:1,mx:1};move(p,1/30);
 p.input={jump:2,mx:1};for(let i=0;i<40;i++)move(p,1/30);
 assert.equal(p.y,0);assert.ok(p.x<=61.64&&!blocked(p.x,p.z));
 const m=new Match('TEST');m.add('a','A');m.input('a',{jump:-1});assert.equal(m.players.get('a').input.jump,0);
});
