const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export const fleet=()=>[0,1].map(id=>({id,x:id?-2:2,z:id?46:-46,yaw:id?Math.PI:0,v:0,turn:0,slip:0,accel:0,yawRate:0,rebound:0,spin:0,shockUntil:0,hitSide:0,wheel:0,seats:[null,null,null,null],hp:100,lights:false,bump:0}));
export function point(j,x,z){
 const c=Math.cos(j.yaw),s=Math.sin(j.yaw);
 return {x:j.x+x*c+z*s,z:j.z-x*s+z*c};
}
export function seat(j,i){return point(j,i%2?.4:-.4,i<2?.12:-.86)}
export function nearby(cars,p){return cars?.find(j=>j.hp>0&&distance(j,p)<3.25&&Math.abs(j.v)<1.5&&j.seats.includes(null))}
export function leave(m,p,blocked,force=false){
 if(!p||p.car==null)return;
 const j=m.cars[p.car];
 if(!force&&Math.abs(j.v)>2)return;
 const side=p.seat%2?1:-1;
 let pos;
 for(const [x,z] of [[side*1.55,0],[-side*1.55,0],[0,-2.45],[0,2.45],[side*1.6,-1],[-side*1.6,-1]]){
  const q=point(j,x,z);
  if(!blocked(q.x,q.z)&&![...m.players.values()].some(f=>f!==p&&f.alive&&distance(f,q)<.65)){pos=q;break}
 }
 if(!pos&&!force)return;
 j.seats[p.seat]=null;
 Object.assign(p,pos||{x:j.x,z:j.z},{car:null,seat:null,rideSpeed:0,y:0,vy:0,vx:0,vz:0,input:{},boardAfter:m.clock+3});
}
function board(j,p,i){
 j.seats[i]=p.id;
 Object.assign(p,{car:j.id,seat:i,yaw:j.yaw,slot:'rifle',crouch:false,sprint:false,aim:false,coverLean:0,coverDepth:0,coverRise:0,throwStart:null,healing:null,progress:0,vy:0,input:{}});
}
export function damage(m,j,n,blocked){
 if(!j.hp)return;
 j.hp=Math.max(0,j.hp-n);
 if(!j.hp){
  j.v=0;j.lights=false;j.respawn=m.clock+90;
  for(const id of [...j.seats])leave(m,m.players.get(id),blocked,true);
  m.events.push({type:'blast',x:j.x,y:.6,z:j.z,id:'car'+j.id});
 }
}
export function hitCar(m,p,r,ray,blocked){
 const len=Math.hypot(r.x-r.ox,r.y-r.oy,r.z-r.oz);
 if(!len)return;
 let t=len,target;
 for(const j of m.cars){
  if(p.car===j.id)continue;
  const c=Math.cos(j.yaw),s=Math.sin(j.yaw),x=r.ox-j.x,z=r.oz-j.z;
  const d=ray(x*c-z*s,r.oy,x*s+z*c,r.dx*c-r.dz*s,(r.y-r.oy)/len,r.dx*s+r.dz*c,{x:0,z:0,w:1.63,d:3.55,h:1.07});
  if(d<t){t=d;target=j}
 }
 if(target){
  r.hit=null;r.x=r.ox+r.dx*t;r.z=r.oz+r.dz*t;r.y=r.oy+(r.y-r.oy)*t/len;
  damage(m,target,5,blocked);
 }
}
function impact(m,j,p,driver,blocked){
 const speed=Math.abs(j.v),sign=Math.sign(j.v),dx=Math.sin(j.yaw)*sign,dz=Math.cos(j.yaw)*sign;
 const side=Math.sign((p.x-j.x)*dz-(p.z-j.z)*dx)||1;
 const e={type:'impact',id:p.id,by:driver?.id,x:p.x,z:p.z,y:p.y,yaw:p.yaw,dx:dx+.38*side*dz,dz:dz-.38*side*dx,carId:j.id,impact:speed};
 p.immuneCar=m.clock+2;j.bump=1;j.v*=.78;
 const friendly=driver?.team===p.team;
 for(let i=0;i<14;i++){
  const x=p.x+.11*side*dz+.055*dx,z=p.z-.11*side*dx+.055*dz;
  if(!blocked(x,z)){p.x=x;p.z=z}
 }
 if(speed<2.5)return;
 Object.assign(p,{stunned:m.clock+1.45,input:{},vx:0,vz:0,healing:null,progress:0,aim:false,reloadUntil:0});
 if(!friendly&&(speed>=10||p.wounded)){
  p.alive=false;p.wounded=false;p.deaths++;p.respawnAt=m.clock+4;e.type='down';p.hp=0;
  if(driver){driver.kills++;m.score[driver.team]++}
 }else if(!friendly&&speed>=5){p.wounded=true;p.hp=40;p.slot='wounded';m.brains.reset(p.id)}
 m.events.push(e);
}
export function drive(m,dt,blocked,walls){
 for(const p of m.players.values()){
  const i=p.input||{};
  if(i.ride&&i.ride!==p.ride){
   p.ride=i.ride;
   if(p.car!=null)leave(m,p,blocked);
   else if(p.alive&&!p.wounded&&!(p.stunned>m.clock)&&!p.y){
    const j=nearby(m.cars,p);
    if(j){
     let clear=true;
     for(let n=1;n<6;n++)if(blocked(p.x+(j.x-p.x)*n/6,p.z+(j.z-p.z)*n/6,.08))clear=false;
     if(clear)board(j,p,j.seats.indexOf(null));
    }
   }
  }
  if(p.car!=null&&(!p.alive||p.wounded))leave(m,p,blocked,true);
 }
 for(const j of m.cars){
  if(!j.hp&&m.clock>=j.respawn){
   const home=fleet()[j.id];
   if(distance(home,m.cars[1-j.id])>4)Object.assign(j,home);
  }
  const driver=m.players.get(j.seats[0]),i=driver?.input||{};
  if(i.light&&i.light!==driver.light){driver.light=i.light;j.lights=!j.lights}
  if(j.hp)integrate(m,j,dt,i,driver,blocked,[...walls,m.cars[1-j.id]]);
  for(const p of m.players.values()){
   if(!p.alive)continue;
   if(p.car===j.id){
    Object.assign(p,seat(j,p.seat),{rideSpeed:j.v,y:.12,vy:0,vx:0,vz:0,moving:false,yaw:p.seat===0?j.yaw:p.input.yaw??j.yaw});
    if(p.bot&&(!driver||j.hp<25||Math.abs(j.v)<1&&m.clock>p.rideUntil))leave(m,p,blocked);
   }else if(p.car==null&&distance(j,p)<3.3){
    if(driver&&!driver.bot&&p.bot&&p.team===driver.team&&!p.wounded&&!p.healing&&!(p.boardAfter>m.clock)&&Math.abs(j.v)<1&&j.seats.includes(null)){
     board(j,p,j.seats.indexOf(null));p.rideUntil=m.clock+8;continue;
    }
    const c=Math.cos(j.yaw),s=Math.sin(j.yaw),x=(p.x-j.x)*c-(p.z-j.z)*s,z=(p.x-j.x)*s+(p.z-j.z)*c;
    if(Math.abs(x)<1.1&&Math.abs(z)<2.04&&!(p.immuneCar>m.clock)){
     if(Math.abs(j.v)>.8&&z*j.v>0&&p.invuln<=m.clock)impact(m,j,p,driver,blocked);
     else{
      const q=Math.abs(x)>.01&&1.1-Math.abs(x)<2.04-Math.abs(z)?point(j,Math.sign(x)*1.11,z):point(j,x,(Math.sign(z)||1)*2.05);
      if(!blocked(q.x,q.z))Object.assign(p,q)
     }
    }
   }
  }
 }
}

// Only nearby, unoccupied CPU infantry volunteer for a human-driven lift.
export function transportInput(m,p,blocked){
 if(p.wounded||p.car!=null||p.healing)return;
 for(const j of m.cars){
  const d=distance(p,j);
  if(!j.hp||d>13)continue;
  const c=Math.cos(j.yaw),s=Math.sin(j.yaw),cross=(p.x-j.x)*c-(p.z-j.z)*s,along=(p.x-j.x)*s+(p.z-j.z)*c;
  if(Math.abs(j.v)>3&&along*j.v>0&&Math.abs(cross)<1.8&&d<Math.abs(j.v)*.88+2){
   const yaw=j.yaw+(cross<0?-1:1)*Math.PI/2;
   if(!blocked(p.x+Math.sin(yaw),p.z+Math.cos(yaw)))return {yaw,pitch:0,mx:0,mz:1,sprint:true};
  }
  const driver=m.players.get(j.seats[0]);
  if(!driver||driver.bot||driver.team!==p.team||Math.abs(j.v)>1||!j.seats.includes(null)||p.boardAfter>m.clock)continue;
  for(let k=1;k<12;k++)if(blocked(p.x+(j.x-p.x)*k/12,p.z+(j.z-p.z)*k/12))return;
  return {yaw:Math.atan2(j.x-p.x,j.z-p.z),pitch:0,mx:0,mz:1};
 }
}
// Separating axes of both oriented footprints. Normal points out of the obstacle.
export function contact(a,b){
 const dx=a.x-b.x,dz=a.z-b.z,w=b.w?b.w/2:.93,l=b.d?b.d/2:1.88;
 if(Math.abs(dx)>w+4||Math.abs(dz)>l+4)return null;
 const c=Math.cos(a.yaw),s=Math.sin(a.yaw),u=Math.cos(b.yaw||0),v=Math.sin(b.yaw||0);
 let depth=Infinity,nx,nz;
 for(const [x,z] of [[c,-s],[s,c],[u,-v],[v,u]]){
  const d=x*dx+z*dz;
  const overlap=.93*Math.abs(c*x-s*z)+1.88*Math.abs(s*x+c*z)+w*Math.abs(u*x-v*z)+l*Math.abs(v*x+u*z)-Math.abs(d);
  if(overlap<=0)return null;
  if(overlap<depth){depth=overlap;nx=x*Math.sign(d||1);nz=z*Math.sign(d||1)}
 }
 return {depth,nx,nz};
}
export function integrate(m,j,dt,i,driver,blocked,walls){
 const bouncing=j.rebound>m.clock;
 const gas=bouncing?0:i.mz||0,start=j.v,speed=Math.abs(start);
 const road=Math.abs(j.x)<4.4||Math.abs(j.z)<3.25;
 const grip=road?1:.76,cap=j.hp<35?6:road?14:11;
 const wanted=(i.mx||0)/(1+speed*.042);
 j.turn+=(wanted-j.turn)*(1-Math.exp(-dt*(wanted?6.8:10)));
 const braking=gas*start<0;
 const drag=bouncing?.75:driver?(road?1.15:2.15)+speed*speed*.008:10;
 const limit=gas<0?5:cap;
 if(braking||Math.abs(gas)<.045||speed>limit+.1){
  j.v-=Math.sign(start)*Math.min(speed,dt*(braking?13*grip:drag));
 }else j.v=clamp(start+dt*gas*grip*(6.3-3.5*Math.min(1,speed/limit)),-5,cap);
 const omega=j.v*Math.tan(.54*j.turn)/2.21;
 j.yawRate=(j.yawRate||0)+(omega-(j.yawRate||0))*(1-Math.exp(-dt*10*grip));
 if(Math.abs(j.v)<.1)j.yawRate=0;
 j.slip=((j.slip||0)-j.v*j.yawRate*dt)*Math.exp(-dt*(bouncing?2.2:9)*grip);
 j.spin*=Math.exp(-dt*3.8);j.bump*=Math.exp(-dt*5);
 const pieces=Math.max(1,Math.ceil(dt*(Math.abs(j.v)+Math.abs(j.slip)+2*Math.abs(j.yawRate))/.19));
 const h=dt/pieces,other=m.cars[1-j.id];
 for(let n=0;n<pieces;n++){
  const angle=j.yaw+(j.yawRate+j.spin)*h,c=Math.cos(angle),s=Math.sin(angle);
  const vx=s*j.v+c*j.slip,vz=c*j.v-s*j.slip;
  const q={x:j.x+vx*h,z:j.z+vz*h,yaw:angle};
  let collision=false;
  for(const o of walls){
   const hit=contact(q,o);if(!hit)continue;
   if(o.bag!=null&&m.broken?.includes(o.bag))continue;
   const {depth,nx,nz}=hit;
   const car=o===other,oc=Math.cos(other.yaw),os=Math.sin(other.yaw);
   const rel=car?other.v*(nx*os+nz*oc)+other.slip*(nx*oc-nz*os):0;
   const closing=Math.max(0,rel-vx*nx-vz*nz);
   const normal=nx*s+nz*c,side=nx*c-nz*s;
   const offset=clamp((o.x-q.x)*nz-(o.z-q.z)*nx,-1,1);
   if(o.bag!=null&&closing>=4.2){
    m.breach(o,j,vx,vz);
    const absorbed=Math.min(3.1,closing*.43);
    j.v+=normal*absorbed;j.slip+=side*absorbed;
    j.bump=.85;j.hitSide=offset;j.spin+=offset*.42;
    continue;
   }
   collision=true;
   q.x+=nx*(depth+.002);q.z+=nz*(depth+.002);
   const restitution=o.bag!=null?.18:clamp(.22+closing*.025,.22,.52);
   const impulse=closing*(1+restitution)/(car&&other.hp?2:1);
   j.v+=normal*impulse;j.slip+=side*impulse;
   j.yawRate*=.32;
   if(closing>1.4){
    j.rebound=m.clock+clamp(.12+closing*.021,.16,.42);
    j.spin=clamp(j.spin+offset*impulse*.095,-1.55,1.55);
   }
   if(car&&other.hp){
    other.v-=impulse*(nx*os+nz*oc);
    other.slip-=impulse*(nx*oc-nz*os);
    other.rebound=j.rebound;other.spin=clamp(other.spin+offset*impulse*.09,-1.55,1.55);
   }
   if(closing>1&&!(j.shockUntil>m.clock)){
    j.bump=Math.min(1,closing/9);j.shockUntil=m.clock+.26;j.hitSide=clamp(side+offset*.5,-1,1);
    m.events.push({type:'crash',x:j.x,z:j.z,strength:j.bump});
    if(car){other.bump=j.bump;other.shockUntil=j.shockUntil}
    if(closing>5){
     const loss=Math.min(55,Math.round((closing-4)*3.5));
     damage(m,j,loss,blocked);if(car)damage(m,other,loss,blocked);
    }
   }
  }
  if(collision&&walls.some(o=>!(o.bag!=null&&m.broken?.includes(o.bag))&&contact(q,o))){j.yawRate=j.spin=0;break}
  j.wheel+=((q.x-j.x)*s+(q.z-j.z)*c)/.39;
  j.x=q.x;j.z=q.z;j.yaw=q.yaw;
  if(!j.hp){j.slip=j.v=0;break}
 }
 j.accel=clamp((j.v-start)/dt,-16,10);
}
