import {test} from 'node:test';
import assert from 'node:assert/strict';
import {opponentInView,blendPose} from '../docs/presentation.js';
const me={id:'me',team:0},eye={x:0,y:1.5,z:0},other={id:'other',team:1,alive:true,x:0,z:10};
test('visual readiness respects central view, friendly figures, dead figures and occlusion',()=>{
 const ready=(q,walls=[],wasReady=false)=>opponentInView(me,eye,0,0,[q],walls,wasReady);
 assert.equal(ready(other),true);
 assert.equal(ready({...other,team:0}),false);
 assert.equal(ready({...other,alive:false}),false);
 assert.equal(ready({...other,x:8}),false);
 assert.equal(ready({...other,z:-8}),false);
 assert.equal(ready(other,[{x:0,z:5,w:5,d:1,h:3}]),false);
 assert.equal(ready({...other,x:2},[],true),true);
 assert.equal(ready({...other,x:2}),false);
});
test('pose transitions remain smooth and independent of render rate',()=>{
 const run=(hz,value,target)=>{for(let i=0;i<hz/2;i++)value=blendPose(value,target,1/hz);return value};
 assert.ok(Math.abs(run(30,0,1)-run(60,0,1))<1e-12);
 assert.ok(Math.abs(run(30,1,0)-run(60,1,0))<1e-12);
 assert.ok(blendPose(0,1,1/30)>0&&blendPose(0,1,1/30)<.5);
 assert.ok(run(30,1,0)<.04);
});
