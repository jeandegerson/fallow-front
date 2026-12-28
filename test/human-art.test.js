import {test} from 'node:test';
import assert from 'node:assert/strict';
import {faceGeometry,facePixels,shoulderSide} from '../docs/human-art.js';
test('viewpoint mirrors both extreme cover bends and blends smoothly back to regular shoulder view',()=>{
 const base=.49;assert.equal(shoulderSide(base,-1),-base);assert.equal(shoulderSide(base,1),base);assert.equal(shoulderSide(base,0),base);assert.equal(shoulderSide(base,-.5),0);
 for(let i=0;i<99;i++)assert.ok(Math.abs(shoulderSide(base,-i/100)-shoulderSide(base,-(i+1)/100))<.02);
});
test('original adult facial mesh has compact proportions, valid shared topology and painted variants',()=>{
 for(let i=0;i<3;i++){
  const f=faceGeometry(i),n=f.positions.length/3;assert.ok(n<400);assert.equal(f.uvs.length,n*2);assert.ok(f.positions.every(Number.isFinite));assert.ok(f.indices.every(x=>x>=0&&x<n));assert.equal(f.indices.length%3,0);
  let xs=f.positions.filter((_,j)=>j%3===0),ys=f.positions.filter((_,j)=>j%3===1);
  assert.ok(Math.max(...xs)-Math.min(...xs)<.20);assert.ok(Math.max(...ys)-Math.min(...ys)<.29);
  const p=facePixels(i);assert.equal(p.length,128*128*4);assert.deepEqual(p,facePixels(i));assert.ok(p.every((v,k)=>k%4!==3||v===255));
 }
 assert.notDeepEqual(facePixels(0),facePixels(1));
});
