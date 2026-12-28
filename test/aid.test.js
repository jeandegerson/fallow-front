import {Match} from '../docs/sim.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
function setup(){
 const m=new Match('aid',()=>0),p=m.add('p','P',false,0),q=m.add('q','Q',false,1);
 Object.assign(p,{x:0,z:-46,invuln:0});
 Object.assign(q,{x:0,z:-40,invuln:0,hp:20});
 function shot(y){p.nextFire=0;m.input('p',{yaw:0,pitch:Math.atan2(y-1.53,6),fire:true});m.tick(1/30);m.input('p',{})}
 return {m,p,q,shot,run:n=>{for(let i=0;i<n;i++)m.tick(1/30)}}
}
test('wounds allow crawling only, follow-up hits score once, respawn restores kit',()=>{
 const {m,p,q,shot,run}=setup();shot(.35);
 assert.ok(q.wounded&&q.alive);assert.equal(p.kills,0);
 m.input('q',{fire:true,mx:1,jump:1,sprint:true,aim:true,slot:'grenade',throwToken:1});
 run(15);assert.ok(q.x>0&&q.x<.5&&!q.aim&&!q.sprint&&!q.y);assert.equal(q.grenadeCount,2);
 q.x=q.vx=0;m.input('q',{});shot(.16);assert.ok(q.alive);shot(.16);assert.ok(!q.alive);assert.equal(p.kills,1);
 run(125);assert.ok(q.alive&&!q.wounded&&q.kits===1)
});
test('fatal regions skip wounding',()=>{
 for(const y of [1.21,1.6]){const {q,shot}=setup();shot(y);assert.ok(!q.alive&&!q.wounded)}
});
test('one kit, interrupt and restart, ally only',()=>{
 const {m,p,q,shot,run}=setup();shot(.35);
 const a=m.add('a','A',false,1);Object.assign(a,{x:1,z:-40});
 const heal={slot:'kit',heal:true};
 m.input('a',heal);run(45);assert.ok(a.progress>1);m.input('a',{});run(1);assert.equal(a.progress,0);assert.equal(a.kits,1);
 m.input('a',heal);run(89);assert.ok(q.wounded);run(1);assert.ok(!q.wounded&&q.hp===65&&a.kits===0);
 q.wounded=true;Object.assign(p,{x:-1,z:-40});m.input('p',heal);run(100);assert.ok(q.wounded&&p.kits===1);
});
test('CPU teammate rescues a wounded player',()=>{
 const {m,q,shot,run}=setup();shot(.35);
 const a=m.add('a','A',true,1);Object.assign(a,{x:4,z:-40});
 run(200);assert.ok(!q.wounded&&a.kits===0)
});
test('treatment cannot pass through a stone wall',()=>{
 const {m,p,run}=setup();
 const a=m.add('a','A',false,0);
 Object.assign(a,{x:-5,z:-29.25,wounded:true,hp:40});
 Object.assign(p,{x:-5,z:-30.75});
 m.input('p',{slot:'kit',heal:true});run(105);
 assert.ok(a.wounded&&p.kits===1&&!p.progress)
});
test('injured CPU crawls to shelter and waits',()=>{
 const {m,p,q,run}=setup();
 Object.assign(q,{x:0,z:-44,wounded:true,hp:40,bot:true,yaw:0});
 Object.assign(p,{x:0,z:-32});
 run(400);
 assert.ok(q.wounded&&!q.moving&&q.z>-43&&q.z<-41);
 assert.equal(q.slot,'wounded')
});
