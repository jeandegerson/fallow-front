// Offline original low-poly room rendered to docs/menu-room.webp.
// The visible menu uses the still, not this scene, so it incurs no frame rendering.
import {surfacePixels,noise} from '../docs/landscape-art.js';
import {WALLS,HOUSES} from '../docs/sim.js';
const B=BABYLON,V=(x,y,z)=>new B.Vector3(x,y,z),C=h=>B.Color3.FromHexString(h);
const engine=new B.Engine(document.querySelector('canvas'),true,{preserveDrawingBuffer:true,stencil:true,antialias:true});
engine.setHardwareScalingLevel(1);
const scene=new B.Scene(engine);scene.clearColor=new B.Color4(.08,.10,.10,1);
const camera=new B.FreeCamera('room-camera',V(-.45,1.72,-3.65),scene);camera.setTarget(V(.36,1.56,3.7));camera.fov=.80;camera.minZ=.1;
const hemi=new B.HemisphericLight('ambient',V(.15,1,-.2),scene);hemi.intensity=.73;hemi.diffuse=C('#bdc8c1');hemi.groundColor=C('#39342c');
const fill=new B.DirectionalLight('window wash',V(-.4,-.38,-1),scene);fill.intensity=.35;fill.diffuse=C('#a8bac8');
const warm=new B.SpotLight('desk lamp',V(2.60,1.59,1.69),V(-.25,-1,.08),1.9,2,scene);warm.diffuse=C('#f6cf86');warm.intensity=2.5;warm.range=3.3;
const back=new B.PointLight('room bounce',V(1.5,2.45,3.2),scene);back.diffuse=C('#ddbd87');back.intensity=.65;back.range=5.2;
const shadows=new B.ShadowGenerator(1024,warm);shadows.useBlurExponentialShadowMap=true;shadows.blurKernel=28;
function texMat(name,kind,hex,repeat=1){
 const m=new B.StandardMaterial(name,scene),pixels=surfacePixels(kind,hex,256);
 const tex=B.RawTexture.CreateRGBATexture(pixels,256,256,scene,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
 tex.uScale=repeat;tex.vScale=repeat;m.diffuseTexture=tex;m.specularColor=new B.Color3(.025,.025,.025);return m;
}
function mat(name,hex,spec=.03){const m=new B.StandardMaterial(name,scene);m.diffuseColor=C(hex);m.specularColor=new B.Color3(spec,spec,spec);return m}
const plaster=texMat('worn plaster','plaster','#63716a',2.2),panel=texMat('painted panels','plank','#39463f',2),floor=texMat('floor boards','plank','#655f4b',3.7),oak=texMat('dark wood','plank','#604b35',2),deskWood=texMat('desk','plank','#8a6844',1.8),metal=texMat('dull metal','plaster','#51564a',1),olive=texMat('olive fabric','cloth','#616957'),paper=texMat('paper','plaster','#b6a37b'),grey=texMat('weathered grey','plaster','#8e9387'),black=mat('bakelite','#292a25'),brass=mat('brass','#9b7d4e',.18),green=mat('lamp enamel','#4e5b31',.18),cream=mat('cream','#c9c2a0'),blue=mat('window frame','#4a5553');
function box(name,x,y,z,w,h,d,m,rot=0,cast=true){
 const a=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);a.position.set(x,y,z);a.rotation.y=rot;a.material=m;a.receiveShadows=true;if(cast)shadows.addShadowCaster(a);return a
}
function cylinder(name,x,y,z,h,dt,db,m,t=12,rx=0,rz=0,cast=true){const a=B.MeshBuilder.CreateCylinder(name,{height:h,diameterTop:dt,diameterBottom:db,tessellation:t},scene);a.position.set(x,y,z);a.rotation.x=rx;a.rotation.z=rz;a.material=m;a.receiveShadows=true;if(cast)shadows.addShadowCaster(a);return a}
function sphere(name,x,y,z,diam,m,scale=[1,1,1],slice=1){const a=B.MeshBuilder.CreateSphere(name,{diameter:diam,segments:12,slice},scene);a.position.set(x,y,z);a.scaling.set(...scale);a.material=m;a.receiveShadows=true;shadows.addShadowCaster(a);return a}
// Architectural shell: dim painted plaster, timber floor and exposed framing.
box('floor',0,-.055,1,10,.1,11,floor,0,false);
box('back plaster',0,1.68,4.45,10,3.36,.17,plaster,0,false);
box('left plaster',-4.92,1.68,.0,.17,3.36,9,plaster,0,false);
box('right plaster',4.92,1.68,.0,.17,3.36,9,plaster,0,false);
box('back painted dado',0,.48,4.32,10,.96,.08,panel,0,false);
box('right painted dado',4.82,.48,.0,.08,.96,9,panel,0,false);
box('left painted dado',-4.82,.48,.0,.08,.96,9,panel,0,false);
box('back dado moulding',0,.98,4.23,10,.065,.08,oak,0,false);
box('left dado trim',-4.76,.98,0,.075,.065,9,oak,0,false);
box('right dado trim',4.76,.98,0,.075,.065,9,oak,0,false);
box('ceiling',0,3.43,.1,10,.15,9,grey,0,false);
for(const x of [-3.1,.4,3.9])box('ceiling joist',x,3.24,.1,.19,.22,9,oak,0,false);
box('empty left door',-3.28,1.20,4.30,1.22,2.4,.09,panel);
for(const x of [-3.92,-2.64])box('door casing',x,1.18,4.22,.09,2.4,.12,oak);
box('door head',-3.28,2.40,4.22,1.38,.1,.12,oak);
sphere('door knob',-2.82,1.12,4.14,.075,brass);
box('left floor crate',-3.0,.23,2.9,.88,.46,.57,oak);
box('crate edge',-3,.47,2.9,.92,.08,.62,deskWood);
// Original framed map, based on the game's own fictional geography.
const mp=new B.DynamicTexture('map', {width:600,height:450},scene,false);const cx=mp.getContext();cx.fillStyle='#b9a57b';cx.fillRect(0,0,600,450);
for(let y=0;y<450;y+=3)for(let x=0;x<600;x+=3){const n=noise(x*.035+8,y*.035+2)+noise(x*.4,y*.4)*.2;cx.fillStyle=`rgba(75,58,32,${.05+.14*n})`;cx.fillRect(x,y,3,3)}
cx.strokeStyle='#756d50';cx.lineWidth=.7;for(let x=30;x<575;x+=50){cx.beginPath();cx.moveTo(x,24);cx.lineTo(x,425);cx.stroke()}for(let y=25;y<430;y+=50){cx.beginPath();cx.moveTo(20,y);cx.lineTo(580,y);cx.stroke()}
cx.strokeStyle='#938568';cx.lineWidth=2;for(let k=0;k<8;k++){cx.beginPath();for(let x=0;x<=600;x+=5){let y=60+k*44+17*Math.sin(x*.012+k*.52)+12*noise(x*.014,k*4);x?cx.lineTo(x,y):cx.moveTo(x,y)}cx.stroke()}
const mX=x=>300+x*3.1,mY=z=>225-z*3.1;cx.strokeStyle='#776344';cx.lineWidth=13;cx.beginPath();cx.moveTo(mX(-61),225);cx.lineTo(mX(61),225);cx.moveTo(300,mY(-55));cx.lineTo(300,mY(55));cx.stroke();cx.strokeStyle='#ddc9a1';cx.lineWidth=8;cx.stroke();
cx.fillStyle='#5e5b4d';for(const [x,z,w,d]of HOUSES)cx.fillRect(mX(x-w/2),mY(z+d/2),w*3.1,d*3.1);
cx.fillStyle='#585247';for(const o of WALLS)if(o.type!=='stone')cx.fillRect(mX(o.x-o.w/2),mY(o.z+o.d/2),Math.max(1,o.w*3.1),Math.max(1,o.d*3.1));
cx.fillStyle='#474238';cx.font='bold 18px Georgia';cx.fillText('ST. AUBIN',321,202);cx.font='12px Georgia';cx.fillText('VILLAGE PLAN',24,416);cx.fillText('WESTERN FRONT  ·  1944',385,416);
cx.strokeStyle='#605840';cx.lineWidth=1.5;cx.strokeRect(12,12,576,426);cx.font='14px Georgia';cx.fillText('N',548,43);cx.beginPath();cx.moveTo(552,54);cx.lineTo(552,85);cx.moveTo(545,66);cx.lineTo(552,54);cx.lineTo(559,66);cx.stroke();mp.update();
const mapMat=new B.StandardMaterial('paper plan',scene);mapMat.diffuseTexture=mp;mapMat.emissiveColor=C('#2a251c');mapMat.specularColor=B.Color3.Black();
box('map backing',.5,1.96,4.25,2.40,1.84,.11,oak);
const mapPlane=B.MeshBuilder.CreatePlane('local map',{width:2.27,height:1.7,sideOrientation:B.Mesh.DOUBLESIDE},scene);mapPlane.position.set(.5,1.96,4.17);mapPlane.material=mapMat;mapPlane.receiveShadows=true;
for(const x of [-.72,1.72])box('map side frame',x,1.96,4.13,.07,1.91,.08,deskWood);
for(const y of [1.04,2.88])box('map horizontal frame',.5,y,4.13,2.50,.07,.08,deskWood);
// A rainy window: painted distance plus actual mullions and sill.
const windowTex=new B.DynamicTexture('rain window',{width:512,height:512},scene,false),wc=windowTex.getContext();
const wg=wc.createLinearGradient(0,0,0,512);wg.addColorStop(0,'#495a66');wg.addColorStop(.60,'#71808a');wg.addColorStop(1,'#333b3a');wc.fillStyle=wg;wc.fillRect(0,0,512,512);
wc.fillStyle='#3d4949';wc.beginPath();wc.moveTo(0,330);for(let x=0;x<=512;x+=12)wc.lineTo(x,322+noise(x*.035,3)*45);wc.lineTo(512,512);wc.lineTo(0,512);wc.fill();
for(let i=0;i<9;i++){let x=25+i*56,top=185+noise(i*2.8,4)*100;wc.fillStyle='#3f4b4a';wc.fillRect(x,top,5,180);wc.beginPath();wc.moveTo(x-25,top+65);wc.lineTo(x+2,top-20);wc.lineTo(x+29,top+65);wc.fill()}
wc.strokeStyle='rgba(208,218,225,.22)';wc.lineWidth=1;for(let i=0;i<125;i++){const x=noise(i*13.73,33)*512,y=noise(i*2.21+1,71)*512;wc.beginPath();wc.moveTo(x,y);wc.lineTo(x-7,y+16+noise(i,1)*23);wc.stroke()}
windowTex.update();const windowMat=new B.StandardMaterial('window glass',scene);windowMat.diffuseTexture=windowTex;windowMat.emissiveColor=C('#555e62');windowMat.specularColor=B.Color3.Black();
const glass=B.MeshBuilder.CreatePlane('rainy glass',{width:1.64,height:1.82,sideOrientation:B.Mesh.DOUBLESIDE},scene);glass.position.set(3.20,2.03,4.16);glass.material=windowMat;
for(const x of [2.32,3.20,4.08])box('window mullion',x,2.03,4.09,.085,1.96,.13,blue);
for(const y of [1.08,2.03,2.98])box('window rail',3.20,y,4.09,1.84,.085,.13,blue);
box('sill',3.20,1.05,4.00,1.98,.12,.44,oak);
// Table and worn objects. Nothing interactive is painted into this background.
box('desk top',2.0,.90,1.96,2.78,.13,1.24,deskWood);
for(const x of [.73,3.27])for(const z of [1.45,2.47])box('table leg',x,.44,z,.14,.87,.14,oak);
box('table apron front',2,.795,1.36,2.70,.16,.10,oak);
box('desk drawers',3.0,.52,1.96,.64,.63,1.07,oak);
for(const y of [.31,.50,.69]){box('drawer',3.0,y,1.39,.58,.15,.06,deskWood);box('drawer handle',3.0,y,1.34,.17,.028,.035,brass)}
// Closed folders, loose letter and a field notebook.
box('folio',1.27,1.00,1.82,.64,.065,.45,olive,-.16);
box('letter',1.31,1.047,1.78,.48,.009,.33,paper,-.19);
box('notebook',1.64,1.012,2.30,.35,.065,.45,paper,.20);box('notebook cover',1.64,1.05,2.30,.36,.015,.46,oak,.20);
box('pencil',1.35,1.059,1.70,.24,.016,.017,oak,-.55);
sphere('helmet crown',.92,1.13,2.26,.54,olive,[1,.68,1.15],.56);
cylinder('helmet rim',.92,1.064,2.26,.035,.56,.59,olive,14);
cylinder('cup',2.14,1.08,1.64,.22,.19,.17,grey);cylinder('cup rim',2.14,1.19,1.64,.023,.205,.205,metal);
cylinder('cup dark top',2.14,1.208,1.64,.008,.16,.16,black);
// Period-styled radio as a purely decorative prop.
box('radio cabinet',2.69,1.22,2.30,.78,.52,.43,metal);
box('radio panel',2.69,1.23,2.07,.71,.45,.04,black);
box('radio scale',2.59,1.36,2.043,.38,.09,.018,cream);
for(let i=0;i<7;i++)box('dial mark',2.43+i*.052,1.36,2.030,.008,.045,.008,black);
for(const x of [2.46,2.69,2.90])cylinder('dial',x,1.11,2.015,.04,.075,.075,metal,12,Math.PI/2);
for(let i=0;i<5;i++)box('speaker slot',2.92,1.23+i*.045,2.04,.13,.013,.013,grey);
// Desk lamp, a small warm pool of light amid the cool room.
cylinder('lamp brass base',2.60,1.02,1.69,.11,.32,.36,brass);
cylinder('lamp stem',2.60,1.36,1.69,.64,.045,.048,brass);
cylinder('lamp shade',2.60,1.77,1.69,.31,.23,.55,green,16);
const bulbMat=mat('warm lamp bulb','#f5d9a9');bulbMat.emissiveColor=C('#efc785');sphere('bulb',2.60,1.64,1.69,.15,bulbMat,[1,.8,1]);
// Chair partially turned away from table.
const chair=new B.TransformNode('chair',scene);chair.position.set(1.58,0,.52);chair.rotation.y=-.16;
function chairBox(n,x,y,z,w,h,d,m){const a=box(n,x,y,z,w,h,d,m);a.parent=chair;return a}
chairBox('chair seat',0,.48,0,.60,.10,.55,deskWood);
for(const x of [-.24,.24])for(const z of [-.22,.22])chairBox('chair legs',x,.24,z,.075,.48,.075,oak);
for(const x of [-.24,.24])chairBox('chair uprights',x,.82,-.24,.075,.73,.075,oak);
chairBox('top rail',0,1.13,-.24,.57,.12,.085,deskWood);chairBox('middle rail',0,.91,-.24,.52,.085,.075,deskWood);
for(const x of [-.12,.12])chairBox('chair slat',x,.98,-.24,.075,.3,.048,oak);
for(const x of [-.24,.24])chairBox('leg stretcher',x,.22,0,.055,.055,.48,oak);
// A modest wall clock and a folded notice make it feel inhabited.
cylinder('clock wood surround',1.93,2.89,4.11,.10,.42,.42,oak,20,Math.PI/2);
cylinder('clock face',1.93,2.89,4.035,.012,.35,.35,cream,20,Math.PI/2);
box('clock hand',1.93,2.94,4.015,.022,.13,.012,black);
box('minute hand',1.98,2.87,4.013,.13,.018,.012,black);
scene.executeWhenReady(()=>{for(let i=0;i<5;i++)scene.render();window.roomReady=true;});
