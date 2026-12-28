import {WALLS,HOUSES,WORLD,clamp,rayBox} from './sim.js';
import {blendPose,spring,strideSample,twoBoneMid} from './presentation.js?v=4';
import {garmentDefinition,writeGarment} from './garments.js';
const B=globalThis.BABYLON;
const V=(x,y,z)=>new B.Vector3(x,y,z), C=h=>B.Color3.FromHexString(h);
let seed=213;function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const rand=(a,b)=>a+(b-a)*rng();
export class Field {
 constructor(canvas){
  if(!B)throw Error('Babylon.js did not load. Check your connection and refresh.');
  const mobile=navigator.maxTouchPoints>0;
  this.engine=new B.Engine(canvas,false,{preserveDrawingBuffer:false,stencil:false},false);
  this.engine.setHardwareScalingLevel(Math.max(1,Math.sqrt(innerWidth*innerHeight/(mobile?345000:1200000))));
    this.scene=new B.Scene(this.engine);this.scene.clearColor=new B.Color4(.61,.67,.66,1);this.scene.fogMode=B.Scene.FOGMODE_EXP2;this.scene.fogColor=C('#c3c7c9');this.scene.fogDensity=.025;
  this.scene.ambientColor=C('#555851');this.scene.skipPointerMovePicking=true;
  this.camera=new B.FreeCamera('camera',V(30,12,-42),this.scene);this.camera.minZ=.15;this.camera.maxZ=220;this.camera.fov=.83;this.camera.inputs.clear();this.camera.setTarget(V(0,1,0));
  let hemi=new B.HemisphericLight('cloud light',V(-.3,1,.1),this.scene);hemi.intensity=.82;hemi.diffuse=C('#d6d9d9');hemi.groundColor=C('#555752');
  let sun=new B.DirectionalLight('late autumn light',V(.5,-.9,.65),this.scene);sun.position=V(-35,65,-36);sun.intensity=.67;sun.diffuse=C('#c7cbd1');
  this.shadow=new B.ShadowGenerator(matchMedia('(pointer:coarse)').matches?512:1024,sun);this.shadow.useBlurExponentialShadowMap=!mobile;this.shadow.blurKernel=8;this.shadow.bias=.002;this.shadow.normalBias=.04;sun.shadowMinZ=1;sun.shadowMaxZ=150;sun.autoCalcShadowZBounds=false;
  this.m={};this.characters=new Map;this.ragdolls=[];this.effects=[];this.ready=false;this.makeMaterials();this.build();
  const sky=B.MeshBuilder.CreateSphere('sky',{diameter:330,segments:16,sideOrientation:B.Mesh.BACKSIDE},this.scene)
  sky.infiniteDistance=true;sky.applyFog=false;sky.isPickable=false
  const skyMat=new B.StandardMaterial('sky wash',this.scene),tex=new B.DynamicTexture('cloud bank',{width:512,height:256},this.scene,false,B.Texture.NEAREST_SAMPLINGMODE)
  const ctx=tex.getContext(),g=ctx.createLinearGradient(0,0,0,256)
  for(const [y,c] of [[0,'#3c4754'],[.39,'#929fac'],[.5,'#efede5'],[.61,'#929fac'],[1,'#3c4754']])g.addColorStop(y,c)
  ctx.fillStyle=g;ctx.fillRect(0,0,512,256)
  for(let i=0;i<70;i++){let x=rand(0,512),y=rand(88,123);for(let j=0;j<15;j++){ctx.fillStyle='rgba(245,231,206,.085)';ctx.fillRect(x+rand(-18,18),y+rand(-3,3),rand(5,27),rand(1,4))}}
  // Layer soft, uneven banks of cloud above the horizon.
  const pixels=ctx.getImageData(0,0,512,256),data=pixels.data
  for(const size of [64,32,16,8,4]){
   const n=512/size,noise=Array.from({length:n*(n+1)},()=>rng()-.5)
   for(let y=0;y<256;y++)for(let x=0;x<512;x++){
    const u=x/size,v=y*1.8/size,i=Math.floor(u),j=Math.floor(v)
    const f=t=>t*t*(3-2*t),a=f(u-i),b=f(v-j)
    const row=k=>noise[k*n+i]*(1-a)+noise[k*n+(i+1)%n]*a
    const val=(row(j)*(1-b)+row(j+1)*b)*Math.sqrt(size)*7*Math.min(1,Math.abs(y-128)/19)
    for(let k=0;k<3;k++)data[(y*512+x)*4+k]+=val
   }
  }
  ctx.putImageData(pixels,0,0)
  tex.update();skyMat.disableLighting=true;skyMat.emissiveTexture=tex;sky.material=skyMat;this.mobile=mobile
  if(mobile){this.shadow.getShadowMap().refreshRate=0;this.scene.skipPointerMovePicking=true}
  this.ready=true;window.addEventListener('resize',()=>this.engine.resize());}
 reduceCost(){
  const level=this.engine.getHardwareScalingLevel()
  const cap=Math.max(1.28,Math.sqrt(innerWidth*innerHeight/195000))
  if(level<cap)this.engine.setHardwareScalingLevel(Math.min(cap,level*1.12))
 }
 mat(name,color,tex=null){let m=new B.StandardMaterial(name,this.scene);m.diffuseColor=C(color);m.specularColor=C('#151910');m.ambientColor=C('#5b5e55');if(tex)m.diffuseTexture=tex;this.m[name]=m;return m}
 texture(name,base,kind){let t=new B.DynamicTexture(name,{width:128,height:128},this.scene,false,B.Texture.NEAREST_SAMPLINGMODE);let c=t.getContext();c.fillStyle=base;c.fillRect(0,0,128,128);
  for(let i=0;i<2400;i++){let dark=rng()<.54;c.fillStyle=dark?'rgba(19,23,13,'+rand(.04,.17)+')':'rgba(228,221,188,'+rand(.03,.16)+')';let s=rng()<.08?rand(3,9):rand(1,3);c.fillRect(rand(0,128),rand(0,128),s,s)}
  if(kind==='stone'){for(let y=0;y<128;y+=16){let offset=(y/16)%2?12:0;c.fillStyle='#3e423a66';c.fillRect(0,y,128,2);for(let x=-offset;x<128;x+=26){c.fillRect(x,y,2,16);c.fillStyle='#ccd0bd28';c.fillRect(x+2,y+2,22,1);c.fillStyle='#3e423a66'}}}
  if(kind==='plank'){for(let x=0;x<128;x+=16){c.fillStyle='#211b1455';c.fillRect(x,0,2,128);for(let i=0;i<12;i++)c.fillRect(x+rand(2,14),rand(0,128),1,rand(2,20));}}
  if(kind==='roof'){for(let y=0;y<128;y+=15){c.fillStyle='#20231f80';c.fillRect(0,y,128,3);for(let x=0;x<128;x+=22)c.fillRect(x+((y/15)%2?11:0),y,2,15)}}
  t.wrapU=t.wrapV=B.Texture.WRAP_ADDRESSMODE;t.update();return t}
 makeMaterials(){const m=(n,c,tex,kind)=>this.mat(n,c,tex?this.texture(n,tex,kind):null);m('grass','#999c90','#535852');m('earth','#aaa59a','#78766e');m('road','#aaaead','#777a79');m('stone','#b9b8a4','#827c72','stone');m('wall','#b7b49c','#827e6a','stone');m('roof','#77796e','#68675a','roof');m('wood','#a39073','#77705c','plank');m('darkwood','#535345','#534b3c','plank');m('crate','#c2b096','#8c7854','plank');m('sandbag','#a6a18a','#a09476');m('trunk','#655b43');m('leaf0','#424e36');m('leaf1','#596044');m('leaf2','#746d43');m('leaf3','#626a50');m('rubble','#888a7f');m('window','#20251e');m('metal','#414643');m('blue','#56594b');m('red','#4b5051');m('blueLeg','#505348');m('redLeg','#51514b');m('skin','#bb927d');m('helm0','#363c37');m('helm1','#3c4242');m('strap','#605a48');m('boot','#302d28');m('rifle','#4a3025');m('straw','#a49b62');m('cloud','#9caaa4');m('canvas','#66634f');m('flap','#706b55');
  // Original painted low-res textures, inspired by the reference's subdued olive
  // wool, faded webbing, canvas bundles and irregular folds. Shared by every rig.
  const previousScenerySeed=seed;
  for(const name of ['blue','red','blueLeg','redLeg','canvas','flap','helm0','helm1','strap','skin','boot']){
   const tex=new B.DynamicTexture(name+' painted',{width:128,height:128},this.scene,true,B.Texture.TRILINEAR_SAMPLINGMODE);
   const ctx=tex.getContext(),pixels=ctx.createImageData(128,128),data=pixels.data;
   const coat=['blue','red','blueLeg','redLeg'].includes(name),cloth=coat||['canvas','flap','strap'].includes(name);
   const noise=Array.from({length:81},()=>rng()-.5);
   for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const u=x/128,v=y/128,i=Math.floor(u*8),j=Math.floor(v*8),a=u*8-i,b=v*8-j;
    const n=(noise[j*9+i]*(1-a)+noise[j*9+i+1]*a)*(1-b)+(noise[(j+1)*9+i]*(1-a)+noise[(j+1)*9+i+1]*a)*b;
    const folds=coat?18*Math.sin(v*27+Math.sin(u*19)*.9)+10*Math.sin(v*47+u*18):cloth?9*Math.sin(v*20+u*8):3*Math.sin(u*17+v*12);
    const seam=cloth&&(x<2||x>125||Math.abs(x-64)<1)?-28:0;
    const grain=(rng()-.5)*(cloth?25:17);
    const shade=Math.max(100,Math.min(255,207+n*82+folds+seam+grain));
    let at=(y*128+x)*4;data[at]=shade;data[at+1]=shade;data[at+2]=Math.max(0,shade-(cloth?5:0));data[at+3]=255;
   }
   ctx.putImageData(pixels,0,0);
   if(cloth){
    // Irregular crease shadows and broken seam highlights baked into the atlas.
    for(let k=0;k<12;k++){
     const x=rand(4,115),y=rand(4,120),length=rand(6,32);
     ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+length*.55,y+rand(-4,6),x+length,y+rand(-6,5));
     ctx.strokeStyle='rgba(23,24,21,.13)';ctx.lineWidth=rand(1,3);ctx.stroke();
    }
    for(const edge of [2,63,125]){
     ctx.strokeStyle='rgba(236,227,196,.17)';ctx.lineWidth=.8;ctx.setLineDash([2,2]);ctx.beginPath();ctx.moveTo(edge,0);ctx.lineTo(edge,128);ctx.stroke();
    }
    ctx.setLineDash([]);
   }
   tex.update();this.m[name].diffuseTexture=tex;
  }
  // Keep the previous build's deterministic placement of trees, debris and scenery.
  seed=previousScenerySeed;for(let i=0;i<9*2400*6;i++)rng();
 }
 box(name,x,y,z,w,h,d,mat,shadow=true){let a=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},this.scene);a.position.set(x,y,z);a.material=this.m[mat];a.receiveShadows=true;a.isPickable=false;if(shadow)this.shadow.addShadowCaster(a);return a}
 ball(name,x,y,z,sx,sy,sz,mat,shadow=true){let a=B.MeshBuilder.CreateSphere(name,{segments:5,diameter:1},this.scene);a.convertToFlatShadedMesh();a.scaling.set(sx,sy,sz);a.position.set(x,y,z);a.material=this.m[mat];a.isPickable=false;a.receiveShadows=true;if(shadow)this.shadow.addShadowCaster(a);return a}
 ground(name,x,z,w,d,mat,y=.012){let a=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},this.scene);a.position.set(x,y,z);a.material=this.m[mat];a.isPickable=false;a.receiveShadows=true;return a}
 build(){
  this.m.grass.diffuseTexture.uScale=32;this.m.grass.diffuseTexture.vScale=32;this.m.earth.diffuseTexture.uScale=5;this.m.earth.diffuseTexture.vScale=5;const dirt=this.m.road.diffuseTexture,ctx=dirt.getContext()
  for(let i=0;i<3500;i++){
   const x=rand(0,128),y=rand(0,128)
   ctx.fillStyle=rng()<.52?'rgba(29,32,32,.24)':'rgba(208,211,207,.22)'
   ctx.fillRect(x,y,rand(.7,3.6),rand(.7,2.5))
  }
  dirt.update();dirt.updateSamplingMode(B.Texture.BILINEAR_SAMPLINGMODE);dirt.uScale=1;dirt.vScale=1;
  this.ground('fields',0,0,180,162,'grass',0);for(const [name,w,d,y] of [['main road',9,114,.018],['cross lane',105,6.7,.025]]){
   const lane=this.ground(name,0,0,w,d,'road',y),pos=lane.getVerticesData(B.VertexBuffer.PositionKind),uv=[]
   for(let i=0;i<pos.length;i+=3)uv.push(pos[i]/4,pos[i+2]/4)
   lane.setVerticesData(B.VertexBuffer.UVKind,uv)
  }
  this.ground('crossroads',0,0,15,15,'earth',.032);
  for(let [x,z,w,d] of HOUSES){this.ground('yard',x,z,w+4,d+4,'earth',.021)}
  for(let [i,o] of WALLS.entries()){
   if(o.type==='sandbag'){let along=o.w>o.d,n=Math.ceil(Math.max(o.w,o.d)/.74);for(let row=0;row<3;row++)for(let j=0;j<n;j++){let p=(j-(n-1)/2)*.72+(row%2?.13:0);let a=this.ball('sandbags',o.x+(along?p:0),.15+row*.25,o.z+(along?0:p),along?.85:.55,.35,along?.60:.85,'sandbag');a.rotation.y=rand(-.1,.1)}}else{
   let a=this.box('cover',o.x,o.h/2,o.z,o.w,o.h,o.d,o.type);if(o.type==='crate'){for(let s of [-1,1]){this.box('reinforcement',o.x+s*.46,.59,o.z,.12,1.17,o.d+.03,'darkwood');this.box('reinforcement',o.x,.59,o.z+s*.49,o.w+.03,1.17,.12,'darkwood')}}
   if(o.type==='stone'||o.type==='wall'){this.box('coping',o.x,o.h+.055,o.z,o.w+.08,.13,o.d+.08,'rubble',false);if(o.w>3&&o.h>3){for(let k=-1;k<=1;k+=2)this.box('dark window',o.x+k*o.w*.24,2.23,o.z-o.d*.5-.008,.66,.88,.025,'window',false)}}}
  }
  for(let [x,z,w,d,ruin] of HOUSES){if(!ruin){let a=this.roof(x,z,w+1,d+1,3.62,1.9);this.box('chimney',x+w*.31,4.85,z-d*.16,.72,2,.8,'stone');let trim=this.box('door lintel',x,2.43,z-d/2,w*.25,.22,.65,'darkwood');}
   else {for(let i=0;i<12;i++){let rx=x+rand(-w*.6,w*.6),rz=z+rand(-d*.7,d*.7);let a=this.box('fallen masonry',rx,rand(.08,.2),rz,rand(.25,.8),rand(.18,.42),rand(.25,.6),'rubble',false);a.rotation.set(rand(-.2,.2),rand(0,3),rand(-.25,.25));}}
  }
  // Distant ridgelines and sparse orchard silhouettes. Low-poly geometry, earth tones.
  for(let i=0;i<19;i++){let ang=i/19*Math.PI*2;let a=this.ball('far ridge',Math.sin(ang)*91,-1.7,Math.cos(ang)*87,rand(20,39),rand(10,23),rand(22,42),'leaf3',false);a.rotation.y=ang}
  for(let i=0;i<78;i++){let x=rand(-78,78),z=rand(-73,73);if(Math.abs(x)<8||Math.abs(z)<5||HOUSES.some(h=>Math.abs(x-h[0])<h[2]/2+3&&Math.abs(z-h[1])<h[3]/2+3)||WALLS.some(o=>Math.abs(x-o.x)<o.w/2+2&&Math.abs(z-o.z)<o.d/2+2))continue;this.tree(x,z,rand(.72,1.2));}
  // Field-edge posts, broken fences and stacked hay.
  for(let j=0;j<2;j++){let z=j?36:-36;for(let x=-56;x<-42;x+=3){this.box('stake',x,.63,z,.15,1.25,.15,'darkwood');this.box('rail',x+1.4,.75,z,2.8,.12,.13,'wood',false)}for(let x=42;x<56;x+=3){this.box('stake',x,.63,-z,.15,1.25,.15,'darkwood');this.box('rail',x+1.4,.75,-z,2.8,.12,.13,'wood',false)}}
  for(let i=0;i<120;i++){let x=rand(-55,55),z=rand(-49,49);if(Math.abs(x)<5||Math.abs(z)<4||WALLS.some(o=>Math.abs(x-o.x)<o.w/2+1&&Math.abs(z-o.z)<o.d/2+1))continue;let a=this.ball('field tuft',x,.10,z,rand(.2,.55),rand(.12,.36),rand(.17,.5),'leaf'+Math.floor(rand(0,4)),false);a.rotation.y=rand(0,6)}
  // Roadside telegraph poles (non-interactive scenery).
  let prev=null;for(let z=-42;z<=42;z+=21){let x=6.6;this.box('pole',x,2.35,z,.19,4.7,.19,'darkwood');this.box('crossarm',x,4.25,z,1.45,.15,.18,'wood');if(prev!==null){for(let off of [-.55,.55]){let l=B.MeshBuilder.CreateLines('wire',{points:[V(x+off,4.25,prev),V(x+off,3.85,(z+prev)/2),V(x+off,4.25,z)]},this.scene);l.color=C('#464b42');l.isPickable=false}}prev=z}
  for(let i=0;i<13;i++){let x=rand(-57,57),z=rand(-51,51);if(Math.abs(x)<6||Math.abs(z)<5||WALLS.some(o=>Math.abs(x-o.x)<o.w/2+3&&Math.abs(z-o.z)<o.d/2+3))continue;let a=this.ground('mud scarring',x,z,rand(1,4),rand(1,3),'earth',.014);a.rotation.y=rand(0,3)}
  // Weathered window recesses, wooden shutters and exposed beams.
  for(const [x,z,w,d,ruin] of HOUSES){
   for(const side of [-1,1]){
    const u=x+side*w*.31,v=z-d/2-.31
    if(!ruin||side>0){
     this.box('recess',u,1.65,v,1.06,1.37,.09,'window',false)
     for(const f of [-1,1])this.box('shutter',u+f*.79,1.65,v-.04,.46,1.38,.11,'darkwood',false)
     this.box('mullion',u,1.65,v-.07,.07,1.37,.06,'wood',false)
     this.box('sill',u,.92,v-.07,1.26,.13,.28,'wall',false)
     this.box('crosspiece',u,1.83,v-.07,1.1,.08,.06,'wood',false)
    }
    if(ruin){const beam=this.box('broken beam',x+side*w*.38,2.13,z+d*.44,.18,.22,3.2,'darkwood');beam.rotation.x=side*.43}
   }
  }
  // Broken road edges and loose stone.
  for(let i=0;i<340;i++){
    let z=rand(-52,52),x=(rng()>.5?1:-1)*rand(3.52,4.96)
    if(Math.abs(z)<3.5)continue
    const stone=this.box('gravel',x,.029,z,rand(.04,.26),rand(.02,.083),rand(.06,.25),rng()<.4?'rubble':'trunk',false)
    stone.rotation.y=rand(0,3)
  }
  // Coarse grass blades with irregular shoulders along both lanes.
  for(let i=0;i<550;i++){
   let x=rand(4.7,8.5)*(rng()<.5?-1:1),z=rand(-53,53)
   if(Math.abs(z)<4)continue
   const tuft=this.box('dry grass',x,.08,z,rand(.035,.1),rand(.12,.37),.04,rng()<.6?'leaf2':'straw',false)
   tuft.rotation.z=rand(-.6,.6)
  }
  // Rusted obstacles beyond the playable lanes.
  for(const end of [-1,1])for(let i=-4;i<=4;i++){
   const x=i*4.6+rand(-.9,.9),z=end*rand(57,60)
   for(const sign of [-1,1]){
    const rail=this.box('crossed rail',x,.71,z,.17,2.32,.19,'darkwood',false)
    rail.rotation.z=sign*.79;rail.rotation.y=.4
   }
   this.box('brace',x,.74,z,.16,.16,2.1,'metal',false).rotation.x=.35
  }
  // Batch static scenery by material and caster flag for mobile-friendly draw counts.
  const groups=new Map(),renderList=this.shadow.getShadowMap().renderList||[];
  for(const mesh of [...this.scene.meshes]){if(!mesh.material||!(mesh instanceof B.Mesh)||mesh.name==='fields'||mesh.name==='main road'||mesh.name==='cross lane'||mesh.name.includes('yard')||mesh.name==='crossroads'||mesh.name==='mud scarring')continue;
   const cast=renderList.includes(mesh),key=mesh.material.name+':'+cast;if(!groups.has(key))groups.set(key,{meshes:[],cast});groups.get(key).meshes.push(mesh)}
  for(const {meshes,cast} of groups.values()){if(meshes.length<2)continue;for(let m of meshes)if(cast)this.shadow.removeShadowCaster(m);
   let mat=meshes[0].material,merged=B.Mesh.MergeMeshes(meshes,true,true,undefined,false,false);if(merged){merged.material=mat;merged.isPickable=false;merged.receiveShadows=true;if(cast)this.shadow.addShadowCaster(merged)}}
  this.scene.meshes.forEach(x=>{if(x.material)x.freezeWorldMatrix()});
 }
 roof(x,z,w,d,y,h){let p=[-w/2,y,-d/2,w/2,y,-d/2,0,y+h,-d/2,-w/2,y,d/2,w/2,y,d/2,0,y+h,d/2],ind=[0,2,1,3,4,5,0,3,5,0,5,2,1,2,5,1,5,4,0,1,4,0,4,3];let mesh=new B.Mesh('pitched roof',this.scene);let v=new B.VertexData();v.positions=p;v.indices=ind;let normals=[];B.VertexData.ComputeNormals(p,ind,normals);v.normals=normals;v.uvs=[0,0,1,0,.5,1,0,1,1,1,.5,0];v.applyToMesh(mesh);mesh.position.x=x;mesh.position.z=z;mesh.material=this.m.roof;mesh.receiveShadows=true;mesh.isPickable=false;this.shadow.addShadowCaster(mesh);return mesh;}
 tree(x,z,s){let h=rand(4.1,7.6)*s;let a=B.MeshBuilder.CreateCylinder('tree trunk',{height:h,diameterTop:.12*s,diameterBottom:.44*s,tessellation:5},this.scene);a.position.set(x,h/2,z);a.material=this.m.trunk;a.isPickable=false;a.receiveShadows=true;this.shadow.addShadowCaster(a);for(let j=0;j<3;j++){let c=this.ball('canopy',x+rand(-.85,.85)*s,h*.88+j*.62*s,z+rand(-.85,.85)*s,rand(1.9,3.4)*s,rand(1.8,3.1)*s,rand(1.9,3.3)*s,'leaf'+Math.floor(rand(0,4)));c.rotation.y=rand(0,4);c.scaling.y*=1.48;c.rotation.z=rand(-.32,.32)}}
 soldier(id,team){
  const root=new B.TransformNode('infantry',this.scene),coat=team?'red':'blue',leg=coat+'Leg',hat='helm'+team
  const node=(parent,x,y,z)=>{let a=new B.TransformNode('joint',this.scene);a.parent=parent;a.position.set(x,y,z);return a}
  const box=(parent,x,y,z,w,h,d,m)=>{let a=this.box('kit',x,y,z,w,h,d,m,false);a.parent=parent;return a}
  const tube=(parent,x,y,z,h,top,bottom,m,n=8)=>{let a=B.MeshBuilder.CreateCylinder('cloth',{height:h,diameterTop:top,diameterBottom:bottom,tessellation:n},this.scene);a.parent=parent;a.position.set(x,y,z);a.material=this.m[m];a.isPickable=false;a.receiveShadows=true;return a}
  const body=node(root,0,0,0),head=node(root,0,0,0),gun=node(root,0,0,0)
  // Elliptical cross sections follow the cut of each garment.
  const form=(parent,material,rows,N=10)=>{
   const mesh=new B.Mesh('tailored '+material,this.scene),v=new B.VertexData(),pos=[],idx=[],uv=[],norm=[]
   rows.forEach(([y,rx,rz,z=0,x=0],i)=>{
    for(let k=0;k<=N;k++){const angle=k*Math.PI*2/N
     const shape=['blue','red','canvas','flap','strap'].includes(material)?.77:1;
     const sine=Math.sin(angle),cosine=Math.cos(angle);pos.push(x+rx*Math.sign(sine)*Math.abs(sine)**shape,y,z+rz*Math.sign(cosine)*Math.abs(cosine)**shape);uv.push(k/N,i/(rows.length-1))
     if(i&&k){const n=i*(N+1)+k;idx.push(n-N-2,n-1,n,n-N-2,n,n-N-1)}
    }
   })
   B.VertexData.ComputeNormals(pos,idx,norm);v.positions=pos;v.indices=idx;v.normals=norm;v.uvs=uv;v.applyToMesh(mesh);mesh.parent=parent;mesh.material=this.m[material];mesh.isPickable=false;mesh.receiveShadows=true;return mesh
  }
  const jacket=form(body,coat,[[-.32,.185,.121],[-.30,.208,.135],[-.19,.202,.126],[-.13,.204,.130],[-.045,.208,.132],[.08,.237,.142],[.19,.249,.134],[.245,.222,.12],[.285,.122,.092],[.302,.080,.073]])
  form(body,coat,[[.245,.116,.104],[.31,.099,.089],[.32,.085,.077]])
  form(body,'strap',[[-.20,.212,.144],[-.143,.209,.142]])
  form(body,'canvas',[[-.075,.135,.054,-.19],[-.055,.171,.091,-.199],[.14,.172,.087,-.201],[.20,.158,.070,-.192],[.22,.112,.052,-.18]],10)
  form(body,'flap',[[.075,.164,.091,-.205],[.10,.176,.099,-.205],[.18,.173,.093,-.201],[.214,.154,.067,-.19]],10)
  // Flat squared canvas knapsack, rolled top and separate lower pockets.
  for(const side of [-1,1]){
   box(body,side*.115,.136,-.306,.026,.145,.012,'strap')
   box(body,side*.115,.090,-.315,.032,.028,.010,'metal')
   form(body,'canvas',[[-.071,.054,.037,-.30,side*.098],[-.055,.072,.057,-.30,side*.098],[.037,.071,.056,-.30,side*.098],[.045,.052,.039,-.30,side*.098]],8)
   box(body,side*.098,.034,-.352,.136,.03,.014,'flap')
   box(body,side*.172,.049,.132,.034,.41,.025,'strap').rotation.z=side*.12
   box(body,side*.119,.095,.158,.116,.1,.019,'flap')
  }
  for(const y of [.092,.213])box(body,0,y,-.306,.265,.007,.009,'strap')
  box(body,0,.111,-.315,.025,.19,.013,'strap')
  box(body,0,.10,-.322,.039,.029,.009,'metal')
  tube(body,0,-.075,-.294,.40,.026,.029,'darkwood').rotation.z=.09
  for(let side of [-1,1]){
   box(body,side*.139,.025,-.159,.033,.355,.018,'strap').rotation.z=-side*.22
   for(let k=0;k<2;k++){const x=side*(.166+k*.072),z=-.138+k*.084
    box(body,x,-.177,z,.085,.117,.092,'canvas')
    box(body,x,-.151,z-.046,.087,.049,.014,'flap')
    box(body,x,-.161,z-.057,.016,.018,.01,'metal')}
  }
  form(body,'flap',[[-.436,.04,.03,-.151,.21],[-.411,.093,.058,-.151,.21],[-.285,.088,.056,-.151,.21],[-.25,.044,.033,-.151,.21],[-.246,0,0,-.151,.21]])
  box(body,.21,-.281,-.206,.072,.020,.013,'strap')
  tube(body,.21,-.235,-.151,.044,.051,.051,'metal')
  form(head,'skin',[[-.165,.045,.054,.036],[-.133,.076,.081,.029],[-.065,.101,.104,.012],[.014,.115,.118],[.092,.108,.111]])
  tube(head,0,-.157,0,.145,.15,.157,'skin')
  form(head,'darkwood',[[-.081,.085,.049,-.052],[.008,.112,.079,-.048],[.08,.111,.079,-.048]])
  for(const side of [-1,1]){
   box(head,side*.106,-.035,.007,.026,.072,.045,'skin')
   box(head,side*.1,-.039,.042,.012,.164,.021,'strap').rotation.x=-.4
   box(head,side*.044,.004,.108,.052,.014,.013,'darkwood')
  }
  box(head,0,-.026,.119,.031,.061,.035,'skin')
  form(head,hat,[[.008,.115,.141],[.021,.143,.166],[.036,.144,.166],[.055,.136,.153],[.107,.128,.146],[.153,.105,.119],[.183,.066,.078],[.194,0,0]],14)
  form(head,'strap',[[.041,.14,.163],[.046,.139,.161]],14)
  box(head,.046,.093,-.144,.020,.020,.005,'canvas').rotation.z=.785
  box(head,0,-.1,.092,.07,.008,.012,'darkwood')
  for(const side of [-1,1])box(head,side*.045,-.013,.109,.023,.008,.008,'boot')
  // Tapered low-poly wooden prop, with a dark finish instead of square blocks.
  // Purely visual geometry; no change to the game's simulation.
  const stock=node(gun,0,0,0);stock.rotation.x=Math.PI/2;
  form(stock,'rifle',[[-.235,.040,.064,.018],[-.216,.043,.066,.018],[-.12,.031,.047,.012],[-.018,.023,.031,.004],[.075,.027,.038,0],[.18,.032,.044,0],[.38,.030,.038,-.005],[.55,.024,.028,-.009],[.64,.020,.020,-.014]],8);
  form(stock,'metal',[[-.24,.041,.064,.018],[-.23,.042,.065,.018]],8);
  const barrel=tube(stock,0,.715,-.027,.555,.023,.027,'metal',8);
  form(stock,'metal',[[.06,.029,.029,-.020],[.19,.029,.030,-.020],[.22,.026,.026,-.020]],8);
  box(gun,0,.047,.29,.024,.018,.57,'metal');
  box(gun,0,-.04,.14,.034,.052,.074,'metal');
  head.scaling.set(.92,.97,.92);
  const links=[],boots=[],garments=[],hands=[]
  for(const i of [3,6,9,12]){
   const arm=i<9,def=garmentDefinition(arm),positions=new Float32Array(def.uvs.length/2*3),normals=new Float32Array(positions.length);
   writeGarment(def,V(0,arm?1.35:.88,0),V(0,arm?1.04:.48,.05),V(0,arm?.76:.085,0),positions);
   B.VertexData.ComputeNormals(positions,def.indices,normals);
   const mesh=new B.Mesh(arm?'continuous sleeve':'continuous trousers',this.scene),data=new B.VertexData();
   data.positions=positions;data.normals=normals;data.uvs=def.uvs;data.indices=def.indices;data.colors=def.colors;data.applyToMesh(mesh,true);
   mesh.parent=root;mesh.material=this.m[arm?coat:leg];mesh.receiveShadows=true;mesh.isPickable=false;
   mesh.setBoundingInfo(new B.BoundingInfo(V(-2,-.2,-2),V(2,2.3,2)));
   if(!this.mobile)this.shadow.addShadowCaster(mesh);
   garments.push({i,mesh,def,positions,normals});links.push({a:i,b:i+1},{a:i+1,b:i+2});
   if(arm){
    const hand=node(root,0,0,0);
    form(hand,'skin',[[-.062,.034,.026],[-.035,.043,.038],[.012,.042,.034],[.046,.029,.025],[.055,0,0]],8);
    hands.push(hand);
   }else{
    const shoe=node(root,0,0,0);
    form(shoe,'boot',[[-.071,.071,.136,.046],[-.057,.077,.140,.047],[-.020,.077,.136,.046],[.025,.070,.119,.043],[.055,.056,.085,.012],[.101,.054,.058,0]],10);
    form(shoe,'darkwood',[[-.075,.070,.136,.046],[-.062,.077,.140,.047]],10);
    boots.push(shoe);
   }
  }
  // Batch rigid gear once in its local coordinate system.
  for(const group of [body,head,gun]){
   const pieces=group.getChildMeshes()
   if(group===body&&!this.mobile)this.shadow.removeShadowCaster(jacket)
   const merged=B.Mesh.MergeMeshes(pieces,true,true,undefined,false,true)
   merged.parent=group;merged.isPickable=false
   if(!this.mobile&&group!==gun)this.shadow.addShadowCaster(merged)
  }
  if(this.mobile){
   if(!this.m.contact){let m=this.mat('contact','#171915');m.alpha=.39;m.disableLighting=true}
   const disk=B.MeshBuilder.CreateDisc('contact',{radius:.38,tessellation:10,sideOrientation:B.Mesh.DOUBLESIDE},this.scene)
   disk.parent=root;disk.position.y=.049;disk.rotation.x=Math.PI/2;disk.scaling.y=1.36;disk.material=this.m.contact;disk.isPickable=false
  }
  const ch={root,body,head,gun,boots,hands,garments,links,team,phase:0,pace:0,duck:0,kick:0,weight:0,load:0}
  this.characters.set(id,ch);return ch
 }
 skin(ch,j){
  const orient=(a,b)=>{const u=b.subtract(a).normalize();return u.y<-.99999?new B.Quaternion(1,0,0,0):new B.Quaternion(u.z,0,-u.x,1+u.y).normalize()}
  for(const g of ch.garments){
   writeGarment(g.def,j[g.i],j[g.i+1],j[g.i+2],g.positions);
   B.VertexData.ComputeNormals(g.positions,g.def.indices,g.normals);
   g.mesh.updateVerticesData(B.VertexBuffer.PositionKind,g.positions,false,false);
   g.mesh.updateVerticesData(B.VertexBuffer.NormalKind,g.normals,false,false);
  }
  for(let k=0;k<2;k++){
   const i=5+k*3;ch.hands[k].position.copyFrom(j[i]);ch.hands[k].rotationQuaternion=orient(j[i-1],j[i]);
  }
  ch.body.position.copyFrom(j[1].add(j[2]).scale(.5));ch.body.rotationQuaternion=orient(j[2],j[1])
  ch.head.position.copyFrom(j[0]);ch.head.rotationQuaternion=orient(j[1],j[0])
  for(let k=0;k<2;k++){let i=11+3*k;ch.boots[k].position.copyFrom(j[i]);ch.boots[k].rotationQuaternion=orient(j[i],j[i-1])}
 }
 pose(q,dt,local=false){
  if(!q.alive)return
  dt=clamp(dt,.001,.16)
  const c=this.characters.get(q.id)||this.soldier(q.id,q.team),root=c.root;
  const blend=s=>1-Math.exp(-s*dt),f=local?1:blend(16);
  if(!c.init||Math.hypot(q.x-root.position.x,q.z-root.position.z)>3){
   root.position.set(q.x,0,q.z);root.rotation.y=q.yaw;c.init=true;c.j=null;c.motion={};c.phase=0;c.speed=0;c.pace=0;c.lastVX=0;c.lastVZ=0;
  }
  const dx=(q.x-root.position.x)*f,dz=(q.z-root.position.z)*f,dist=Math.hypot(dx,dz);
  const turn=Math.atan2(Math.sin(q.yaw-root.rotation.y),Math.cos(q.yaw-root.rotation.y));
  root.rotation.y+=turn*blend(26);root.position.x+=dx;root.position.z+=dz;
  const a=root.rotation.y,co=Math.cos(a),si=Math.sin(a);
  const rawX=(co*dx-si*dz)/dt,rawZ=(si*dx+co*dz)/dt;
  const springTo=(name,target,frequency=16,damping=.68)=>{
   const m=c.motion[name]??(c.motion[name]={x:0,v:0});
   [m.x,m.v]=spring(m.x,m.v,target,dt,frequency,damping);return m.x;
  };
  const vx=springTo('vx',clamp(rawX,-7,7),22,.9),vz=springTo('vz',clamp(rawZ,-7,7),22,.9);
  const speed=Math.min(6.4,Math.hypot(vx,vz));
  c.speed=speed;c.pace=blendPose(c.pace,clamp(speed/1.85,0,1),dt,13,8);
  c.duck=blendPose(c.duck,Number(!!q.crouch),dt,11,8);
  c.ready=Math.max(0,(c.ready||0)-dt);c.weight=blendPose(c.weight,Number(!!q.aim||!!q.visualReady||c.ready>0),dt,14,7);
  c.load=blendPose(c.load,Number(!!q.reloadUntil),dt,12,9);
  const run=clamp(springTo('run',clamp((speed-3.1)/2.3,0,1),14,.85),0,1),jog=clamp((speed-1.8)/2,0,1);
  const stride=(1.12+.44*jog+.60*run)*(1-.25*c.duck);
  c.phase=(c.phase+Math.min(dist,.6)/stride)%1;
  const w=c.pace,d=c.duck,t=c.phase*Math.PI*2,carry=1-c.weight;
  // Momentum is deliberately broad and expressive. It is presentation-only.
  const ax=clamp((vx-(c.lastVX||0))/dt,-16,16),az=clamp((vz-(c.lastVZ||0))/dt,-16,16);
  c.lastVX=vx;c.lastVZ=vz;
  const direction=Math.hypot(vx,vz);
  if(direction>.12){c.dirX=vx/direction;c.dirZ=vz/direction}
  const side=c.dirX||0,forward=c.dirZ??1;
  const inertiaX=springTo('inertX',clamp(-ax*.009,-.11,.11),18,.78);
  const inertiaZ=springTo('inertZ',clamp(az*.010,-.14,.14),18,.78);
  const bank=springTo('bank',clamp(-turn*.26-side*w*.10+inertiaX*.6,-.20,.20),20,.78);
  c.breath=(c.breath||0)+dt*(2.3+w*2.4);
  // Recoil is a decaying impulse to the full visual rig with elastic recovery.
  c.kick*=Math.exp(-dt*8);
  const shock=c.motion.shock??(c.motion.shock={x:0,v:0});
  [shock.x,shock.v]=spring(shock.x,shock.v,0,dt,21,.67);
  const recoil=clamp(shock.x,-.22,1.25);
  const stepBeat=Math.cos(2*t-.35);
  const pelvisBob=springTo('bob',(.022+.022*jog+.032*run)*w*stepBeat,28,.85);
  const hipSway=springTo('hips',.043*w*Math.sin(t)+inertiaX*.26,24,.82);
  const twist=springTo('twist',.16*w*Math.sin(t-.5)*(1-.42*c.weight)+bank*.3,24,.8);
  const lean=springTo('lean',.045+.13*d+w*(.045+.052*jog+.105*run)*forward+inertiaZ-.061*recoil,21,.80);
  const steps=[strideSample(c.phase,run),strideSample(c.phase+.5,run)];
  let h=clamp(.89-.36*d+pelvisBob-.018*run-.012*recoil,.46,.905);
  // Solve hip height against supporting foot reach instead of pulling planted feet upwards.
  for(const sample of steps){const strideX=sample.travel*stride*(.64-.16*run)*.5*w;const rise=sample.lift*w*(.095+.065*jog+.095*run)*(1-.35*d);h=Math.min(h,.103+rise+Math.sqrt(Math.max(.16,.808**2-strideX**2)));}
  const chestX=hipSway+bank*.27+inertiaX*.33,headX=chestX*.8+springTo('headLag',-bank*.13,13,.56);
  const chestY=h+.47-.016*run,headY=chestY+.172;
  const chestZ=lean,headZ=lean+.055+springTo('headNod',-.016*w*stepBeat-.023*recoil,18,.82);
  const j=[V(headX,headY,headZ),V(chestX,chestY,chestZ),V(hipSway*.58,h,-.10*d)];
  // The carried prop has its own secondary motion; both hands follow its actual transform.
  const gun=c.gun,swing=Math.sin(t-.35)*w,armBob=springTo('armBob',(.021+.023*run)*w*stepBeat,23,.78);
  const gunX=.19+.11*carry+chestX*.85+.031*swing*carry+bank*.03;
  const gunY=h+.415-.20*carry-.08*c.load+armBob+.007*Math.sin(c.breath)-.018*recoil;
  const gunZ=chestZ+.085-.03*carry-.073*recoil;
  gun.position.set(gunX,gunY,gunZ);
  const propTilt=springTo('propTilt',(-q.pitch*c.weight+.38*carry+.45*c.load)+.04*swing*carry,25,.84);
  const propYaw=springTo('propYaw',-.10-.78*carry-.25*c.load+.10*swing*carry+twist*.20,24,.82);
  const propRoll=springTo('propRoll',-.24*carry+.09*swing*carry+.24*c.load+bank*.18,22,.8);
  gun.rotation.set(propTilt-.16*recoil,propYaw+.025*recoil,propRoll+.045*recoil);
  const propRotation=B.Matrix.RotationYawPitchRoll(gun.rotation.y,gun.rotation.x,gun.rotation.z);
  const grip=(x,y,z)=>B.Vector3.TransformCoordinates(V(x,y,z),propRotation).addInPlace(gun.position);
  const feet=[];
  for(const s of [-1,1]){
   const i=s<0?3:6,b=i===3?9:12;
   j[i]=V(chestX+s*.207*Math.cos(twist),chestY-.014+s*bank*.09,chestZ-s*.207*Math.sin(twist));
   j[i+2]=grip(s*.035,-.028,s<0?.40:.115);
   if(s<0)j[i+2].y+=c.load*(.11*Math.sin(c.breath*5)-.11);
   j[i+1]=V(chestX+s*(.24+.024*w),h+.13+.035*c.weight-.015*run,chestZ+(s<0?.16:-.075)+s*.035*swing);
   const sample=steps[s>0?1:0];
   const extension=sample.travel*stride*(.64-.16*run)*.5*w;
   const lift=sample.lift*w*(.095+.065*jog+.095*run)*(1-.35*d);
   const hipTwist=-twist*.45;
   j[b]=V(hipSway*.58+s*.122,h-.016+s*bank*.04,-.10*d-s*.122*Math.sin(hipTwist));
   const bootAngle=sample.roll*w*(.26+.36*run);
   const heelClearance=Math.max(0,.141*Math.abs(Math.sin(bootAngle))+.0685*Math.abs(Math.cos(bootAngle))-.083);
   j[b+2]=V(s*(.135+.042*d)+extension*side,.083+lift+heelClearance,extension*forward+.025*d);
   j[b+1]=V(j[b].x+side*extension*.5+s*.022,h*.54+.015*lift,j[b].z+extension*forward*.56+.12+.23*d);
   feet.push(sample);
  }
  // Fixed limb proportions with soft knee/elbow hints and exact hand anchors.
  // Long limbs cannot stretch through the ground or detach from the carried prop.
  const limitEnd=(a,b,max)=>{const v=b.subtract(a),len=v.length();if(len>max)b.copyFrom(a.add(v.scale(max/len)))};
  if(!c.j){c.j=j.map(v=>v.clone());c.vel=j.map(()=>V(0,0,0))}
  const old=c.j.map(v=>v.clone());
  for(let i=0;i<15;i++){
   const target=j[i],p=c.j[i];
   const freq=i===0?20:i===1||i===2?24:i===11||i===14?42:30;
   // Hands exactly track the visual prop. Grounded feet settle faster than the upper body.
   if(i===5||i===8||((i===11||i===14)&&w>.20&&steps[i===11?0:1].planted)){p.copyFrom(target);continue}
   p.x=blendPose(p.x,target.x,dt,freq,freq);p.y=blendPose(p.y,target.y,dt,freq,freq);p.z=blendPose(p.z,target.z,dt,freq,freq);
   p.y=Math.max(.083,p.y);
  }
  for(const start of [3,6,9,12]){
   const arm=start<9,l1=arm?.31:.405,l2=arm?.295:.405;
   if(!arm)limitEnd(c.j[start],c.j[start+2],l1+l2-.005);
   const m=twoBoneMid(c.j[start],c.j[start+2],j[start+1],l1,l2);
   c.j[start+1].set(m.x,m.y,m.z);
  }
  for(let i=0;i<15;i++)c.vel[i].copyFrom(c.j[i].subtract(old[i]).scale(1/dt));
  this.skin(c,c.j);
  c.body.rotationQuaternion.multiplyInPlace(B.Quaternion.RotationYawPitchRoll(-twist,.025*Math.sin(c.breath)-.06*recoil,bank*.42));
  c.head.rotationQuaternion.multiplyInPlace(B.Quaternion.RotationYawPitchRoll(twist*.28,-q.pitch*.38+.04+.035*recoil,-bank*.24));
  // Keep the planted sole level; roll the heel and toe in swing and push-off.
  for(let i=0;i<2;i++){
   const angle=feet[i].roll*w*(.26+.36*run);
   c.boots[i].rotationQuaternion=B.Quaternion.RotationYawPitchRoll(-.08*(i?1:-1)+side*.23,angle,bank*.10);
  }
  c.vx=dx/dt;c.vz=dz/dt;
 }
 remove(id){let ch=this.characters.get(id);if(ch){this.clearRig(ch);this.characters.delete(id)}}
 ragdoll(e,team){
  const ch=this.characters.get(e.id);if(!ch?.j)return
  this.characters.delete(e.id);ch.gun.setEnabled(false)
  const a=ch.root.rotation.y,cos=Math.cos(a),sin=Math.sin(a)
  const joints=ch.j.map((v,i)=>{let p=V(e.x+v.x*cos+v.z*sin,v.y,e.z-v.x*sin+v.z*cos),u=ch.vel[i]
   return {p,old:p.subtract(V(ch.vx+u.x*cos+u.z*sin+e.dx*(i<3?3:1),u.y+.48,ch.vz-u.x*sin+u.z*cos+e.dz*(i<3?3:1)).scale(1/60))}})
  const links=[[0,1],[1,2],[1,3],[1,6],[3,6],[2,9],[2,12],[9,12],[3,9],[6,12],[3,2],[6,2],[0,3],[0,6],...ch.links.map(l=>[l.a,l.b])].map(([a,b])=>({a,b,length:B.Vector3.Distance(joints[a].p,joints[b].p)}))
  this.ragdolls.push({joints,links,ch,near:WALLS.filter(o=>Math.abs(o.x-e.x)<o.w/2+7&&Math.abs(o.z-e.z)<o.d/2+7),age:0,cos,sin,acc:0})
  while(this.ragdolls.length>(this.mobile?4:7))this.disposeRag(this.ragdolls.shift())
 }
 clearRig(ch){const mats=new Set(ch.root.getChildMeshes().map(m=>m.material).filter(m=>m instanceof B.MultiMaterial));ch.root.dispose();for(const mat of mats)mat.dispose(false,false,false)}
 disposeRag(r){this.clearRig(r.ch)}
 stepRags(dt){for(let r of this.ragdolls){r.age+=dt;if(r.age>(this.mobile?2:3))continue;r.acc+=dt
  while(r.acc>=1/60){r.acc-=1/60
   for(const j of r.joints){const v=j.p.subtract(j.old).scale(j.p.y<.15?.75:.986);j.old.copyFrom(j.p);j.p.addInPlace(v);j.p.y-=9.81/3600}
   for(let k=0;k<(this.mobile?3:5);k++){for(let l of r.links){let a=r.joints[l.a].p,b=r.joints[l.b].p,d=b.subtract(a),len=d.length();if(len>.0001){d.scaleInPlace((len-l.length)/len*.5);a.addInPlace(d);b.subtractInPlace(d)}}for(let j of r.joints){j.p.y=Math.max(j===r.joints[1]?.255:j===r.joints[0]?.17:j===r.joints[2]?.18:.095,j.p.y);for(let o of r.near){if(j.p.y>o.h+.12)continue;let dx=o.w/2+.09-Math.abs(j.p.x-o.x),dz=o.d/2+.09-Math.abs(j.p.z-o.z);if(dx>0&&dz>0){if(dx<dz)j.p.x+=dx*Math.sign(j.p.x-o.x||1);else j.p.z+=dz*Math.sign(j.p.z-o.z||1)}}}}
  }
  const {ch,cos,sin}=r
  this.skin(ch,r.joints.map(({p})=>{let x=p.x-ch.root.position.x,z=p.z-ch.root.position.z;return V(x*cos-z*sin,p.y,x*sin+z*cos)}))}
  this.ragdolls=this.ragdolls.filter(r=>{if(r.age<15)return true;this.disposeRag(r);return false})}
 tracer(e){const actor=this.characters.get(e.id);if(actor){actor.kick=1;actor.ready=.62;const motion=actor.motion??(actor.motion={});const shock=motion.shock??(motion.shock={x:0,v:0});shock.v=Math.min(18,shock.v+13);shock.x=Math.min(.9,shock.x+.30)};let a=V(...e.from),b=V(...e.to);
 if(actor){
  const muzzle=B.Vector3.TransformCoordinates(V(0,.052,1.03),actor.gun.computeWorldMatrix(true))
  if(!this.m.flash){const m=this.mat('flash','#ffd597');m.emissiveColor=C('#ffcd80');m.disableLighting=true}
  const flash=this.ball('muzzle',muzzle.x,muzzle.y,muzzle.z,.103,.092,.133,'flash',false)
  this.effects.push({mesh:flash,life:.065});a=muzzle
 }let d=b.subtract(a).normalize();let line=B.MeshBuilder.CreateLines('tracer',{points:[a,b]},this.scene);line.color=C('#e8ca77');line.alpha=.38;line.isPickable=false;this.effects.push({mesh:line,life:.067});let spark=this.ball('impact',b.x,b.y,b.z,.13,.13,.13,'straw',false);this.effects.push({mesh:spark,life:.12});}
 stepEffects(dt){this.effects=this.effects.filter(e=>{e.life-=dt;if(e.life>0)return true;e.mesh.dispose();return false})}
 view(p,yaw,pitch,aim,dt){this.zoom=(this.zoom||0)+(Number(aim)-(this.zoom||0))*(1-Math.exp(-dt*15))
 this.eye=(this.eye??1.68)+((p.crouch?1.19:1.68)-(this.eye??1.68))*(1-Math.exp(-dt*16))
 this.recoil=(this.recoil||0)*Math.exp(-dt*10);pitch+=this.recoil
 let height=this.eye,dist=3.82-1.64*this.zoom,side=.74-.25*this.zoom;
 let pivot=V(p.x,height,p.z),dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),right=V(Math.cos(yaw),0,-Math.sin(yaw));
 let target=pivot.subtract(dir.scale(dist)).add(right.scale(side)).add(V(0,.21-.15*this.zoom,0));
 target.y=Math.max(.32,target.y);let v=target.subtract(pivot),length=v.length(),n=v.normalize(),max=length;for(let w of WALLS)max=Math.min(max,rayBox(pivot.x,pivot.y,pivot.z,n.x,n.y,n.z,w));const limit=Math.max(.28,max-.18);
 this.boom=Math.min(limit,(this.boom??limit)+dt*7);
 target=pivot.add(n.scale(this.boom));
 this.camera.position.copyFrom(target);this.camera.setTarget(target.add(dir.scale(30)));this.camera.fov+=( (.83-.23*this.zoom)-this.camera.fov)*Math.min(1,dt*28);return {pivot,dir,camera:target}}
 aim(p,yaw,pitch){let dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));let c=this.camera.position;let t=42;
 for(let w of WALLS){let d=rayBox(c.x,c.y,c.z,dir.x,dir.y,dir.z,w);if(d>0.05)t=Math.min(t,d)}
 if(dir.y<-.001)t=Math.min(t,-c.y/dir.y);let target=c.add(dir.scale(Math.max(1,t))),origin=V(p.x,p.crouch?1.03:1.53,p.z),v=target.subtract(origin);return {yaw:Math.atan2(v.x,v.z),pitch:Math.atan2(v.y,Math.hypot(v.x,v.z))}}
 menu(t){let a=.55+t*.014;let target=V(0,1,-1);this.camera.position.set(Math.sin(a)*38,10.5,Math.cos(a)*-41);this.camera.setTarget(target);this.camera.fov=.84}
 reset(){for(let id of [...this.characters.keys()])this.remove(id);for(let r of this.ragdolls)this.disposeRag(r);this.ragdolls=[];for(let e of this.effects)e.mesh.dispose();this.effects=[];}
}
