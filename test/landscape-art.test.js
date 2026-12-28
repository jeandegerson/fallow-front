import {test} from 'node:test';
import assert from 'node:assert/strict';
import {noise,surfacePixels,crownGeometry,woodlandStyle,groundTone,skyTint} from '../docs/landscape-art.js';
test('painted terrain and masonry are deterministic seamless opaque tiles',()=>{
 for(const kind of ['grass','stone','cobbles','bark','plank','roof','earth','plaster','leaf']){
  const s=64,a=surfacePixels(kind,'#9d9e8b',s),b=surfacePixels(kind,'#9d9e8b',s);
  assert.deepEqual(a,b);assert.equal(a.length,s*s*4);
  for(let y=0;y<s;y++)for(let k=0;k<4;k++)assert.equal(a[(y*s)*4+k],a[(y*s+s-1)*4+k]);
  for(let x=0;x<s;x++)for(let k=0;k<4;k++)assert.equal(a[x*4+k],a[((s-1)*s+x)*4+k]);
  assert.ok(a.some((v,i)=>i%4===0&&v<120));assert.ok(a.every((v,i)=>i%4!==3||v===255));
 }
});
test('woodland chooses naturally varied crown silhouettes with valid low-poly geometry',()=>{
 const kinds=new Set();for(let x=-76;x<=76;x+=8)for(let z=-72;z<=72;z+=8){
  const style=woodlandStyle(x,z);kinds.add(style.kind);assert.deepEqual(style,woodlandStyle(x,z));assert.ok(style.width>0&&style.height>0);
 }
 assert.ok(kinds.size>=5);
 for(const kind of kinds){const g=crownGeometry(kind);assert.ok(g.positions.length/3<80);assert.ok(g.positions.every(Number.isFinite));assert.ok(g.indices.every(i=>i>=0&&i<g.positions.length/3));assert.equal(g.uvs.length,g.positions.length/3*2)}
});
test('sky and macro terrain tones stay finite and bounded',()=>{
 for(let x=-30;x<30;x+=3)for(let z=-30;z<30;z+=3){
  assert.ok(noise(x,z)>=0&&noise(x,z)<=1);
  assert.ok(groundTone(x,z).every(v=>v>.55&&v<1.4));
  assert.ok(skyTint(x,8,z).every(v=>v>=0&&v<=1));
 }
});

test('painted lamp wash and cutout foliage textures are bounded and deterministic',async()=>{
 const {foliagePixels,glowPixels,roadTone}=await import('../docs/landscape-art.js');
 const f=foliagePixels(64),g=glowPixels(64);assert.deepEqual(f,foliagePixels(64));
 assert.ok(f.some((v,i)=>i%4===3&&v===0));assert.ok(f.some((v,i)=>i%4===3&&v===255));
 assert.equal(g[3],0);assert.ok(g[(32*64+32)*4+3]>90);
 for(let z=-50;z<50;z++)assert.ok(roadTone(2,z,9,true).every(v=>Number.isFinite(v)&&v>=0&&v<=1.5));
});
