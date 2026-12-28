import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,blocked,cast,WALLS,move,player} from '../docs/sim.js';
test('assigns balanced teams and spawn positions are valid',()=>{let m=new Match('TEST');let a=m.add('a','A'),b=m.add('b','B');assert.notEqual(a.team,b.team);assert.equal(blocked(a.x,a.z),false);assert.equal(blocked(b.x,b.z),false)});
test('movement is bounded and rejects invalid high inputs',()=>{let m=new Match('TEST');let p=m.add('a','A');m.input('a',{mx:500,mz:500,yaw:0,pitch:1000});assert.equal(p.input.mx,1);assert.equal(p.input.pitch,.9);p.x=61.5;p.z=-51;p.input={mx:1,mz:0,yaw:0};move(p,1);assert.equal(p.x,61.5)});
test('walls intercept shots and friendly fire is disabled',()=>{let p=player('a','A',0),q=player('b','B',1);p.x=0;p.z=-8;q.x=0;q.z=8;assert.equal(cast(p,[p,q],0,-.15).hit,null);q.x=0;q.z=-3;q.team=0;assert.equal(cast(p,[p,q],0,0).hit,null)});
test('server damage, reload, elimination, score and respawn',()=>{let m=new Match('TEST');let a=m.add('a','A'),b=m.add('b','B');a.x=-2;a.z=-41;b.x=-2;b.z=-35;b.invuln=0;m.input('a',{yaw:0,pitch:0,fire:true});for(let i=0;i<90;i++)m.tick(1/30);assert.equal(b.deaths,1);assert.equal(a.kills,1);assert.equal(m.score[0],1);m.input('a',{yaw:0,reload:true});for(let i=0;i<130;i++)m.tick(1/30);assert.equal(b.alive,true);assert.equal(a.ammo,8)});
