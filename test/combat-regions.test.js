import {test} from 'node:test';
import assert from 'node:assert/strict';
import {player,cast,gameSpread,virtualShot,HIT_DAMAGE,Match} from '../docs/sim.js';
test('virtual avatar collision distinguishes cap, face, torso and limbs',()=>{
 const p=player('p','P',0),q=player('q','Q',1);
 Object.assign(p,{x:12,z:-47,yaw:0});Object.assign(q,{x:12,z:-40,yaw:Math.PI});
 const region=(x,y)=>cast(p,[p,q],Math.atan2(x,7),Math.atan2(y-1.53,7)).region;
 assert.equal(region(0,1.79),'helmet');assert.equal(region(0,1.62),'head');
 assert.equal(region(0,1.1),'chest');assert.equal(region(0,.45),'limb');assert.equal(region(.42,1.13),'limb');
 q.helmet=false;assert.equal(region(0,1.79),'head');
 assert.ok(HIT_DAMAGE.head>HIT_DAMAGE.helmet&&HIT_DAMAGE.helmet>HIT_DAMAGE.chest&&HIT_DAMAGE.chest>HIT_DAMAGE.limb);
});
test('fictional precision changes for aiming, movement and jumping with no client damage override',()=>{
 const p=player('p','P',0),normal=gameSpread(p);
 p.aim=true;const aimed=gameSpread(p);assert.ok(aimed<normal);
 p.vz=2.8;const movingAim=gameSpread(p);assert.ok(movingAim>aimed);
 p.aim=false;assert.ok(gameSpread(p)>normal&&gameSpread(p)>movingAim);const moving=gameSpread(p);
 p.y=.5;assert.ok(gameSpread(p)>moving);
 p.vz=0;p.y=0;p.aim=true;const a=virtualShot(p,[],()=>0);
 assert.deepEqual(a,cast(p,[],p.yaw,p.pitch));
 const m=new Match('TEST',()=>0),q=m.add('p','P');m.input('p',{helmet:false,damage:1000,aim:true});
 assert.equal(q.helmet,true);assert.equal(q.input.damage,undefined);
});
test('game server emits authoritative region and HP changes',()=>{
 const m=new Match('TEST',()=>0),p=m.add('p','P',false,0),q=m.add('q','Q',false,1);
 Object.assign(p,{x:12,z:-47,yaw:0});Object.assign(q,{x:12,z:-40,yaw:Math.PI,invuln:0});
 m.input('p',{yaw:0,pitch:Math.atan2(1.79-1.53,7),aim:true,fire:true});m.tick(1/30);
 const event=m.events.find(e=>e.type==='hit');assert.equal(event.region,'helmet');assert.equal(event.damage,HIT_DAMAGE.helmet);assert.equal(q.hp,100-HIT_DAMAGE.helmet);
});
