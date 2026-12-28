import {faceGeometry,facePixels,shoulderSide} from './human-art.js?v=20';
import {equipment} from './classes.js?v=18';
import {avatarProfile} from './cover-pose.js?v=28';
import {WALLS,HOUSES,WORLD,clamp,rayBox,SPRINT_SPEED,CROUCH_RUN_SPEED} from './sim.js?v=35';
import {reloadPose,RELOAD_SECONDS,stumblePose} from './life-motion.js?v=35';
import {blendPose,spring,twoBoneMid} from './presentation.js?v=35';
import {ImpactParticles,floorContact,separate} from './impact-visual.js';
import {comingWorldGait} from './tcw-gait.js?v=12';
import {crouchGait} from './crouch-gait.js?v=14';
import {surfacePixels,groundTone,woodlandStyle,crownGeometry,skyTint,foliagePixels,glowPixels,roadTone,noise as artNoise} from './landscape-art.js?v=19';
import {garmentDefinition,writeGarment} from './garments.js?v=20';
const B=globalThis.BABYLON;
const V=(x,y,z)=>new B.Vector3(x,y,z), C=h=>B.Color3.FromHexString(h);
let seed=213;function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const rand=(a,b)=>a+(b-a)*rng();
export class Field {
 constructor(canvas){
  if(!B)throw Error('Babylon.js did not load. Check your connection and refresh.');
  const mobile=navigator.maxTouchPoints>0;this.mobile=mobile;
  this.engine=new B.Engine(canvas,false,{preserveDrawingBuffer:false,stencil:false},false);
  this.engine.setHardwareScalingLevel(Math.max(1,Math.sqrt(innerWidth*innerHeight/(mobile?345000:1200000))));
    this.scene=new B.Scene(this.engine);this.scene.clearColor=new B.Color4(.315,.35,.415,1);this.scene.fogMode=B.Scene.FOGMODE_EXP2;this.scene.fogColor=C('#505966');this.scene.fogDensity=.021;
  this.scene.ambientColor=C('#718094');this.scene.skipPointerMovePicking=true;
  this.camera=new B.FreeCamera('camera',V(30,12,-42),this.scene);this.camera.minZ=.15;this.camera.maxZ=220;this.camera.fov=.83;this.camera.inputs.clear();this.camera.setTarget(V(0,1,0));
  let hemi=new B.HemisphericLight('cloud light',V(-.3,1,.1),this.scene);hemi.intensity=.74;hemi.diffuse=C('#b9c8e2');hemi.groundColor=C('#655f5c');
  let sun=new B.DirectionalLight('late autumn light',V(.5,-.9,.65),this.scene);sun.position=V(-35,65,-36);sun.intensity=.34;sun.diffuse=C('#dbd0bf');
  this.shadow=new B.ShadowGenerator(matchMedia('(pointer:coarse)').matches?512:1024,sun);this.shadow.useBlurExponentialShadowMap=!mobile;this.shadow.blurKernel=8;this.shadow.bias=mobile?.006:.0025;this.shadow.normalBias=mobile?.10:.05;sun.shadowMinZ=1;sun.shadowMaxZ=150;sun.autoCalcShadowZBounds=false;
  this.m={};this.characters=new Map;this.ragdolls=[];this.effects=[];this.throwables=new Map();this.ready=false;this.makeMaterials();this.makeMoodMaterials();this.build();this.makeImpactBatch();
  // TCW's painted sky, adapted to cool wet autumn daylight.
  const sky=B.MeshBuilder.CreateSphere('blue-grey cloud banks',{diameter:330,segments:32,sideOrientation:B.Mesh.BACKSIDE},this.scene);
  sky.infiniteDistance=true;sky.applyFog=false;sky.isPickable=false;
  const pos=sky.getVerticesData(B.VertexBuffer.PositionKind),colors=[];
  for(let i=0;i<pos.length;i+=3)colors.push(...skyTint(pos[i],pos[i+1],pos[i+2]),1);
  sky.setVerticesData(B.VertexBuffer.ColorKind,colors);
  const material=new B.ShaderMaterial('painted sky',this.scene,{vertexSource:'attribute vec3 position; attribute vec4 color; uniform mat4 worldViewProjection; varying vec4 tint; void main(){tint=color;gl_Position=worldViewProjection*vec4(position,1.);}',fragmentSource:'precision mediump float; varying vec4 tint; void main(){gl_FragColor=tint;}'},{attributes:['position','color'],uniforms:['worldViewProjection']});
  sky.material=material;material.backFaceCulling=false;this.makeRain();
  if(mobile){this.shadow.getShadowMap().refreshRate=0;this.scene.skipPointerMovePicking=true}
  this.ready=true;window.addEventListener('resize',()=>this.engine.resize());}
 static classPreview(canvas,team,roles){
  const f=Object.create(Field.prototype);f.mobile=true;f.engine=new B.Engine(canvas,true,{preserveDrawingBuffer:true,stencil:false},false);
  f.scene=new B.Scene(f.engine);f.scene.clearColor=new B.Color4(.24,.27,.21,1);f.scene.ambientColor=C('#b1ae9b');
  f.characters=new Map();f.m={};const previousSeed=seed;try{f.makeMaterials()}finally{seed=previousSeed}
  const light=new B.HemisphericLight('preview light',V(.4,1,.6),f.scene);light.intensity=1.28;light.groundColor=C('#66665b');
  const camera=new B.FreeCamera('preview',V(0,.88,5),f.scene);camera.setTarget(V(0,.88,0));camera.mode=B.Camera.ORTHOGRAPHIC_CAMERA;
  // A still preview uses the actual living game meshes, without constructing the map.
  for(let i=0;i<roles.length;i++){const q={id:'preview'+i,team,classId:roles[i],x:(1-i)*1.72,z:0,y:0,yaw:1.12,pitch:0,alive:true,aim:true,moving:false};for(let n=0;n<5;n++)f.pose(q,.10,true);}
  let disposed=false;
  const draw=()=>{if(disposed)return;f.engine.resize();const aspect=f.engine.getRenderWidth()/f.engine.getRenderHeight(),half=Math.max(.98,2.58/aspect);camera.orthoTop=half;camera.orthoBottom=-half;camera.orthoLeft=-half*aspect;camera.orthoRight=half*aspect;for(let i=0;i<roles.length;i++)f.characters.get('preview'+i).root.position.x=(1-i)*2*half*aspect/3-.32;f.scene.render()};
  f.scene.executeWhenReady(draw);const onResize=()=>draw();window.addEventListener('resize',onResize);
  return {dispose(){disposed=true;window.removeEventListener('resize',onResize);f.scene.dispose();f.engine.dispose()}};
 }
 reduceCost(){
  const level=this.engine.getHardwareScalingLevel()
  const cap=Math.max(1.28,Math.sqrt(innerWidth*innerHeight/195000))
  if(level<cap)this.engine.setHardwareScalingLevel(Math.min(cap,level*1.12))
 }
 mat(name,color,tex=null){let m=new B.StandardMaterial(name,this.scene);m.diffuseColor=C(color);m.specularColor=C('#151910');m.ambientColor=C('#5b5e55');if(tex)m.diffuseTexture=tex;this.m[name]=m;return m}
 texture(name,base,kind){
  // Preserve the original RNG progression for world placement.
  for(let i=0;i<2400*6+(kind==='plank'?288:0);i++)rng();
  const style=kind||({grass:'grass',earth:'earth',road:'wornRoad',sandbag:'cloth'}[name]||'earth');
  return this.artTexture(name,style,base,256);
 }
 artTexture(name,style,base,size=256){
  const tex=B.RawTexture.CreateRGBATexture(surfacePixels(style,base,size),size,size,this.scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  tex.name=name;tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;tex.anisotropicFilteringLevel=this.mobile?2:4;return tex;
 }
 makeMaterials(){const m=(n,c,tex,kind)=>this.mat(n,c,tex?this.texture(n,tex,kind):null);m('grass','#9b9b87','#69705c');m('earth','#a99a86','#887760');m('road','#b8a88f','#8e7b65');m('stone','#aaa99f','#8e8980','stone');m('wall','#a9a99a','#817f72','stone');m('roof','#82858c','#77797f','roof');m('wood','#9f8a72','#987a5b','plank');m('darkwood','#6a6259','#685344','plank');m('crate','#ae977a','#9b896b','plank');m('sandbag','#a5a08d','#a89b80');m('trunk','#655b43');m('leaf0','#4c5a44');m('leaf1','#696c4c');m('leaf2','#837953');m('leaf3','#485442');m('rubble','#888a7f');m('window','#20251e');m('metal','#414643');m('blue','#56594b');m('red','#4b5051');m('blueLeg','#505348');m('redLeg','#51514b');m('skin','#bb927d');m('helm0','#363c37');m('helm1','#3c4242');m('strap','#605a48');m('boot','#302d28');m('rifle','#4a3025');m('straw','#a49b62');m('cloud','#9caaa4');m('canvas','#66634f');m('flap','#706b55');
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
    const folds=coat?11*Math.sin(v*27+Math.sin(u*19)*.9)+6*Math.sin(v*47+u*18):cloth?9*Math.sin(v*20+u*8):3*Math.sin(u*17+v*12);
    const seam=cloth&&(x<2||x>125||Math.abs(x-64)<1)?-28:0;
    const grain=(rng()-.5)*(cloth?25:17);
    const shade=Math.max(100,Math.min(255,213+n*54+folds+seam+grain));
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
  for(let i=0;i<3;i++){const tex=B.RawTexture.CreateRGBATexture(facePixels(i),128,128,this.scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);tex.name='painted face '+i;this.mat('face'+i,'#d4b5a0',tex);}

  const leaf=this.artTexture('woodland grain','leaf','#d9ddcf',128);
  for(let k=0;k<4;k++){this.m['leaf'+k].diffuseTexture=leaf;this.m['leaf'+k].backFaceCulling=false;}
  this.m.trunk.diffuseTexture=this.artTexture('weathered bark','bark','#a59c89',128);
  this.mat('plaster','#c6bcaa',this.artTexture('weathered lime plaster','plaster','#a7a095'));
  this.mat('wet stone','#736d64',this.artTexture('damp earth','mud','#756c61',128));
  this.m['wet stone'].specularColor=C('#40454c');this.m['wet stone'].specularPower=30;

 }
 makeMoodMaterials(){
  this.mat('roof tile','#a8846b',this.artTexture('aged terracotta','roof','#946d54'));
  this.mat('curb','#96918a',this.artTexture('edge masonry','stone','#93897e',128));
  this.m.road.specularColor=C('#20272b');this.m.rubble.diffuseTexture=this.m.wall.diffuseTexture;
  const leaf=B.RawTexture.CreateRGBATexture(foliagePixels(),128,128,this.scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
  leaf.hasAlpha=true;leaf.wrapU=leaf.wrapV=B.Texture.WRAP_ADDRESSMODE;
  for(let i=0;i<4;i++){const m=this.mat('foliage'+i,['#687653','#7d8057','#8f845e','#68745b'][i],leaf);m.transparencyMode=B.Material.MATERIAL_ALPHATEST;m.alphaCutOff=.42;m.useAlphaFromDiffuseTexture=true;m.backFaceCulling=false;}
  const g=B.RawTexture.CreateRGBATexture(glowPixels(),64,64,this.scene,false,false,B.Texture.BILINEAR_SAMPLINGMODE);g.hasAlpha=true;g.wrapU=g.wrapV=B.Texture.CLAMP_ADDRESSMODE;
  const glow=this.mat('lantern wash','#ffffff',g);glow.disableLighting=true;glow.emissiveColor=C('#fff1dd');glow.useAlphaFromDiffuseTexture=true;glow.transparencyMode=B.Material.MATERIAL_ALPHABLEND;glow.backFaceCulling=false;glow.alpha=.75;
  const glass=this.mat('lamplight','#d0a273');glass.disableLighting=true;glass.emissiveColor=C('#b38b59');
  const pane=this.mat('dim honey glass','#000000');pane.disableLighting=true;pane.emissiveColor=C('#a88454');pane.emissiveTexture=this.artTexture('old uneven glass','plaster','#ba9368',64);
 }
 lightWash(x,y,z,w,h,wall=false){
  const a=wall?B.MeshBuilder.CreatePlane('painted lantern wash',{width:w,height:h,sideOrientation:B.Mesh.DOUBLESIDE},this.scene):B.MeshBuilder.CreateGround('painted lantern wash',{width:w,height:h,subdivisions:1},this.scene);
  a.position.set(x,y,z);a.material=this.m['lantern wash'];a.isPickable=false;a.receiveShadows=false;return a;
 }
 box(name,x,y,z,w,h,d,mat,shadow=true){let a=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},this.scene);a.position.set(x,y,z);a.material=this.m[mat];a.receiveShadows=true;a.isPickable=false;if(shadow)this.shadow.addShadowCaster(a);return a}
 ball(name,x,y,z,sx,sy,sz,mat,shadow=true){let a=B.MeshBuilder.CreateSphere(name,{segments:5,diameter:1},this.scene);a.convertToFlatShadedMesh();a.scaling.set(sx,sy,sz);a.position.set(x,y,z);a.material=this.m[mat];a.isPickable=false;a.receiveShadows=true;if(shadow)this.shadow.addShadowCaster(a);return a}
 ground(name,x,z,w,d,mat,y=.012){let a=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:name==='fields'?36:((name==='main road'||name==='cross lane')?36:1)},this.scene);a.position.set(x,y,z);a.material=this.m[mat];a.isPickable=false;a.receiveShadows=true;if(name==='fields'){const pos=a.getVerticesData(B.VertexBuffer.PositionKind),colors=[];for(let i=0;i<pos.length;i+=3)colors.push(...groundTone(pos[i]+x,pos[i+2]+z),1);a.setVerticesData(B.VertexBuffer.ColorKind,colors)}return a}
 build(){
  // Keep the historical scene-generation sequence while replacing the texture.
  for(let i=0;i<3500*5;i++)rng();
  this.ground('fields',0,0,180,162,'grass',0);for(const [name,w,d,y] of [['main road',9,114,.018],['cross lane',105,6.7,.025]]){
   const lane=this.ground(name,0,0,w,d,'road',y),pos=lane.getVerticesData(B.VertexBuffer.PositionKind),uv=[]
   for(let i=0;i<pos.length;i+=3)uv.push(pos[i]/4,pos[i+2]/4)
   lane.setVerticesData(B.VertexBuffer.UVKind,uv);const colors=[];for(let i=0;i<pos.length;i+=3)colors.push(...roadTone(pos[i],pos[i+2],name==='main road'?w:d,name==='main road'));lane.setVerticesData(B.VertexBuffer.ColorKind,colors)
  }
  this.ground('crossroads',0,0,15,15,'road',.032);
  for(const sign of [-1,1]){for(const center of [-29,29])this.ground('worn stone gutter',sign*4.55,center,.45,50,'curb',.035);for(const center of [-28,28])this.ground('worn stone gutter',center,sign*3.42,46,.38,'curb',.036);}
  for(let [x,z,w,d] of HOUSES){this.ground('yard',x,z,w+4,d+4,'earth',.021)}
  this.piles=new Map();this.walls=WALLS;
  for(let [i,o] of WALLS.entries()){
   if(o.type==='sandbag'){let along=o.w>o.d,n=Math.ceil(Math.max(o.w,o.d)/.74);for(let row=0;row<4;row++)for(let j=0;j<n;j++){let p=(j-(n-1)/2)*.72+(row%2?.13:0);let a=this.ball('sandbags',o.x+(along?p:0),.15+row*(1.10-.325)/3,o.z+(along?0:p),along?.85:.55,.35,along?.60:.85,'sandbag');a.bagId=i;a.rotation.y=row<3?rand(-.1,.1):(artNoise(i*17+j,row*5)-.5)*.2}}else{
   let a=this.box('cover',o.x,o.h/2,o.z,o.w,o.h,o.d,o.type);if(o.type==='crate'&&o.w===1.6){
    this.box('supply lid',o.x,.9,o.z,1.64,.07,.98,'darkwood');
    for(const side of [-1,1]){
     this.box('strap',o.x+.59*side,.46,o.z,.09,.94,.98,'metal');
     for(const off of [-.17,0,.17])this.box('ammo stripe',o.x+off,.49,o.z+.48*side,.085,.35,.035,'plaster');
    }
   }else if(o.type==='crate'){for(let s of [-1,1]){this.box('reinforcement',o.x+s*.46,.59,o.z,.12,1.17,o.d+.03,'darkwood');this.box('reinforcement',o.x,.59,o.z+s*.49,o.w+.03,1.17,.12,'darkwood')}}
   if(o.type==='stone'||o.type==='wall'){this.box('coping',o.x,o.h+.055,o.z,o.w+.08,.13,o.d+.08,'rubble',false);}}
  }
  for(let [x,z,w,d,ruin] of HOUSES){if(!ruin){let a=this.roof(x,z,w+1,d+1,3.62,1.9);if(artNoise(x*.13+10,z*.13)>.49)a.material=this.m['roof tile'];this.box('chimney',x+w*.31,4.85,z-d*.16,.72,2,.8,'stone');let trim=this.box('door lintel',x,2.43,z-d/2,w*.25,.22,.65,'darkwood');}
   else {for(let i=0;i<12;i++){let rx=x+rand(-w*.6,w*.6),rz=z+rand(-d*.7,d*.7);let a=this.box('fallen masonry',rx,rand(.08,.2),rz,rand(.25,.8),rand(.18,.42),rand(.25,.6),'rubble',false);a.rotation.set(rand(-.2,.2),rand(0,3),rand(-.25,.25));}}
  }
  // Distant ridgelines and sparse orchard silhouettes. Low-poly geometry, earth tones.
  for(let i=0;i<19*3;i++)rng();
  // Continuous fog-softened hills beyond the original map boundaries.
  for(let layer=0;layer<2;layer++){
   const positions=[],indices=[],uvs=[],n=64;
   for(let i=0;i<=n;i++){
    const a=i*Math.PI*2/n,rad=90+layer*27+artNoise(Math.cos(a)*4+11,Math.sin(a)*4+35)*12;
    const height=6+layer*4+artNoise(Math.cos(a)*3.1+56,Math.sin(a)*3.1+19)*16;
    positions.push(Math.sin(a)*rad,-2,Math.cos(a)*rad,Math.sin(a)*(rad+7),height,Math.cos(a)*(rad+7),Math.sin(a)*(rad+22),-2,Math.cos(a)*(rad+22));
    uvs.push(i/n,0,i/n,.5,i/n,1);
    if(i){const b=i*3;indices.push(b-3,b,b-2,b,b+1,b-2,b-2,b+1,b-1,b+1,b+2,b-1)}
   }
   const mesh=new B.Mesh('distant continuous hills',this.scene),data=new B.VertexData(),norm=[];B.VertexData.ComputeNormals(positions,indices,norm);data.positions=positions;data.indices=indices;data.uvs=uvs;data.normals=norm;data.applyToMesh(mesh);mesh.material=this.m.leaf3;mesh.isPickable=false;
  }
  for(let i=0;i<78;i++){let x=rand(-78,78),z=rand(-73,73);if(Math.abs(x)<8||Math.abs(z)<5||HOUSES.some(h=>Math.abs(x-h[0])<h[2]/2+3&&Math.abs(z-h[1])<h[3]/2+3)||WALLS.some(o=>Math.abs(x-o.x)<o.w/2+2&&Math.abs(z-o.z)<o.d/2+2))continue;this.tree(x,z,rand(.72,1.2));}
  // A thin, fog-softened tree line well beyond the unchanged playable map.
  const savedSeed=seed;for(let i=0;i<26;i++){const side=i%4,along=-58+Math.floor(i/4)*19+artNoise(i*3,80)*8,far=66+artNoise(i*2,90)*11;const x=side<2?(side===0?-far:far):along,z=side<2?along:(side===2?-far:far);this.tree(x,z,.9+artNoise(i,92)*.44);}seed=savedSeed;
  // Field-edge posts, broken fences and stacked hay.
  for(let j=0;j<2;j++){let z=j?36:-36;for(let x=-56;x<-42;x+=3){this.box('stake',x,.63,z,.15,1.25,.15,'darkwood');this.box('rail',x+1.4,.75,z,2.8,.12,.13,'wood',false)}for(let x=42;x<56;x+=3){this.box('stake',x,.63,-z,.15,1.25,.15,'darkwood');this.box('rail',x+1.4,.75,-z,2.8,.12,.13,'wood',false)}}
  for(let i=0;i<120;i++){let x=rand(-55,55),z=rand(-49,49);if(Math.abs(x)<5||Math.abs(z)<4||WALLS.some(o=>Math.abs(x-o.x)<o.w/2+1&&Math.abs(z-o.z)<o.d/2+1))continue;let a=this.ball('field tuft',x,.10,z,rand(.2,.55),rand(.12,.36),rand(.17,.5),'leaf'+Math.floor(rand(0,4)),false);a.rotation.y=rand(0,6)}
  // Roadside telegraph poles (non-interactive scenery).
  let prev=null;for(let z=-42;z<=42;z+=21){let x=6.6;this.box('pole',x,2.35,z,.19,4.7,.19,'darkwood');this.box('crossarm',x,4.25,z,1.45,.15,.18,'wood');if(prev!==null){for(let off of [-.55,.55]){let l=B.MeshBuilder.CreateLines('wire',{points:[V(x+off,4.25,prev),V(x+off,3.85,(z+prev)/2),V(x+off,4.25,z)]},this.scene);l.color=C('#464b42');l.isPickable=false}}prev=z}
  for(let i=0;i<13;i++){let x=rand(-57,57),z=rand(-51,51);if(Math.abs(x)<6||Math.abs(z)<5||WALLS.some(o=>Math.abs(x-o.x)<o.w/2+3&&Math.abs(z-o.z)<o.d/2+3))continue;let a=this.ground('mud scarring',x,z,rand(1,4),rand(1,3),'earth',.014);a.rotation.y=rand(0,3)}
  // Weathered window recesses, wooden shutters and exposed beams.
  for(const [x,z,w,d,ruin] of HOUSES){
   if(!ruin){
    const front=z-d/2-.345;
    this.box('overdoor timbered infill',x,3.015,front,w*.24,.99,.063,'plaster',false);
    this.box('overdoor header',x,3.50,front-.04,w*.24,.12,.12,'darkwood',false);
    this.box('loft window',x,3.01,front-.05,.61,.65,.07,'window',false);
    this.box('loft lintel',x,3.36,front-.09,.76,.095,.10,'darkwood',false);
    this.box('loft mullion',x,3.01,front-.09,.045,.65,.06,'wood',false);
    this.box('loft sill',x,2.65,front-.09,.78,.09,.19,'darkwood',false);
    // Plaster gables cover the roof's triangular ends, with their own timber edges.
    for(const sign of [-1,1]){
     const zz=z+sign*(d/2+.48),p=[x-w*.48,3.63,zz,x+w*.48,3.63,zz,x,5.48,zz],idx=sign<0?[0,1,2]:[0,2,1],n=[];
     const g=new B.Mesh('plaster gable',this.scene),v=new B.VertexData();B.VertexData.ComputeNormals(p,idx,n);v.positions=p;v.indices=idx;v.normals=n;v.uvs=[0,0,1,0,.5,1];v.applyToMesh(g);g.material=this.m.plaster;g.isPickable=false;g.receiveShadows=true;
     this.box('gable upright',x,4.49,zz+sign*.028,.13,1.66,.105,'darkwood',false);
     this.box('gable sill beam',x,3.69,zz+sign*.03,w*.94,.12,.12,'darkwood',false);
    }
   }
   for(const side of [-1,1]){
    const u=x+side*w*.31,v=z-d/2-.31
    if(!ruin||side>0){
     if(!ruin){this.box('upper shutter window',u,2.95,v-.06,.69,.61,.065,'window',false);this.box('upper window sill',u,2.61,v-.09,.81,.085,.16,'darkwood',false);for(const f of [-1,1])this.box('upper shutter',u+f*.49,2.95,v-.09,.24,.61,.08,'darkwood',false);this.box('upper mullion',u,2.95,v-.10,.04,.61,.045,'wood',false);}
     const lit=!ruin&&artNoise(x+side*15,z+4)>.39;
     this.box('recess',u,1.65,v,1.06,1.37,.09,'window',false);
     if(lit){this.box('warm window panes',u,1.65,v-.052,.85,1.15,.018,'dim honey glass',false);this.lightWash(u,1.64,v-.064,2.7,2.9,true);}
     for(const xoff of [-.23,.23])this.box('small window divider',u+xoff,1.65,v-.082,.035,1.17,.035,'darkwood',false);
     for(const yy of [1.38,1.97])this.box('small window divider',u,yy,v-.082,.87,.035,.035,'darkwood',false);
     for(const f of [-1,1])this.box('shutter',u+f*.79,1.65,v-.04,.46,1.38,.11,'darkwood',false)
     this.box('mullion',u,1.65,v-.07,.07,1.37,.06,'wood',false)
     this.box('sill',u,.92,v-.07,1.26,.13,.28,'wall',false)
     this.box('crosspiece',u,1.83,v-.07,1.1,.08,.06,'wood',false)
    }
    if(!ruin&&side===1){
     const lx=u-.91,ly=2.35;
     this.box('lantern mount',lx,ly+.16,v-.02,.13,.12,.32,'metal',false);
     this.box('ochre lantern glass',lx,ly,v-.21,.16,.24,.16,'lamplight',false);
     for(const yy of [ly-.13,ly+.13])this.box('lantern iron cap',lx,yy,v-.21,.21,.045,.21,'metal',false);
     for(const dx of [-.085,.085])this.box('lantern iron upright',lx+dx,ly,v-.30,.018,.25,.018,'metal',false);
     this.lightWash(lx,ly-.28,v-.13,2.6,2.95,true);this.lightWash(lx,.049,v-1.05,3.5,3.0);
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
   const width=rand(.035,.1),height=rand(.12,.37),mat=rng()<.6?'leaf2':'straw',angle=rand(-.6,.6);
   this.grassTuft(x,z,width,height,mat,angle);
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
  // Weathered upper plaster and dark timber on a few intact rural houses.
  // Decorative veneers share the original walls, leaving collision geometry untouched.
  for(const [hx,hz,hw,hd,ruin] of HOUSES){
   if(ruin)continue;
   for(const o of WALLS){
    if(o.type!=='stone'||o.h<3||Math.abs(o.x-hx)>hw*.55||Math.abs(o.z-hz)>hd*.55)continue;
    const horizontal=o.w>o.d,sign=horizontal?Math.sign(o.z-hz||1):Math.sign(o.x-hx||1);
    const px=o.x+(horizontal?0:sign*(o.w/2+.014)),pz=o.z+(horizontal?sign*(o.d/2+.014):0);
    const width=horizontal?o.w:o.d;
    this.box('upper lime plaster',px,2.82,pz,horizontal?width:.035,1.28,horizontal?.035:width,'plaster',false);
    const bx=px+(horizontal?0:sign*.032),bz=pz+(horizontal?sign*.032:0);
    this.box('timber belt',bx,2.18,bz,horizontal?width:.07,.13,horizontal?.07:width,'darkwood',false);
    for(const u of [-width*.42,0,width*.42])this.box('upright timber',bx+(horizontal?u:0),2.82,bz+(horizontal?0:u),horizontal?.11:.07,1.28,horizontal?.07:.11,'darkwood',false);
    if(artNoise(hx*.15,hz*.15)>.32)for(const side of [-1,1]){
     const span=width*.38,len=Math.hypot(span,1.12),a=this.box('diagonal oak frame',bx+(horizontal?side*span*.5:0),2.82,bz+(horizontal?0:side*span*.5),.11,len,.09,'darkwood',false);
     if(horizontal)a.rotation.z=side*Math.atan2(span,1.12);else a.rotation.x=-side*Math.atan2(span,1.12);
    }
   }
  }
  // Small reflective-looking damp hollows at the edges, with no reflection pass.
  for(let k=0;k<22;k++){
   const z=-49+k*4.37,x=(k%2?1:-1)*(2.65+artNoise(k*.61,8)*1.35);
   if(Math.abs(z)<4||WALLS.some(o=>Math.abs(x-o.x)<o.w/2+.8&&Math.abs(z-o.z)<o.d/2+.8))continue;
   const p=[0,.037,0],ind=[],uv=[.5,.5],n=11;
   for(let i=0;i<n;i++){const a=i*Math.PI*2/n,r=.72+.28*artNoise(k+i*.6,14);p.push(Math.cos(a)*r*.52,.037,Math.sin(a)*r*.86);uv.push(.5+.5*Math.cos(a),.5+.5*Math.sin(a));ind.push(0,(i+1)%n+1,i+1)}
   const mesh=new B.Mesh('wet roadside hollow',this.scene),data=new B.VertexData(),norm=[];B.VertexData.ComputeNormals(p,ind,norm);data.positions=p;data.indices=ind;data.uvs=uv;data.normals=norm;data.applyToMesh(mesh);mesh.position.set(x,0,z);mesh.material=this.m['wet stone'];mesh.isPickable=false;mesh.receiveShadows=true;
  }
  // Project texture coordinates in world units, just as TCW keeps stone,
  // terrain and foliage grain at consistent scale across mesh shapes.
  const repeat={grass:5,earth:4,road:3.1,stone:2.7,wall:2.7,roof:3,'roof tile':3,curb:1.4,rubble:1.8,wood:2.5,darkwood:2.5,crate:2.5,sandbag:1.2,trunk:2,leaf0:2.5,leaf1:2.5,leaf2:2.5,leaf3:2.5,plaster:3.8,'wet stone':1.7};
  for(const mesh of this.scene.meshes){
   const unit=repeat[mesh.material?.name];if(!unit||/crown|hills|grass blades/.test(mesh.name))continue;
   const pos=mesh.getVerticesData(B.VertexBuffer.PositionKind),norm=mesh.getVerticesData(B.VertexBuffer.NormalKind);if(!pos||!norm)continue;
   const m=mesh.computeWorldMatrix(true),uv=[],colors=[],bake=['stone','wall','plaster','wood','darkwood','roof','roof tile','curb','crate','rubble'].includes(mesh.material?.name);
   for(let i=0;i<pos.length;i+=3){
    const p=B.Vector3.TransformCoordinates(V(pos[i],pos[i+1],pos[i+2]),m),n=B.Vector3.TransformNormal(V(norm[i],norm[i+1],norm[i+2]),m);
    const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
    if(ay>=ax&&ay>=az)uv.push(p.x/unit,p.z/unit);else if(ax>az)uv.push(p.z/unit,p.y/unit);else uv.push(p.x/unit,p.y/unit);
    if(bake){const shade=(.83+.17*clamp(p.y/.95,0,1))*(.90+.10*artNoise(p.x*.31+20,p.z*.27-15));colors.push(shade,shade,shade,1);}
   }
   mesh.setVerticesData(B.VertexBuffer.UVKind,uv);if(bake)mesh.setVerticesData(B.VertexBuffer.ColorKind,colors);
  }
  // Batch static scenery by material and caster flag for mobile-friendly draw counts.
  const groups=new Map(),renderList=this.shadow.getShadowMap().renderList||[];
  for(const mesh of [...this.scene.meshes]){if(!mesh.material||!(mesh instanceof B.Mesh)||mesh.name==='fields'||mesh.name==='main road'||mesh.name==='cross lane'||mesh.name.includes('yard')||mesh.name==='crossroads'||mesh.name==='mud scarring')continue;
   const cast=renderList.includes(mesh),key=mesh.material.name+':'+cast+':'+(mesh.bagId??'');if(!groups.has(key))groups.set(key,{meshes:[],cast});groups.get(key).meshes.push(mesh)}
  for(const {meshes,cast} of groups.values()){if(meshes.length<2)continue;for(let m of meshes)if(cast)this.shadow.removeShadowCaster(m);
   let mat=meshes[0].material,merged=B.Mesh.MergeMeshes(meshes,true,true,undefined,false,false);if(merged){if(meshes[0].bagId!=null)this.piles.set(meshes[0].bagId,merged);merged.material=mat;merged.isPickable=false;merged.receiveShadows=true;if(cast)this.shadow.addShadowCaster(merged)}}
  this.scene.meshes.forEach(x=>{if(x.material){if(this.mobile&&!/^(fields|main road|cross lane|yard|crossroads|mud scarring)/.test(x.name))x.receiveShadows=false;x.freezeWorldMatrix()}});
 }
 roof(x,z,w,d,y,h){let p=[-w/2,y,-d/2,w/2,y,-d/2,0,y+h,-d/2,-w/2,y,d/2,w/2,y,d/2,0,y+h,d/2],ind=[0,2,1,3,4,5,0,3,5,0,5,2,1,2,5,1,5,4,0,1,4,0,4,3];let mesh=new B.Mesh('pitched roof',this.scene);let v=new B.VertexData();v.positions=p;v.indices=ind;let normals=[];B.VertexData.ComputeNormals(p,ind,normals);v.normals=normals;v.uvs=[0,0,1,0,.5,1,0,1,1,1,.5,0];v.applyToMesh(mesh);mesh.position.x=x;mesh.position.z=z;mesh.convertToFlatShadedMesh();mesh.material=this.m.roof;mesh.receiveShadows=true;mesh.isPickable=false;this.shadow.addShadowCaster(mesh);return mesh;}
 grassTuft(x,z,w,h,mat,angle){
  const pos=[],idx=[],uv=[];
  for(let i=0;i<3;i++){
   const t=angle+i*2.399,dx=Math.cos(t),dz=Math.sin(t),sx=-dz,sz=dx,k=pos.length/3;
   pos.push(-sx*w*.42,0,-sz*w*.42,sx*w*.42,0,sz*w*.42,dx*w*.9,h*.62,dz*w*.9,dx*w*1.5,h,dz*w*1.5);
   uv.push(0,0,1,0,.5,.6,.5,1);idx.push(k,k+1,k+2,k,k+2,k+3,k+2,k+1,k+3);
  }
  const mesh=new B.Mesh('grass blades',this.scene),data=new B.VertexData(),norm=[];B.VertexData.ComputeNormals(pos,idx,norm);
  data.positions=pos;data.indices=idx;data.uvs=uv;data.normals=norm;data.applyToMesh(mesh);mesh.position.set(x,.012,z);mesh.material=this.m[mat];mesh.material.backFaceCulling=false;mesh.isPickable=false;mesh.receiveShadows=true;
 }
 tree(x,z,s){
  const h0=rand(4.1,7.6)*s;for(let i=0;i<24;i++)rng();
  const style=woodlandStyle(x,z),h=h0*style.height,needle=['fir','spruce','pine'].includes(style.kind);
  const crownBase=h*(style.kind==='pine'?.46:needle?.24:.38);
  const trunk=B.MeshBuilder.CreateCylinder('textured tree trunk',{height:h*.90,diameterTop:.095*s,diameterBottom:.38*s,tessellation:6},this.scene);
  trunk.position.set(x,h*.45,z);trunk.material=this.m.trunk;trunk.isPickable=false;trunk.receiveShadows=true;this.shadow.addShadowCaster(trunk);
  const geom=crownGeometry(style.kind),mesh=new B.Mesh('layered '+style.kind+' crown',this.scene),data=new B.VertexData(),norm=[];
  B.VertexData.ComputeNormals(geom.positions,geom.indices,norm);data.positions=geom.positions;data.indices=geom.indices;data.uvs=geom.uvs;data.normals=norm;data.applyToMesh(mesh);
  const broad=(needle?(style.kind==='pine'?1.95:1.24):1.92)*s*style.width;
  mesh.scaling.set(broad,h-crownBase,broad*(.93+.12*artNoise(x,z)));mesh.position.set(x,crownBase,z);mesh.rotation.y=style.angle;
  mesh.material=this.m[(needle?'leaf':'foliage')+style.tone];mesh.receiveShadows=true;mesh.isPickable=false;this.shadow.addShadowCaster(mesh);
  if(!needle){
   const core=new B.Mesh('inner irregular canopy',this.scene),cg=crownGeometry('oak'),cv=new B.VertexData(),cn=[];B.VertexData.ComputeNormals(cg.positions,cg.indices,cn);cv.positions=cg.positions;cv.indices=cg.indices;cv.normals=cn;cv.uvs=cg.uvs;cv.applyToMesh(core);core.scaling.set(broad*.54,(h-crownBase)*.76,broad*.55);core.position.set(x,crownBase+.22*(h-crownBase),z);core.rotation.y=style.angle;core.material=this.m['leaf'+style.tone];core.isPickable=false;
   for(let i=0;i<3;i++){const angle=style.angle+i*2.09;
    const branch=this.box('dark fork',x+Math.cos(angle)*.30*s,h*.54,z+Math.sin(angle)*.30*s,.115*s,1.8*s,.13*s,'trunk',false);
    branch.rotation.z=-Math.cos(angle)*.49;branch.rotation.x=Math.sin(angle)*.49;
   }
   for(let i=0;i<4;i++){
    const angle=style.angle+i*1.83+1.1,offset=broad*(.53+.18*artNoise(i+2,x+z));
    const lobe=new B.Mesh('secondary broadleaf crown',this.scene),v=new B.VertexData(),g=crownGeometry(i?'beech':'oak'),n=[];B.VertexData.ComputeNormals(g.positions,g.indices,n);v.positions=g.positions;v.indices=g.indices;v.uvs=g.uvs;v.normals=n;v.applyToMesh(lobe);
    lobe.scaling.set(broad*(.52+.12*artNoise(z,i)),(h-crownBase)*(.45+.18*artNoise(x,i)),broad*.54);lobe.position.set(x+Math.sin(angle)*offset,crownBase+h*(.09+.18*artNoise(x+z,i)),z+Math.cos(angle)*offset);lobe.rotation.y=angle;
    lobe.material=this.m['foliage'+((style.tone+i)%4)];lobe.isPickable=false;lobe.receiveShadows=true;this.shadow.addShadowCaster(lobe);
   }
  }
 }
 makeRain(){
  // One depth-tested batch, patterned after TCW's world-space drizzle.
  const count=this.mobile?240:420,wrap=(v,c,n)=>v+n*Math.round((c-v)/n);
  const drops=Array.from({length:count},(_,i)=>[artNoise(i*.71,217)*18,artNoise(i*.89,519)*10,artNoise(i*.77,711)*18,3.2+artNoise(i*.4,58)*1.6,.07+artNoise(i*.57,65)*.07]);
  const mesh=B.MeshBuilder.CreateLineSystem('fine autumn drizzle',{lines:drops.map(()=>[V(0,0,0),V(0,0,0)]),updatable:true,useVertexAlpha:true},this.scene);
  mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.color=C('#bbc8dd');mesh.alpha=.13;const data=new Float32Array(count*6);
  const roofs=HOUSES.filter(h=>!h[4]);const dry=(x,y,z)=>y<4&&roofs.some(h=>Math.abs(x-h[0])<h[2]/2+.3&&Math.abs(z-h[1])<h[3]/2+.3);
  let last=-1;
  this.stepWeather=(time,player)=>{
   if(time>=last&&time-last<(this.mobile?.05:.033))return;last=time;
   const eye=this.camera.position,sheltered=player&&dry(player.x,1.4,player.z);
   if(mesh.isEnabled()===!!sheltered)mesh.setEnabled(!sheltered);if(sheltered)return;
   let j=0;for(const p of drops){const x=wrap(p[0],eye.x,18),z=wrap(p[2],eye.z,18),y=wrap(p[1]-time*p[3],eye.y,10);const hidden=dry(x,y,z)||Math.hypot(x-eye.x,z-eye.z)<.9;data[j++]=x;data[j++]=y;data[j++]=z;data[j++]=hidden?x:x+.018;data[j++]=hidden?y:y+p[4];data[j++]=z;}
   mesh.updateVerticesData(B.VertexBuffer.PositionKind,data,false);
  };
 }
 soldier(id,team,classId){
  const w=equipment({team,classId});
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
  const jacket=form(body,coat,[[-.32,.169,.105],[-.30,.185,.112],[-.19,.177,.105],[-.13,.177,.105],[-.045,.184,.112],[.08,.208,.121],[.17,.221,.119],[.235,.198,.106],[.279,.117,.082],[.302,.071,.065]],12)
  form(body,coat,[[.244,.098,.091],[.30,.085,.075],[.32,.072,.064]])
  // Subtle lapels, placket and pockets give the torso a tailored outline.
  box(body,0,-.015,.119,.018,.37,.015,'strap');for(const yy of [-.09,.02,.13])box(body,0,yy,.129,.018,.018,.009,'metal');
  for(const sign of [-1,1]){const lapel=box(body,sign*.065,.23,.091,.074,.13,.035,coat);lapel.rotation.z=sign*.33;box(body,sign*.104,.055,.123,.103,.13,.022,coat);box(body,sign*.104,.11,.138,.108,.026,.011,'flap');}
  const kit=node(body,0,0,0);kit.scaling.set(.87,.90,.85);
  form(kit,'strap',[[-.20,.212,.144],[-.143,.209,.142]])
  form(kit,'canvas',[[-.075,.135,.054,-.19],[-.055,.171,.091,-.199],[.14,.172,.087,-.201],[.20,.158,.070,-.192],[.22,.112,.052,-.18]],10)
  form(kit,'flap',[[.075,.164,.091,-.205],[.10,.176,.099,-.205],[.18,.173,.093,-.201],[.214,.154,.067,-.19]],10)
  // Flat squared canvas knapsack, rolled top and separate lower pockets.
  for(const side of [-1,1]){
   box(kit,side*.115,.136,-.306,.026,.145,.012,'strap')
   box(kit,side*.115,.090,-.315,.032,.028,.010,'metal')
   form(kit,'canvas',[[-.071,.054,.037,-.30,side*.098],[-.055,.072,.057,-.30,side*.098],[.037,.071,.056,-.30,side*.098],[.045,.052,.039,-.30,side*.098]],8)
   box(kit,side*.098,.034,-.352,.136,.03,.014,'flap')
   box(kit,side*.172,.049,.132,.034,.41,.025,'strap').rotation.z=side*.12
   box(kit,side*.119,.095,.158,.116,.1,.019,'flap')
  }
  if(w.kind==='compact'){for(const side of [-1,1])for(let k=0;k<3;k++)box(kit,side*(.085+k*.047),-.14,.163,.039,.22,.056,'canvas');}
  if(w.scope){box(kit,.10,.025,.17,.11,.135,.06,'canvas');tube(kit,-.23,-.075,-.21,.30,.075,.075,'canvas');}
  if(team){tube(kit,-.175,-.06,-.29,.31,.084,.084,'metal');box(kit,0,-.13,.157,.08,.058,.027,'metal');}
  for(const y of [.092,.213])box(kit,0,y,-.306,.265,.007,.009,'strap')
  box(kit,0,.111,-.315,.025,.19,.013,'strap')
  box(kit,0,.10,-.322,.039,.029,.009,'metal')
  tube(kit,0,-.075,-.294,.40,.026,.029,'darkwood').rotation.z=.09
  for(let side of [-1,1]){
   box(kit,side*.139,.025,-.159,.033,.355,.018,'strap').rotation.z=-side*.22
   for(let k=0;k<2;k++){const x=side*(.166+k*.072),z=-.138+k*.084
    box(kit,x,-.177,z,.085,.117,.092,'canvas')
    box(kit,x,-.151,z-.046,.087,.049,.014,'flap')
    box(kit,x,-.161,z-.057,.016,.018,.01,'metal')}
  }
  form(kit,'flap',[[-.436,.04,.03,-.151,.21],[-.411,.093,.058,-.151,.21],[-.285,.088,.056,-.151,.21],[-.25,.044,.033,-.151,.21],[-.246,0,0,-.151,.21]])
  box(kit,.21,-.281,-.206,.072,.020,.013,'strap')
  tube(kit,.21,-.235,-.151,.044,.051,.051,'metal')
  const variant=[...String(id)].reduce((n,c)=>(n+c.charCodeAt(0))%3,0);
  const face=faceGeometry(variant),fm=new B.Mesh('human facial anatomy',this.scene),fd=new B.VertexData(),fn=[];
  B.VertexData.ComputeNormals(face.positions,face.indices,fn);fd.positions=face.positions;fd.indices=face.indices;fd.normals=fn;fd.uvs=face.uvs;fd.applyToMesh(fm);fm.parent=head;fm.material=this.m['face'+variant];fm.isPickable=false;
  form(head,'skin',[[-.222,.048,.049,-.01],[-.178,.056,.055,-.005],[-.122,.055,.052,-.002]],10);
  form(head,'darkwood',[[-.081,.069,.044,-.042],[.006,.090,.066,-.032],[.078,.094,.070,-.029]],12);
  for(const side of [-1,1]){
   const ear=node(head,side*.090,-.035,-.008);ear.scaling.set(.43,1,.74);
   form(ear,'skin',[[-.032,.014,.019],[-.015,.023,.027],[.020,.023,.023],[.032,.012,.013]],8);
   box(head,side*.083,-.038,.041,.008,.132,.014,'strap').rotation.x=-.42;
  }
  // Two restrained helmet profiles; compact adult proportions, not oversized shells.
  form(head,hat,team?[[-.029,.106,.127],[.001,.125,.144],[.029,.123,.141],[.065,.115,.130],[.119,.104,.115],[.151,.075,.087],[.169,.027,.032],[.175,0,0]]:[[.004,.110,.124],[.016,.126,.145],[.031,.128,.145],[.054,.120,.137],[.103,.113,.126],[.145,.087,.101],[.171,.048,.056],[.179,0,0]],16);
  form(head,'strap',[[.034,.121,.139],[.039,.120,.138]],16);
  box(head,.039,.075,-.119,.014,.015,.004,'canvas').rotation.z=.785;
  // Tapered low-poly wooden prop, with a dark finish instead of square blocks.
  // Purely visual geometry; no change to the game's simulation.
  // Original stylised props using the familiar silhouettes of the period.
  const stock=node(gun,0,0,0);stock.rotation.x=Math.PI/2;
  let front=1.03,grip=.40,action=null;
  if(w.kind==='compact'){
   front=w.id==='mp40'?.60:.70;grip=.28;
   if(w.id==='thompson'){
    form(stock,'rifle',[[-.25,.041,.061],[-.14,.041,.060],[-.03,.027,.033],[.02,.023,.028]],8);
    box(gun,0,-.025,.32,.069,.085,.19,'rifle');
   }else{
    for(const x of [-.037,.037])box(gun,x,.025,-.125,.018,.021,.29,'metal');
    box(gun,0,.025,-.267,.09,.067,.026,'metal');
   }
   box(gun,0,.025,.15,.065,.08,.37,'metal');
   box(gun,0,-.07,.085,.048,.13,.06,w.id==='thompson'?'rifle':'metal').rotation.x=-.25;
   box(gun,0,-.12,.23,.048,.23,.072,'metal').rotation.x=.05;
   tube(stock,0,(front+.30)/2,-.027,front-.30,.024,.03,'metal');
  }else{
   form(stock,'rifle',[[-.235,.040,.064,.018],[-.216,.043,.066,.018],[-.12,.031,.047,.012],[-.018,.023,.031,.004],[.075,.027,.038,0],[.18,.032,.044,0],[.38,.030,.038,-.005],[.55,.024,.028,-.009],[.64,.020,.020,-.014]],8);
   form(stock,'metal',[[-.24,.041,.064,.018],[-.23,.042,.065,.018]],8);
   tube(stock,0,.715,-.027,.555,.023,.027,'metal',8);
   form(stock,'metal',[[.06,.029,.029,-.020],[.19,.029,.030,-.020],[.22,.026,.026,-.020]],8);
   box(gun,0,.047,.29,.024,.018,.57,'metal');
   if(w.kind==='bolt'){
    box(gun,.031,.032,.17,.046,.027,.11,'metal');
    box(gun,0,.043,.50,.055,.028,.12,'darkwood');
   }else box(gun,0,-.04,.14,.034,.052,.074,'metal');
   if(w.scope){
    tube(stock,0,.20,-.098,.34,.044,.044,'metal',8);
    tube(stock,0,.035,-.098,.077,.068,.068,'metal',8);
    tube(stock,0,.365,-.098,.075,.067,.067,'metal',8);
    box(gun,0,.068,.16,.043,.066,.12,'metal');
   }
  }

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
    form(hand,'skin',[[-.051,.025,.020],[-.026,.033,.027],[.016,.032,.025],[.052,.020,.018],[.062,.008,.008]],10);
    const thumb=node(hand,.028,.006,.015);thumb.rotation.z=-.42;form(thumb,'skin',[[-.025,.012,.012],[.005,.013,.012],[.027,.007,.007]],6);
    hands.push(hand);
   }else{
    const shoe=node(root,0,0,0);
    form(shoe,'boot',[[-.071,.059,.124,.038],[-.057,.064,.128,.040],[-.020,.064,.123,.039],[.025,.058,.102,.032],[.055,.049,.075,.012],[.101,.047,.052,0]],10);
    form(shoe,'darkwood',[[-.075,.058,.124,.038],[-.062,.064,.128,.040]],10);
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
  head.scaling.set(.96,.94,.96);body.scaling.y=.96;
  if(this.mobile){
   if(!this.m.contact){let m=this.mat('contact','#171915');m.alpha=.39;m.disableLighting=true}
   const disk=B.MeshBuilder.CreateDisc('contact',{radius:.38,tessellation:10,sideOrientation:B.Mesh.DOUBLESIDE},this.scene)
   disk.parent=root;disk.position.y=.049;disk.rotation.x=Math.PI/2;disk.scaling.y=1.36;disk.material=this.m.contact;disk.isPickable=false
  }
  const grenade=node(root,0,0,0);
  const shell=this.ball('held game grenade',0,0,0,.085,.12,.085,'helm0',false);shell.parent=grenade;
  const cap=box(grenade,0,.064,0,.040,.025,.043,'metal');grenade.setEnabled(false);
  const medical=node(root,0,0,0);
  box(medical,0,0,0,.25,.17,.12,'canvas');
  box(medical,0,.06,0,.26,.03,.13,'metal');
  medical.setEnabled(false);
  const ch={root,body,head,gun,grenade,medical,boots,hands,garments,links,team,w,front,grip,phase:0,pace:0,duck:0,kick:0,weight:0,load:0}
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
  if(!q.alive)return;
  dt=clamp(dt,.001,.16);
  const c=this.characters.get(q.id)||this.soldier(q.id,q.team,q.classId),root=c.root;
  const blend=s=>1-Math.exp(-s*dt),f=local?1:blend(16);
  if(!c.init||Math.hypot(q.x-root.position.x,q.z-root.position.z)>3){
   root.position.set(q.x,q.y||0,q.z);root.rotation.y=q.yaw;c.init=true;c.j=null;c.motion={};c.gait={phase:0,stride:0};c.speed=0;c.pace=0;c.travelYaw=q.yaw;c.lastVX=0;c.lastVZ=0;
  }
  if((q.car!=null)!==!!c.riding){c.riding=q.car!=null;c.transfer=.32}
  c.transfer=Math.max(0,(c.transfer||0)-dt);
  const follow=c.transfer?blend(10):q.car!=null?1:f;
  const dx=(q.x-root.position.x)*follow,dz=(q.z-root.position.z)*follow,dist=Math.hypot(dx,dz);
  root.position.x+=dx;root.position.z+=dz;root.position.y+=((q.y||0)-root.position.y)*(local?1:blend(22));
  // Match The Coming World's smooth gait envelope and independent heading.
  const velocity=Number.isFinite(q.vx)&&Number.isFinite(q.vz)?Math.hypot(q.vx,q.vz):dist/dt;
  const priorSpeed=c.speed||0,rawSpeed=q.car!=null?0:Math.min(SPRINT_SPEED*1.12,velocity);
  const trip=stumblePose(q.tripLeft>0&&!q.wounded?(Number.isFinite(q.visualClock)&&q.tripUntil?Math.max(0,q.tripUntil-q.visualClock):q.tripLeft):0);
  const speed=c.speed=blendPose(priorSpeed,rawSpeed,dt,18,18);
  const stop=c.motion.stop??(c.motion.stop={x:0,v:0,latch:false,peak:0});
  stop.peak=Math.max(rawSpeed,stop.peak*Math.exp(-dt*1.25));
  if(stop.peak>5.1&&rawSpeed<5.2&&priorSpeed>rawSpeed+.15&&!stop.latch){stop.x=Math.min(1,stop.x+.49);stop.v=Math.min(15,stop.v+10);stop.latch=true}
  if(rawSpeed>5.5&&q.moving!==false)stop.latch=false;
  [stop.x,stop.v]=spring(stop.x,stop.v,0,dt,14,.53);const brake=clamp(stop.x,-.19,1);
  c.duck=blendPose(c.duck,Number(!!q.crouch)*(1-clamp(q.coverRise||0,0,1)),dt,11,8);
  c.ready=Math.max(0,(c.ready||0)-dt);
  // Only explicit actions interrupt this visual locomotion silhouette.
  // Automatic readiness remains available as the character slows down.
  const lowDash=!!q.crouch&&speed>2.9&&!q.aim&&!q.reloadUntil&&c.ready<=0;
  c.weight=blendPose(c.weight,Number(!q.tripLeft&&(!!q.aim||(!lowDash&&!!q.visualReady)||c.ready>0)),dt,14,9);
  c.load=blendPose(c.load,Number(!!q.reloadUntil),dt,12,9);
  if(q.reloadUntil){
   if(c.reloadToken!==q.reloadUntil){c.reloadToken=q.reloadUntil;c.reloadProgress=0}
   c.reloadProgress=Number.isFinite(q.visualClock)?clamp(1-(q.reloadUntil-q.visualClock)/c.w.reload,0,1):clamp(c.reloadProgress+dt/c.w.reload,0,1);
  }else{c.reloadToken=0;c.reloadProgress=0}
  const cycle=q.cycleUntil&&q.visualClock<q.cycleUntil?Math.max(0,1-(q.cycleUntil-q.visualClock)/c.w.interval):0;
  const loading=q.reloadUntil?reloadPose(c.reloadProgress,c.w.kind):{lower:0,free:0,turn:0,inspect:0};
  const cycleMotion=cycle?Math.sin(Math.PI*cycle)**2:0;

  if(velocity>.10)c.travelYaw=Number.isFinite(q.vx)&&Number.isFinite(q.vz)?Math.atan2(q.vx,q.vz):Math.atan2(dx,dz);
  // When relaxed, turn the character toward travel, like The Coming World.
  // Ready/aim animations turn back toward the camera; inputs and camera stay untouched.
  if(c.transfer)root.position.y=(q.y||0)+.22*Math.sin(c.transfer*Math.PI/.32);
  const active=q.car!=null||!!q.aim||(!lowDash&&!!q.visualReady)||c.ready>0||c.load>.2;
  const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const desired=q.tripLeft>0?q.tripYaw:(speed>.12&&!active)?c.travelYaw:q.yaw;
  root.rotation.y+=angleDiff(desired,root.rotation.y)*blend(active?18:12);
  const direction=angleDiff(c.travelYaw,root.rotation.y);
  const reverse=active&&Math.cos(direction)<-.35;
  const lateral=active?clamp(Math.sin(direction),-1,1):0;
  const lowRun=c.lowRun=blendPose(c.lowRun||0,c.duck*clamp((speed-2.05)/(CROUCH_RUN_SPEED-2.05),0,1),dt,12,10);
  const paceTarget=clamp((speed-2.25)/2.35,0,1)*(1-c.duck+.92*lowRun)*(reverse?0:1);
  c.pace+=clamp(paceTarget-c.pace,-dt*3.2,dt*2.1); // original TCW pace slew
  // FF has a faster maximum sprint. At speeds through TCW's range the gait is exact.
  const fast=clamp((speed-4.6)/(SPRINT_SPEED-4.6),0,1),cadence=1-.095*fast;
  const vertical=q.vy||0,airborne=q.y>.018||vertical>.1;
  const air=airborne?clamp((q.y||0)/.23+Math.max(0,vertical)*.16,0,1):0;
  const airPose=c.airPose=blendPose(c.airPose||0,air,dt,23,13);
  const gait=comingWorldGait(c.gait,Math.min(1,speed/2.25)*(1-airPose),c.pace,dt,reverse,cadence,fast);
  const landing=c.motion.landing??(c.motion.landing={x:0,v:0,air:false});
  if(landing.air&&!airborne){landing.x=.22+.055*clamp(-landing.vy,0,4.8);landing.v=2.1+Math.abs(landing.vy||0)*.2}
  landing.air=airborne;landing.vy=vertical;
  [landing.x,landing.v]=spring(landing.x,landing.v,0,dt,18,.64);
  const land=clamp(landing.x,-.08,.55);
  const tuck=airPose*(.42+.58*clamp(vertical/4,0,1));
  c.phase=c.gait.phase;
  const d=c.duck,w=gait.stride,carry=1-c.weight;
  const shock=c.motion.shock??(c.motion.shock={x:0,v:0});
  [shock.x,shock.v]=spring(shock.x,shock.v,0,dt,21,.67);
  const recoil=clamp(shock.x,-.24,1.25);
  const hit=c.motion.hit??(c.motion.hit={x:0,v:0,dx:0,dz:0});
  [hit.x,hit.v]=spring(hit.x,hit.v,0,dt,15,.62);
  const flinch=clamp(hit.x,-.25,1.35),localHitX=hit.dx*Math.cos(root.rotation.y)-hit.dz*Math.sin(root.rotation.y),localHitZ=hit.dx*Math.sin(root.rotation.y)+hit.dz*Math.cos(root.rotation.y);
  const actualVX=dist>.001?Math.sin(c.travelYaw)*speed:0,actualVZ=dist>.001?Math.cos(c.travelYaw)*speed:0;
  const ax=clamp((actualVX-c.lastVX)/dt,-14,14),az=clamp((actualVZ-c.lastVZ)/dt,-14,14);c.lastVX=actualVX;c.lastVZ=actualVZ;
  const localAX=ax*Math.cos(root.rotation.y)-az*Math.sin(root.rotation.y),localAZ=ax*Math.sin(root.rotation.y)+az*Math.cos(root.rotation.y);

  const springTo=(name,target,omega=24,damping=.84)=>{
   const m=c.motion[name]??(c.motion[name]={x:target,v:0});
   [m.x,m.v]=spring(m.x,m.v,target,dt,omega,damping);return m.x;
  };
  const breath=Math.sin((c.breath=(c.breath||0)+dt*1.48))*(1-w);
  const low=crouchGait(c.gait.phase,gait.stride*(1-airPose),lowRun),lowBlend=d*(1-airPose);
  const body={...gait.body};
  for(const key of ['x','y','z','pitch','yaw','roll'])body[key]+=(low.body[key]-body[key])*lowBlend;
  // Shift weight above the supporting boot. Shoulder rotation trails the hips.
  const loadStep=Math.cos(c.gait.phase)*gait.stride*(1-airPose);
  const moving=clamp(speed/2,0,1)*(1-airPose);
  const patrol=moving*(1-lowBlend)*(1-c.pace)*(1-brake*.4);
  const rush=moving*c.pace*(1-lowBlend);
  const shoulderLag=springTo('shoulderLag',Math.sin(c.gait.phase)*moving,19,.82);
  body.x-=(.024-.012*c.pace)*loadStep;
  body.pitch+=.105*patrol+.085*rush+.08*moving*lowBlend*(1-lowRun);
  body.roll+=loadStep*.024;
  body.y-=.025*patrol+.032*rush;
  body.yaw+=.042*shoulderLag*(1-.75*c.weight);
  const cover=c.coverBlend=blendPose(c.coverBlend||0,clamp(q.coverDepth||0,0,1)*d,dt,18,16);
  const nx=(q.coverNX||0)*Math.cos(root.rotation.y)-(q.coverNZ||0)*Math.sin(root.rotation.y);
  const nz=(q.coverNX||0)*Math.sin(root.rotation.y)+(q.coverNZ||0)*Math.cos(root.rotation.y);
  // Fit the low pose inside the avatar's existing footprint. No root teleport.
  const bodyOffset=cover*(.10+.19*Math.max(0,-nz));
  body.x+=nx*bodyOffset;body.z+=nz*bodyOffset;
  body.y+=(.275-body.y)*cover;body.pitch+=(1.03-body.pitch)*cover;
  body.roll*=1-cover*.70;body.yaw*=1-cover*.70;
  // Secondary inertia belongs to the upper body, leaving the TCW foot cycle intact.
  const leanZ=springTo('accelerationLean',clamp(localAZ*.011,-.14,.14),15,.64);
  const leanX=springTo('turnLean',clamp(-localAX*.010,-.13,.13),15,.64);
  const brace=c.weight*(1-.43*w)*(1-.50*d)*(1-.8*loading.lower);
  const roll=body.roll+leanX+.19*localHitX*flinch+.045*recoil;
  const twist=body.yaw+.17*brace+.13*localHitX*flinch-.12*loading.turn;

  // The TCW gait remains the source; FF visual limbs use a slightly longer adult silhouette.
  // FF boots have a slightly different sole thickness (+.011m), and crouch is an additive pose.
  const L=.385,bodyPitch=body.pitch+.125*brace+leanZ-.14*recoil+.23*localHitZ*flinch+.20*brake+.11*loading.inspect+.16*tuck+.18*land;
  const halfCrouch=.32*brace+.16*Math.max(0,flinch)+.10*Math.max(0,recoil)+.23*Math.max(0,brake)+.30*tuck+.38*Math.max(0,land);
  const pelvis=V(body.x+.22*clamp(q.coverLean||0,-1,1)+.09*localHitX*flinch+.027*leanX,body.y+.011+.034*(1-lowBlend*.45)*(1-cover*.65)-.77*(1-Math.cos(halfCrouch))-.018*flinch,(body.z||0)+.018*brace-.08*d-.058*recoil+.11*localHitZ*flinch+.052*brake);
  const bodyQ=B.Quaternion.RotationYawPitchRoll(twist,bodyPitch,roll);
  const rotate=(v,q)=>{const m=B.Matrix.Identity();q.toRotationMatrix(m);return B.Vector3.TransformNormal(v,m)};
  const axisX=B.Axis.X,legQ=(t)=>B.Quaternion.RotationAxis(axisX,t);
  const j=[null,null,pelvis.clone()],feet=[];
  for(let i=0;i<2;i++){
   const sign=i?1:-1,b=9+i*3,g=gait.legs[i];
   const hipAngle=g.hip*(1-airPose)-halfCrouch-.3*tuck+sign*.14*tuck-.10*brace+sign*.12*brace,kneeAngle=g.knee*(1-airPose)+2*halfCrouch+.21*tuck;
   const hip=pelvis.add(rotate(V(sign*(.112+.022*d+.036*brace),-.06,sign*.018*brace),bodyQ));
   const q1=bodyQ.multiply(legQ(hipAngle)),q2=q1.multiply(legQ(kneeAngle));
   let kneeVec=rotate(V(0,-L,0),q1),ankleVec=rotate(V(0,-L,0),q2);
   // Only the raised/aimed strafe needs an adaptation: turn the swing plane
   // toward travel while preserving the source's limb angles and lengths.
   const sideways=B.Quaternion.RotationAxis(B.Axis.Y,Math.asin(lateral)*.72);
   if(Math.abs(lateral)>.01){kneeVec=rotate(kneeVec,sideways);ankleVec=rotate(ankleVec,sideways)}
   j[b]=hip;j[b+1]=hip.add(kneeVec);j[b+2]=j[b+1].add(ankleVec);
   let boot=q2.multiply(legQ(g.boot-halfCrouch));
   if(lowBlend>.001){
    const step=low.feet[i],swing=rotate(V(0,0,step.z),sideways);
    const ankleTarget=V(sign*(.134+.025*brace)+swing.x,step.y,-.055+swing.z);
    const coverFoot=V(pelvis.x+sign*.15,.075,pelvis.z+(i?.10:-.025));
    ankleTarget.copyFrom(B.Vector3.Lerp(ankleTarget,coverFoot,cover));
    let ankle=B.Vector3.Lerp(j[b+2],ankleTarget,lowBlend);
    const reach=ankle.subtract(hip),length=reach.length();
    if(length>2*L-.002)ankle=hip.add(reach.scale((2*L-.002)/length));
    const hint=B.Vector3.Lerp(j[b+1],hip.add(rotate(V(0,-.14,.36),sideways)),lowBlend);
    const mid=twoBoneMid(hip,ankle,hint,L,L);
    j[b+1]=V(mid.x,mid.y,mid.z);j[b+2]=ankle;
    const lowBoot=B.Quaternion.RotationYawPitchRoll(Math.asin(lateral)*.72,step.boot*(1-cover),0);
    boot=B.Quaternion.Slerp(boot,lowBoot,lowBlend);
   }
   feet.push(boot);
  }
  // The source's boot contact is maintained with a small common floor offset,
  // not independent stretching of ankles. This also accommodates the deeper FF crouch.
  let sole=Infinity;
  for(let i=0;i<2;i++){
   const ankle=j[11+i*3],boot=feet[i];
   for(const z of [-.075,.18])sole=Math.min(sole,ankle.y+rotate(V(0,-.075,z),boot).y);
  }
  const groundShift=clamp(-sole,-.085*(1-lowBlend),.14)*(1-.72*airPose);
  pelvis.y+=groundShift;j[2].y+=groundShift;for(let i=9;i<15;i++)j[i].y+=groundShift;
  // Stabilise the support boot in world space and bend the knee to meet it.
  c.plants??=[null,null];
  for(let i=0;i<2;i++){
   const k=9+i*3,ankle=j[k+2],hip=j[k];
   const sy=Math.sin(root.rotation.y),cy=Math.cos(root.rotation.y);
   if(ankle.y>.124||!moving||airPose>.05||q.wounded||trip.weight>.01||cover>.1){c.plants[i]=null;continue}
   const lock=c.plants[i]??={x:root.position.x+cy*ankle.x+sy*ankle.z,z:root.position.z-sy*ankle.x+cy*ankle.z};
   const ax=lock.x-root.position.x,az=lock.z-root.position.z;
   const ex=cy*ax-sy*az-ankle.x,ez=sy*ax+cy*az-ankle.z;
   if(Math.hypot(ex,ez)>.20){c.plants[i]=null;continue}
   const factor=clamp((.124-ankle.y)/.044,0,1);
   const foot=V(ankle.x+ex*factor,ankle.y,ankle.z+ez*factor);
   if(foot.subtract(hip).length()<2*L){
    const knee=twoBoneMid(hip,foot,j[k+1],L,L);
    j[k+1]=V(knee.x,knee.y,knee.z);j[k+2]=foot;
   }
  }
  // Articulated upper-body side bend; the lower body and boot targets stay put.
  const sideLean=clamp(q.coverLean||0,-1,1);let upperQ=bodyQ.multiply(B.Quaternion.RotationAxis(B.Axis.Z,-.66*sideLean));
  const spine=pelvis.add(V(.10*sideLean,.055*Math.abs(sideLean),0));
  j[1]=spine.add(rotate(V(0,.447,0),upperQ));
  j[0]=spine.add(rotate(V(.055*brace,.615-.044*brace+.009*breath,.005+.025*brace),upperQ));
  // Preserve the continuous FF uniforms and two-handed carried prop.
  const armAngles=gait.arms.map((v,i)=>v+(low.arms[i]-v)*lowBlend);
  const grenadeSlot=q.slot==='grenade';c.throwPose=blendPose(c.throwPose||0,Number(grenadeSlot),dt,15,13);c.throwMotion=Math.max(0,(c.throwMotion||0)-dt);const charge=clamp(q.throwCharge||0,0,1),throwArc=c.throwMotion>0?Math.sin(Math.PI*.5*clamp(c.throwMotion/.53,0,1)):0;
  const gun=c.gun,armSwing=(armAngles[1]-armAngles[0])*.5;
  const carryLag=springTo('lowCarry',lowRun*armSwing,19,.76);
  const propPos=spine.add(rotate(V(.19*(1-.65*Math.abs(sideLean))+.10*carry+.024*armSwing*carry,.457-.28*carry-.19*loading.lower+.009*breath-.04*brake,.12-.075*carry+.045*carryLag*carry),upperQ));
  const cradle=carry*(1-c.load)*(1-cover);
  propPos.y+=cradle*(.072*patrol+.116*rush+.018*shoulderLag+.09*tuck-.045*land);
  propPos.z+=.046*cradle*moving;
  propPos.z-=.16*recoil;propPos.y+=.04*cycleMotion;propPos.y+=.095*cover-.035*recoil;propPos.x+=.05*localHitX*flinch;gun.position.copyFrom(propPos);
  const propTilt=springTo('propTilt',-q.pitch*c.weight+.38*carry-.21*cradle*rush+.60*loading.lower+.035*armSwing*carry+.08*brake);
  const propYaw=springTo('propYaw',-.10-.78*carry-.34*loading.turn+.075*armSwing*carry+body.yaw*.33);
  const propRoll=springTo('propRoll',-.24*carry+.065*armSwing*carry+ .26*loading.turn+body.roll*.55);
  const ordinaryPropPitch=propTilt-.31*recoil+bodyPitch*carry*.45+.06*localHitZ*flinch+.14*tuck*carry+.10*land;
  // Keep the decorative carried prop clear of the floor in the lowered pose.
  const tuckedPropPitch=.055+.04*loading.lower-.10*recoil;
  gun.rotation.set(ordinaryPropPitch+(tuckedPropPitch-ordinaryPropPitch)*cover,propYaw+.065*flinch*localHitX,propRoll+.12*flinch*localHitX-.22*sideLean);
  const propRotation=B.Matrix.RotationYawPitchRoll(gun.rotation.y,gun.rotation.x,gun.rotation.z);
  const shoulders=[-1,1].map(sign=>spine.add(rotate(V(sign*.190,.433,0),upperQ)));
  const grips=[-1,1].map((sign,i)=>B.Vector3.TransformCoordinates(V(sign*.035,-.028,i?.115:c.grip),propRotation));

  // Keep both hands attached within their own anatomical reach. The entire
  // decorative prop moves by the minimum correction, never the gameplay aim.
  for(let pass=0;pass<4;pass++)for(let i=0;i<2;i++){
   if(i===0&&loading.free>.5||i===1&&cycleMotion>.4)continue;
   const diff=gun.position.add(grips[i]).subtract(shoulders[i]),len=diff.length();
   if(len>.602)gun.position.subtractInPlace(diff.scale((len-.602)/len));
  }
  for(let i=0;i<2;i++){
   const sign=i?1:-1,b=3+i*3;
   j[b]=shoulders[i];j[b+2]=gun.position.add(grips[i]);
   if(i===1&&cycleMotion>0)j[b+2]=B.Vector3.Lerp(j[b+2],gun.position.add(B.Vector3.TransformCoordinates(V(.08,.09,.19),propRotation)),cycleMotion);
   if(i===0&&loading.free>0){
    const pocket=spine.add(rotate(V(-.19,.035,.10+.08*loading.inspect),upperQ));
    j[b+2]=B.Vector3.Lerp(j[b+2],pocket,loading.free);
   }
   if(c.throwPose>.001){
    const target=i?spine.add(rotate(V(.25+.12*charge,.22+.30*charge+.06*throwArc,.19-.29*charge+.36*throwArc),upperQ)):spine.add(rotate(V(-.23,.13+.05*charge,.12),upperQ));
    j[b+2]=B.Vector3.Lerp(j[b+2],target,c.throwPose);
   }
   const reach=j[b+2].subtract(j[b]),reachLen=reach.length();if(reachLen>.602)j[b+2]=j[b].add(reach.scale(.602/reachLen));

   const hint=spine.add(rotate(V(sign*(.25+.055*brace),.14+.075*c.weight,i?-.075:.16),upperQ.multiply(legQ(armAngles[i]*.22*carry))));
   const m=twoBoneMid(j[b],j[b+2],hint,.31,.295);j[b+1]=V(m.x,m.y,m.z);
  }
  const kit=q.slot==='kit'&&!q.wounded;
  if(kit){
   const h=q.healing?.21+.04*Math.sin((q.visualClock||0)*9):.08;
   for(const side of [-1,1]){
    const k=side<0?3:6;
    j[k+2]=pelvis.add(V(side*.14,.19-h,.39));
    j[k+1]=pelvis.add(V(side*.28,.19,.14));
   }
  }
  if(trip.weight>.001){
   // A short animated trip, not a corpse: drop onto one knee and an
   // outstretched hand, settle, then actively push up into the gait.
   const side=q.tripSide||1,up=trip.recover,k=trip.weight;
   const t=trip.brace;
   const hip=V(.085*side,.24+.30*up,-.07-.03*up);
   const chest=hip.add(V(-.06*side,.15+.22*up,.40-.16*up));
   const head=hip.add(V(-.085*side,.25+.29*up,.50-.31*up));
   const low=[head,chest,hip];
   for(let i=0;i<2;i++){
    const sign=i?1:-1,b=3+i*3,l=9+i*3;
    const shoulder=chest.add(V(sign*.19,0,-.035));
    const wrist=i?chest.add(V(.17,-.13,.16)):V(-.28,.085+.27*up+.18*(1-t)*(1-up),.56-.20*up);
    low[b]=shoulder;low[b+2]=wrist;
    const elbow=twoBoneMid(shoulder,wrist,shoulder.add(V(sign*.21,-.22,-.06)),.31,.295);
    low[b+1]=V(elbow.x,elbow.y,elbow.z);
    const joint=hip.add(V(sign*.12,-.035,0));
    const forward=sign!==side;
    const ankle=V(sign*.17,.085,forward?.32+.05*up:-.58+.30*up);
    let reach=ankle.subtract(joint),len=reach.length();
    if(len>2*L-.003)ankle.copyFrom(joint.add(reach.scale((2*L-.003)/len)));
    const knee=twoBoneMid(joint,ankle,V(sign*.16,.11,forward?.26:-.22),L,L);
    low[l]=joint;low[l+1]=V(knee.x,knee.y,knee.z);low[l+2]=ankle;
    feet[i]=B.Quaternion.Slerp(feet[i],legQ(forward?0:1.0*(1-up)),k);
   }
   for(let i=0;i<15;i++)j[i]=B.Vector3.Lerp(j[i],low[i],k);
   // Re-establish limb lengths through the whole blend rather than stretch.
   for(const [b,l1,l2] of [[3,.31,.295],[6,.31,.295],[9,L,L],[12,L,L]]){
    const reach=j[b+2].subtract(j[b]),len=reach.length();
    if(len>l1+l2-.002)j[b+2]=j[b].add(reach.scale((l1+l2-.002)/len));
    const m=twoBoneMid(j[b],j[b+2],j[b+1],l1,l2);j[b+1]=V(m.x,m.y,m.z);
   }
   const slump=B.Quaternion.RotationYawPitchRoll(.13*side,1.18-.81*up,-.16*side*(1-up));
   upperQ=B.Quaternion.Slerp(upperQ,slump,k);
   gun.rotation.x+=(.16-gun.rotation.x)*k;gun.rotation.y+=(-.70-gun.rotation.y)*k;
   gun.rotation.z+=(.45-gun.rotation.z)*k;
   const hand=V(.035,-.028,.115);
   const mat=B.Matrix.RotationYawPitchRoll(gun.rotation.y,gun.rotation.x,gun.rotation.z);
   gun.position.copyFrom(j[8].subtract(B.Vector3.TransformCoordinates(hand,mat)));
  }
  c.prone=blendPose(c.prone||0,Number(!!q.wounded),dt,7,6);
  if(c.prone>.002){
   c.crawlPhase=((c.crawlPhase||0)+Math.min(dist,.15)*6.7)%(2*Math.PI);
   c.pull=blendPose(c.pull||0,Number(!!q.moving),dt,9,6);
   const step=Math.sin(c.crawlPhase)*c.pull,drive=Math.sin(2*c.crawlPhase)*c.pull;
   const shift=.044*step,lift=.022*Math.abs(step),slide=.045*drive;
   const low=[V(shift,.31+lift,.56+slide),V(shift,.24+lift,.39+slide),V(-shift*.7,.17+lift,-.06+slide)];
   for(const sign of [-1,1]){
    const k=sign<0?3:6,t=sign*step,flex=Math.max(0,-t);
    const reach=Math.max(0,sign*Math.cos(c.crawlPhase))*c.pull;
    low[k]=V(.19*sign+shift,.24+lift,.35+slide+.042*t);
    low[k+1]=V(.32*sign,.085+.05*reach,.43+t*.16);
    low[k+2]=V(.22*sign,.07+.06*reach,.70+t*.17);
    low[k+6]=V(.11*sign-shift*.7,.16,-.09-.04*t);
    low[k+7]=V(sign*(.22+.18*flex),.11,-.42+.20*flex);
    low[k+8]=V(sign*(.15+.08*flex),.10+.045*flex,-.77+.24*flex);
    feet[(sign+1)/2]=B.Quaternion.Slerp(feet[(sign+1)/2],legQ(1.28-.32*flex),c.prone);
   }
   for(let i=0;i<15;i++)j[i]=B.Vector3.Lerp(j[i],low[i],c.prone);
  }
  c.sitting=blendPose(c.sitting||0,Number(q.car!=null),dt,11,9);
  if(c.sitting>.001){
   const sit=c.sitting;
   for(let n=0;n<9;n++)j[n].y-=.15*sit;
   for(const side of [-1,1]){
    const k=side<0?9:12;
    j[k]=B.Vector3.Lerp(j[k],V(.12*side,.63,0),sit);
    j[k+1]=B.Vector3.Lerp(j[k+1],V(.15*side,.66,.36),sit);
    j[k+2]=B.Vector3.Lerp(j[k+2],V(.16*side,.38,.44),sit);
    if(q.seat===0){
     const a=side<0?3:6;
     j[a+1]=V(.27*side,.88,.14);j[a+2]=V(.17*side,1.05,.31);
    }
   }
   gun.position.y-=.15*sit;
  }
  // The live rig keeps ownership during a wound. Blend simulated world joints
  // back to the moving crawl targets instead of spawning a second body.
  let fallWeight=0;
  if(c.fall&&q.wounded){
   const u=clamp((c.fall.age-.50)/.62,0,1);
   fallWeight=1-u*u*(3-2*u);
   const ca=Math.cos(root.rotation.y),sa=Math.sin(root.rotation.y);
   for(let i=0;i<15;i++){
    const r=c.fall.joints[i].p,x=r.x-root.position.x,z=r.z-root.position.z;
    j[i]=B.Vector3.Lerp(j[i],V(x*ca-z*sa,r.y-root.position.y,x*sa+z*ca),fallWeight);
   }
  }
  if(!c.j){c.j=j.map(v=>v.clone());c.vel=j.map(()=>V(0,0,0))}
  for(let i=0;i<15;i++){c.vel[i].copyFrom(j[i].subtract(c.j[i]).scale(1/dt));c.j[i].copyFrom(j[i])}
  this.skin(c,c.j);
  const fallRot=fallWeight?[c.body,c.head,...c.boots].map(part=>part.rotationQuaternion):null;
  c.body.rotationQuaternion=upperQ;
  c.medical.setEnabled(kit&&q.kits>0);if(kit)c.medical.position.copyFrom(j[5].add(j[8]).scale(.5));
  gun.setEnabled(q.seat!==0&&!grenadeSlot&&!kit&&!q.wounded);c.grenade.setEnabled(grenadeSlot&&!q.wounded&&(q.grenadeCount??0)>0&&c.throwMotion<=0);c.grenade.position.copyFrom(j[8]);c.grenade.rotationQuaternion=c.hands[1].rotationQuaternion;

  c.head.rotationQuaternion=upperQ.multiply(B.Quaternion.RotationYawPitchRoll(-.08*localHitX*flinch,-q.pitch*.38-bodyPitch*(.20+.73*lowRun+.67*cover)+.11*recoil+.065*brace+.08*brake+.18*loading.inspect,-.12*localHitX*flinch+.36*sideLean));
  for(let i=0;i<2;i++)c.boots[i].rotationQuaternion=feet[i];
  if(c.prone>.002){
   c.body.rotationQuaternion=B.Quaternion.Slerp(upperQ,B.Quaternion.RotationAxis(B.Axis.X,1.35),c.prone);
   c.head.rotationQuaternion=B.Quaternion.Slerp(c.head.rotationQuaternion,B.Quaternion.RotationAxis(B.Axis.X,.43),c.prone);
  }
  if(fallRot)[c.body,c.head,...c.boots].forEach((part,i)=>{part.rotationQuaternion=B.Quaternion.Slerp(part.rotationQuaternion,fallRot[i],fallWeight)});
  c.vx=dx/dt;c.vz=dz/dt;
 }
 hit(e,source,target){
  if(!target)return;
  const actor=this.characters.get(target.id),dx=target.x-(source?.x??target.x),dz=target.z-(source?.z??target.z),dist=Math.hypot(dx,dz)||1;
  if(actor){
   const motion=actor.motion??(actor.motion={}),h=motion.hit??(motion.hit={x:0,v:0,dx:0,dz:0});h.dx=dx/dist;h.dz=dz/dist;h.x=Math.min(1.15,h.x+.55);h.v=Math.min(19,h.v+12);
  }
  const point=V(target.x,avatarProfile(target).torso,target.z);
  // Use the existing virtual event endpoint when it actually coincides with this figure.
  const end=e.point?V(...e.point):this.lastVisualShot?.get(e.by);
  if(end&&Math.hypot(end.x-target.x,end.z-target.z)<.7&&end.y>=.0&&end.y<2.1+(target.y||0))point.copyFrom(end);
  point.x-=dx/dist*.09;point.z-=dz/dist*.09;this.impactParticles.burst(e.region==='helmet'||e.region==='blast'?'dust':'blood',point,dx,dz,e.region==='helmet'?6:(this.mobile?10:14));
 }
 makeImpactBatch(){
  const cap=this.mobile?85:140;this.impactParticles=new ImpactParticles(cap);this.lastVisualShot=new Map();
  const mesh=new B.Mesh('cosmetic impact fragments',this.scene),data=new B.VertexData(),positions=new Float32Array(cap*12),colors=new Float32Array(cap*16),indices=[];
  for(let i=0;i<cap;i++){const k=i*4;indices.push(k,k+2,k+1,k,k+1,k+3,k,k+3,k+2,k+1,k+2,k+3);}
  data.positions=positions;data.colors=colors;data.indices=indices;data.applyToMesh(mesh,true);
  const mat=new B.ShaderMaterial('impact pigment',this.scene,{vertexSource:'attribute vec3 position;attribute vec4 color;uniform mat4 worldViewProjection;varying vec4 tint;void main(){tint=color;gl_Position=worldViewProjection*vec4(position,1.);}',fragmentSource:'precision mediump float;varying vec4 tint;void main(){gl_FragColor=tint;}'},{attributes:['position','color'],uniforms:['worldViewProjection']});
  mat.backFaceCulling=false;mesh.material=mat;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);
  this.impactMesh=mesh;this.impactPositions=positions;this.impactColors=colors;
 }
 updateImpactBatch(dt){
  this.impactParticles.step(dt);const list=this.impactParticles.particles,mesh=this.impactMesh;
  mesh.setEnabled(list.length>0);if(!list.length)return;
  const p=this.impactPositions,c=this.impactColors;p.fill(0);c.fill(0);
  for(let i=0;i<list.length;i++){
   const q=list[i],fade=Math.min(1,q.life/(q.kind==='spot'?1:.14)),size=q.size*fade;
   const yScale=q.kind==='spot'?.045:1,base=q.kind==='dust'?[.47,.44,.39]:q.kind==='spot'?[.24,.065,.055]:[.53,.07,.065];
   const col=base.map(v=>v*(.8+.38*q.shade));
   for(let k=0;k<4;k++){
    const points=[[-1,-.4,-.5],[1,-.4,-.5],[0,-.4,1],[0,1,0]],v=points[k],j=(i*4+k)*3,l=(i*4+k)*4;
    p[j]=q.x+v[0]*size;p[j+1]=q.y+v[1]*size*yScale;p[j+2]=q.z+v[2]*size;
    c[l]=col[0];c[l+1]=col[1];c[l+2]=col[2];c[l+3]=1;
   }
  }
  mesh.updateVerticesData(B.VertexBuffer.PositionKind,p,false);mesh.updateVerticesData(B.VertexBuffer.ColorKind,c,false);
 }
 remove(id){this.lastVisualShot?.delete(id);let ch=this.characters.get(id);if(ch){this.clearRig(ch);this.characters.delete(id)}}
 ragdoll(e,team){
  const ch=this.characters.get(e.id);if(!ch?.j)return
  const wound=e.type==='wound';
  if(ch.fall){this.ragdolls=this.ragdolls.filter(r=>r!==ch.fall);ch.fall=null}
  if(!wound)this.characters.delete(e.id);
  ch.medical.setEnabled(false);ch.gun.setEnabled(false);ch.grenade.setEnabled(false)
  const a=ch.root.rotation.y,cos=Math.cos(a),sin=Math.sin(a)
  const joints=ch.j.map((v,i)=>{let p=V(e.x+v.x*cos+v.z*sin,v.y+(e.y||0),e.z-v.x*sin+v.z*cos),u=ch.vel[i]
   if(wound){
    const side=(e.point[0]-e.x)*cos-(e.point[2]-e.z)*sin;
    const local=1/(1+6*B.Vector3.DistanceSquared(p,V(...e.point)));
    const twist=clamp(side*2,-.65,.65)*(i<2?1:-.32);
    const impulse=(i<2?1.48:i<9?.86:.19)+local*1.27;
    const velocity=V(e.vx*.28+e.dx*impulse+e.dz*twist,clamp(u.y*.22,-.8,.4)-.16-local*.46,e.vz*.28+e.dz*impulse-e.dx*twist);
    return {p,old:p.subtract(velocity.scale(1/60))};
   }
   return {p,old:p.subtract(V(ch.vx+u.x*cos+u.z*sin+e.dx*(e.impact?e.impact*(i<3?.52:.31):e.blast?5:i===0?3.5:i<3?3.1:1.2),u.y+(e.impact?e.impact*(i<3?.32:.14):e.blast?3.8:.32),ch.vz-u.x*sin+u.z*cos+e.dz*(e.impact?e.impact*(i<3?.52:.31):e.blast?5:i===0?3.5:i<3?3.1:1.2)).scale(1/60))}})
  let links=[[0,1],[1,2],[1,3],[1,6],[3,6],[2,9],[2,12],[9,12],[3,9],[6,12],[3,2],[6,2],[0,3],[0,6],...ch.links.map(l=>[l.a,l.b])].map(([a,b])=>({a,b,length:B.Vector3.Distance(joints[a].p,joints[b].p)}))
  if(e.fragment){
   // Cosmetic detached clothed limb meshes, with no anatomical or gore geometry.
   const detached=e.dx<0?[3,4,5]:[6,7,8],set=new Set(detached);
   links=links.filter(l=>set.has(l.a)===set.has(l.b));
   for(const i of detached){const j=joints[i];j.old.x-=.055*(e.dx<0?-1:1);j.old.y-=.045;}
  }
  if(!wound)ch.root.position.y=0;
  this.ragdolls.push({wound,temporary:e.type==="impact",carId:e.carId,joints,links,ch,near:this.walls.filter(o=>Math.abs(o.x-e.x)<o.w/2+7&&Math.abs(o.z-e.z)<o.d/2+7),age:0,cos,sin,acc:0,landed:false})
  if(wound)ch.fall=this.ragdolls.at(-1);
  while(this.ragdolls.length>(this.mobile?4:7))this.disposeRag(this.ragdolls.shift())
 }
 clearRig(ch){const mats=new Set(ch.root.getChildMeshes().map(m=>m.material).filter(m=>m instanceof B.MultiMaterial));ch.root.dispose();for(const mat of mats)mat.dispose(false,false,false)}
 disposeRag(r){if(r.wound){if(r.ch.fall===r)r.ch.fall=null;return}this.clearRig(r.ch)}
 stepRags(dt){
  const floor=i=>i===1?.22:i===0?.16:i===2?.17:.075;
  for(const r of this.ragdolls){
   r.age+=dt;if(r.age>(this.mobile?3:4))continue;r.acc+=Math.min(dt,.12);
   while(r.acc>=1/60){
    r.acc-=1/60;
    for(let i=0;i<r.joints.length;i++){
     const j=r.joints[i],v=j.p.subtract(j.old).scale(.986);
     j.old.copyFrom(j.p);j.p.addInPlace(v);j.p.y-=9.81/3600;
     if(floorContact(j.p,j.old,floor(i),i<3?.11:.19,i<3?.47:.64)&&i===1&&!r.landed){
      r.landed=true;if(Math.abs(v.y)>.025)this.impactParticles.burst('dust',V(j.p.x,.06,j.p.z),v.x,v.z,this.mobile?3:5);
     }
    }
    for(let k=0;k<(this.mobile?4:6);k++){
     for(const l of r.links){
      const a=r.joints[l.a].p,b=r.joints[l.b].p,d=b.subtract(a),len=d.length();
      if(len>.0001){d.scaleInPlace((len-l.length)/len*.5);a.addInPlace(d);b.subtractInPlace(d)}
     }
     for(const [a,b,min] of [[10,13,.145],[11,14,.14],[4,7,.12],[5,8,.105],[1,5,.21],[1,8,.21],[2,11,.21],[2,14,.21],[9,11,.27],[12,14,.27],[3,5,.16],[6,8,.16]])separate(r.joints[a].p,r.joints[b].p,min);
     for(let i=0;i<r.joints.length;i++){
      const j=r.joints[i];j.p.y=Math.max(floor(i),j.p.y);
      const jeep=this.motors?.[r.carId]?.root;
      if(jeep&&r.age<.85){
       const a=j.p.x-jeep.position.x,b=j.p.z-jeep.position.z;
       const c=Math.cos(jeep.rotation.y),s=Math.sin(jeep.rotation.y);
       if(Math.abs(a*c-b*s)<.81&&Math.abs(a*s+b*c)<1.8&&j.p.y>.45&&j.p.y<1.09){
        j.p.y=1.09;j.old.y=Math.max(j.old.y,1.06);
       }
      }
      for(const o of r.near){
       if(j.p.y>o.h+.12)continue;
       const x=o.w/2+.09-Math.abs(j.p.x-o.x),z=o.d/2+.09-Math.abs(j.p.z-o.z);
       if(x>0&&z>0){
        if(x<z){j.p.x+=x*Math.sign(j.p.x-o.x||1);j.old.x=j.p.x+(j.p.x-j.old.x)*.10;}
        else{j.p.z+=z*Math.sign(j.p.z-o.z||1);j.old.z=j.p.z+(j.p.z-j.old.z)*.10;}
       }
      }
     }
    }
   }
   const {ch,cos,sin}=r;
   if(r.wound)continue;
   this.skin(ch,r.joints.map(({p})=>{const x=p.x-ch.root.position.x,z=p.z-ch.root.position.z;return V(x*cos-z*sin,p.y,x*sin+z*cos)}));
  }
  this.ragdolls=this.ragdolls.filter(r=>{if(r.age<(r.wound?1.15:r.temporary?1.45:15))return true;this.disposeRag(r);return false});
 }
 tracer(e){const actor=this.characters.get(e.id);if(actor){actor.kick=1;actor.ready=.62;const motion=actor.motion??(actor.motion={});const shock=motion.shock??(motion.shock={x:0,v:0});shock.v=Math.min(25,shock.v+25*actor.w.recoil);shock.x=Math.min(1.25,shock.x+.26*actor.w.recoil)};let a=V(...e.from),b=V(...e.to);this.lastVisualShot.set(e.id,b.clone());
 if(actor){
  const muzzle=B.Vector3.TransformCoordinates(V(0,.052,actor.front),actor.gun.computeWorldMatrix(true))
  if(!this.m.flash){const m=this.mat('flash','#ffd597');m.emissiveColor=C('#ffcd80');m.disableLighting=true}
  const flash=this.ball('muzzle',muzzle.x,muzzle.y,muzzle.z,.103,.092,.133,'flash',false)
  this.effects.push({mesh:flash,life:.065});a=muzzle
 }let d=b.subtract(a).normalize();let line=B.MeshBuilder.CreateLines('tracer',{points:[a,b]},this.scene);line.color=C('#e8ca77');line.alpha=.38;line.isPickable=false;this.effects.push({mesh:line,life:.067});if(b.y<.12||this.walls.some(o=>Math.abs(b.x-o.x)<o.w/2+.08&&Math.abs(b.z-o.z)<o.d/2+.08&&b.y<o.h+.08))this.impactParticles.burst('dust',b,-d.x,-d.z,this.mobile?4:7);}
 throwGesture(e){const actor=this.characters.get(e.id);if(actor)actor.throwMotion=.53;}
 syncThrowables(items){
  if(!this.throwables)return;const seen=new Set();
  for(const g of items){seen.add(g.id);let obj=this.throwables.get(g.id);
   if(!obj){const mesh=this.ball('thrown game item',g.x,g.y,g.z,.12,.15,.12,'helm0',false);obj={mesh,target:V(g.x,g.y,g.z),settled:g.settled};this.throwables.set(g.id,obj);}
   obj.target.set(g.x,g.y,g.z);obj.settled=g.settled;
  }
  for(const [id,obj] of this.throwables)if(!seen.has(id)){obj.mesh.dispose();this.throwables.delete(id);}
 }
 stepThrowables(dt){for(const obj of this.throwables.values()){obj.mesh.position.copyFrom(B.Vector3.Lerp(obj.mesh.position,obj.target,1-Math.exp(-dt*25)));if(!obj.settled){obj.mesh.rotation.z+=dt*12;obj.mesh.rotation.x+=dt*8;}}}
 blast(e){
  if(!this.m.flash){const m=this.mat('flash','#ffd597');m.emissiveColor=C('#ffcd80');m.disableLighting=true}
  if(!this.m.blastSmoke){const m=this.mat('blastSmoke','#514c44');m.alpha=.45;m.specularColor=C('#000000');}
  const a=this.ball('virtual blast flash',e.x,e.y+.26,e.z,.95,.67,.95,'flash',false);this.effects.push({mesh:a,life:.11,kind:'burst'});
  const smokeBudget=Math.max(0,(this.mobile?20:36)-this.effects.filter(f=>f.kind==='smoke').length);for(let i=0;i<Math.min(smokeBudget,this.mobile?4:6);i++){const angle=i*2.399,g=this.ball('blast dust cloud',e.x+Math.cos(angle)*.19,e.y+.28,e.z+Math.sin(angle)*.19,.45,.38,.45,'blastSmoke',false);this.effects.push({mesh:g,life:.8+i*.06,kind:'smoke',dx:Math.cos(angle),dz:Math.sin(angle)});}
  this.impactParticles.burst('dust',V(e.x,e.y+.11,e.z),0,0,this.mobile?16:24);
 }
 breach(e){
  const count=this.mobile?8:14;
  this.impactParticles.burst('dust',V(e.x,.6,e.z),-e.vx*.06,-e.vz*.06,count);
  for(let i=0;i<count&&this.effects.length<58;i++){
   const a=2.4*i,dx=Math.sin(a),dz=Math.cos(a);
   const mesh=this.ball('loose bag',e.x+dx*.95,.35+(i%4)*.18,e.z+dz*.41,.76,.31,.51,'sandbag',false);
   this.effects.push({mesh,life:4+i*.09,kind:'bag',vx:e.vx*.31+dx*3,vz:e.vz*.31+dz*3,vy:1.7+(i%5)*.78,spin:dx*7});
  }
 }
 stepEffects(dt){this.updateImpactBatch(dt);this.effects=this.effects.filter(e=>{e.life-=dt;if(e.life>0){if(e.kind==='bag'){
  const a=e.mesh,p=a.position;
  if(!e.rest){
   p.x+=e.vx*dt;p.z+=e.vz*dt;e.vy-=12*dt;p.y+=dt*e.vy;
   a.rotation.x+=dt*e.spin;a.rotation.y+=dt*e.vx;
   if(p.y<.15){p.y=.15;e.vy*=-.26;e.vx*=.42;e.vz*=.42;e.spin*=.35;
    if(e.vy<.55){e.rest=true;a.rotation.x=0}}
  }
  if(e.life<1)p.y-=dt*.48;
 }else if(e.kind==='smoke'){e.mesh.position.x+=e.dx*dt*.65;e.mesh.position.z+=e.dz*dt*.65;e.mesh.position.y+=dt*.74;e.mesh.scaling.addInPlace(V(dt*.9,dt*.75,dt*.9));}else if(e.kind==='burst')e.mesh.scaling.scaleInPlace(1+dt*7);return true;}e.mesh.dispose();return false})}
 view(p,yaw,pitch,aim,dt){const trip=stumblePose(p.tripLeft);aim=aim&&!p.tripLeft;this.zoom=(this.zoom||0)+(Number(aim)-(this.zoom||0))*(1-Math.exp(-dt*15))
 this.eye=(this.eye??1.68)+((p.wounded?.75:trip.weight>.001?1.68-.69*trip.weight:p.crouch?1.19-.10*clamp(p.coverDepth||0,0,1)+.49*clamp(p.coverRise||0,0,1)+.09*clamp((Math.hypot(p.vx||0,p.vz||0)-2.05)/(CROUCH_RUN_SPEED-2.05),0,1):1.68)-(this.eye??1.68))*(1-Math.exp(-dt*16))
 this.kickAge=(this.kickAge??1)+dt;
 const kick=(this.recoil||0)*Math.exp(-this.kickAge*10);
 pitch+=kick*Math.cos(this.kickAge*13);yaw+=kick*.16*Math.sin(this.kickAge*22);
 if(this.kickAge>.32)this.recoil=0;
 this.jumpEye=(this.jumpEye||0)+((p.y||0)-(this.jumpEye||0))*(1-Math.exp(-dt*23));
 let height=this.eye+this.jumpEye,dist=3.82-1.64*this.zoom,side=shoulderSide(.74-.25*this.zoom,clamp(p.coverLean||0,-1,1));
 if(p.seat===0){
  const truck=this.motors?.[p.car],speed=truck?.speed||0;
  height=2.24+(truck?.body.position.y||0)*.38;
  dist=6.1+speed*.089;side=0;
  pitch+=(truck?.body.rotation.x||0)*.19;
 }
 const scoped=p.slot!=='grenade'&&equipment(p).scope&&aim&&p.alive;this.scopeTime=(this.scopeTime||0)+dt;const sway=scoped?(.0015+.001*Math.min(2,Math.hypot(p.vx||0,p.vz||0)))*(p.crouch?.64:1):0;this.swayYaw=Math.sin(this.scopeTime*1.7)*sway;this.swayPitch=Math.cos(this.scopeTime*1.3)*sway;
 const ap=avatarProfile({...p,yaw});let pivot=V(p.x+ap.headX,height,p.z+ap.headZ),dir=V(Math.sin(yaw+this.swayYaw)*Math.cos(pitch+this.swayPitch),Math.sin(pitch+this.swayPitch),Math.cos(yaw+this.swayYaw)*Math.cos(pitch+this.swayPitch)),right=V(Math.cos(yaw),0,-Math.sin(yaw));
 let target=pivot.subtract(dir.scale(dist)).add(right.scale(side)).add(V(0,.21-.15*this.zoom,0));
 target.y=Math.max(.32,target.y);let v=target.subtract(pivot),length=v.length(),n=v.normalize(),max=length;for(let w of this.walls)max=Math.min(max,rayBox(pivot.x,pivot.y,pivot.z,n.x,n.y,n.z,w));const limit=Math.max(.28,max-.18);
 this.boom=Math.min(limit,(this.boom??limit)+dt*7);
 target=pivot.add(n.scale(this.boom));
 this.camera.position.copyFrom(target);this.camera.setTarget(target.add(dir.scale(30)));this.scopeZoom=(this.scopeZoom||0)+(Number(scoped)-(this.scopeZoom||0))*(1-Math.exp(-dt*17));
 if(this.scopeZoom>.001){this.camera.position.copyFrom(B.Vector3.Lerp(this.camera.position,V(p.x+ap.headX,ap.eyeHeight,p.z+ap.headZ),this.scopeZoom));this.camera.setTarget(this.camera.position.add(dir.scale(30)));}
 this.camera.fov+=( (.83-.23*this.zoom-.37*this.scopeZoom)-this.camera.fov)*Math.min(1,dt*28);return {pivot,dir,camera:target}}
 aim(p,yaw,pitch){if(p.slot!=='grenade'&&equipment(p).scope&&!p.reloadUntil&&p.aim){yaw+=this.swayYaw||0;pitch+=this.swayPitch||0}let dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));let c=this.camera.position;let t=42;
 for(let w of this.walls){let d=rayBox(c.x,c.y,c.z,dir.x,dir.y,dir.z,w);if(d>0.05)t=Math.min(t,d)}
 if(dir.y<-.001)t=Math.min(t,-c.y/dir.y);let target=c.add(dir.scale(Math.max(1,t))),ap=avatarProfile({...p,yaw}),origin=V(p.x+ap.actionX,ap.actionHeight,p.z+ap.actionZ),v=target.subtract(origin);return {yaw:Math.atan2(v.x,v.z),pitch:Math.atan2(v.y,Math.hypot(v.x,v.z))}}
 menu(t){let a=.55+t*.014;let target=V(0,1,-1);this.camera.position.set(Math.sin(a)*38,10.5,Math.cos(a)*-41);this.camera.setTarget(target);this.camera.fov=.84}
 reset(){for(const o of this.motors||[]){o.root.setEnabled(false);o.started=false}for(const obj of this.throwables.values())obj.mesh.dispose();this.throwables.clear();this.jumpEye=0;this.scopeZoom=0;for(let id of [...this.characters.keys()])this.remove(id);for(let r of this.ragdolls)this.disposeRag(r);this.ragdolls=[];for(let e of this.effects)e.mesh.dispose();this.effects=[];this.impactParticles.clear();this.impactMesh.setEnabled(false);this.lastVisualShot.clear();}
}

