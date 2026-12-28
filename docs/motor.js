const B=globalThis.BABYLON;
function model(f,id){
 const scene=f.scene,root=new B.TransformNode('transport',scene),body=new B.TransformNode('springs',scene);
 body.parent=root;
 const paint=new B.StandardMaterial('field paint',scene);
 paint.diffuseColor=B.Color3.FromHexString(id?'#807a60':'#535b39');paint.specularColor=B.Color3.Black();
 const pieces=[],wheels=[];
 function box(x,y,z,w,h,d,m=paint){
  const a=B.MeshBuilder.CreateBox('coachwork',{width:w,height:h,depth:d},scene);
  a.position.set(x,y,z);a.material=typeof m==='string'?f.m[m]:m;a.isPickable=false;pieces.push(a);return a
 }
 function tyre(x,z,spare=false){
  const axle=new B.TransformNode('axle',scene);axle.parent=root;axle.position.set(x,spare?1.04:.39,z);
  if(spare)axle.rotation.y=Math.PI/2;else wheels.push(axle);
  for(const hub of [false,true]){
   const a=B.MeshBuilder.CreateCylinder('wheel',{diameter:hub?.39:.78,height:hub?.265:.24,tessellation:16},scene);
   a.material=hub?paint:f.m.boot;a.parent=axle;a.rotation.z=Math.PI/2;a.isPickable=false;
  }
  const spoke=box(0,0,0,.275,.05,.31,'metal');pieces.pop();spoke.parent=axle;
 }
 box(0,.47,0,1.58,.25,3.52);box(0,.79,1.15,1.34,.49,1.18).rotation.x=id?.19:0;
 box(0,.83,-1.65,1.6,.61,.13);box(0,.93,.52,1.6,.32,.12);
 box(0,.49,1.84,1.88,.14,.12,'metal');box(0,.92,-1.38,1.5,.39,.4);
 for(const side of [-1,1]){
  for(const z of [-1.08,1.13]){
   tyre(side*.82,z);box(side*.75,.86,z,.4,.075,1.08);
  }
  box(side*.775,id?.81:.67,0,.075,id?.48:.2,2.9);
  if(id)for(let n=0;n<4;n++)box(side*.825,.74+n*.074,-.24,.028,.028,1.85);
  box(side*.76,1.39,.58,.046,.77,.048).rotation.x=-.12;
  box(side*.60,.88,1.76,.19,.18,.055,'plaster');
  for(const z of [.12,-.86]){
   box(side*.4,.68,z,.61,.14,.63,'canvas');box(side*.4,.95,z-.31,.61,.57,.11,'canvas');
  }
 }
 box(0,1.77,.535,1.56,.05,.05);box(0,1.37,.59,.033,.76,.04).rotation.x=-.12;
 for(let k=-4;k<=4;k++)box(k*.102,.79,1.752,.053,.35,.04,'boot');
 tyre(.19,-1.84,true);
 const ring=B.MeshBuilder.CreateTorus('steering',{diameter:.38,thickness:.032,tessellation:14},scene);
 ring.position.set(-.4,1.17,.43);ring.rotation.x=1;ring.material=f.m.boot;pieces.push(ring);
 const groups=new Map();
 for(const a of pieces){if(!groups.has(a.material))groups.set(a.material,[]);groups.get(a.material).push(a)}
 for(const group of groups.values()){const a=group.length===1?group[0]:B.Mesh.MergeMeshes(group,true,true);a.parent=body;a.isPickable=false}
 const lamp=new B.SpotLight('lamps',new B.Vector3(0,1,1.9),new B.Vector3(0,-.18,1),.82,2,scene);
 lamp.parent=root;lamp.range=18;lamp.diffuse=new B.Color3(1,.83,.51);lamp.setEnabled(false);
 return {root,body,paint,wheels,lamp};
}
export function motors(f,cars,dt,p,ctx,muted){
 if(!cars)return;
 f.motors??=cars.map(j=>model(f,j.id));
 for(const j of cars){
  const o=f.motors[j.id],{root,body,paint,wheels,lamp}=o;
  const k=!o.started||Math.hypot(root.position.x-j.x,root.position.z-j.z)>4?1:1-Math.exp(-dt*17);
  root.setEnabled(true);o.started=true;
  root.position.x+=(j.x-root.position.x)*k;root.position.z+=(j.z-root.position.z)*k;
  root.rotation.y+=(j.yaw-root.rotation.y)*k;
  // Damped chassis and four independent contact heights with travel-based phase.
  const suspension=(key,target,rate)=>{
   const state=o[key]??={x:0,v:0};
   const steps=Math.ceil(dt/.012)||1,h=dt/steps;
   for(let n=0;n<steps;n++){
    state.v+=(rate*rate*(target-state.x)-1.25*rate*state.v)*h;
    state.x+=state.v*h;
   }
   return state.x;
  };
  o.spin=(o.spin??j.wheel)+(j.wheel-(o.spin??j.wheel))*k;
  o.speed=(o.speed||0)+(Math.abs(j.v)-(o.speed||0))*k;
  const rough=(Math.abs(j.x)<4.4||Math.abs(j.z)<3.25?.012:.036)*Math.min(1,o.speed/4);
  let roll=0,heave=0,pitch=0;
  for(const a of wheels){
   const side=Math.sign(a.position.x),front=Math.sign(a.position.z),phase=o.spin*.39+a.position.z;
   const y=rough*(Math.sin(phase*3.2+side*.7)+.46*Math.sin(phase*6.7+side));
   heave+=y;roll+=side*y;pitch-=front*y;
   a.position.y=.39+y;
   a.rotation.x=o.spin;
   if(front>0)a.rotation.y+=(j.turn*.54*(1+.1*side*j.turn)-a.rotation.y)*k;
  }
  if(j.bump>(o.lastBump||0)+.16){
   o.hop=Math.max(o.hop||0,1.95*j.bump);o.pitchKick=j.bump*(j.v<0?1:-1);
   o.rollKick=(j.hitSide||0)*j.bump;
  }
  o.lastBump=j.bump;
  o.hop=(o.hop||0)-dt*12;
  o.height=(o.height||0)+dt*o.hop;
  if(o.height<=0){o.height=0;o.hop=o.hop<-.7?-o.hop*.29:0}
  root.position.y=o.height;
  o.pitchKick=(o.pitchKick||0)*Math.exp(-dt*8);o.rollKick=(o.rollKick||0)*Math.exp(-dt*7);
  body.position.y=suspension('bounce',heave*.25+j.bump*.13,22);

  body.rotation.z=suspension('roll',roll*.27+j.yawRate*j.v*.005+o.rollKick*.19,13);
  body.rotation.x=suspension('pitch',pitch*.22-j.accel*.006+o.pitchKick*.14,16);
  if(lamp.isEnabled()!==j.lights)lamp.setEnabled(j.lights);
  lamp.intensity=3;
  if(o.hp!==j.hp){paint.diffuseColor=B.Color3.FromHexString(j.id?'#807a60':'#535b39').scale(.22+.0078*j.hp);o.hp=j.hp}
  if(j.hp<35&&(o.smoke=(o.smoke||0)-dt)<=0&&f.effects.length<45){
   o.smoke=.28;
   const a=f.ball('exhaust',j.x+Math.sin(j.yaw),1.12,j.z+Math.cos(j.yaw),.32,.32,.32,'blastSmoke',false);
   f.effects.push({mesh:a,kind:'smoke',life:1.3,dx:.24,dz:.1});
  }
  if(!ctx)continue;
  const d=Math.hypot(j.x-p.x,j.z-p.z);
  if(o.gain&&(!j.seats[0]||d>32)){for(const n of o.notes)n.stop();o.gain.disconnect();o.gain=null}
  if(!o.gain&&j.seats[0]&&d<30){
   const g=o.gain=ctx.createGain(),filter=ctx.createBiquadFilter();filter.frequency.value=240;
   g.gain.value=0;filter.connect(g).connect(ctx.destination);
   o.notes=[1,1.51].map(()=>{const a=ctx.createOscillator();a.type='sawtooth';a.connect(filter);a.start();return a});
  }
  if(o.gain){
   o.gain.gain.setTargetAtTime(!muted&&j.seats[0]?.1*Math.max(0,1-d/30):0,ctx.currentTime,.08);
   o.notes.forEach((a,i)=>a.frequency.setTargetAtTime((i?1.51:1)*(34+o.speed*4.7+Math.max(0,j.accel)*1.7+j.bump*9),ctx.currentTime,.08));
  }
 }
}
export function silence(f){for(const o of f?.motors||[])if(o.gain){o.gain.gain.cancelScheduledValues(0);o.gain.gain.value=0}}
