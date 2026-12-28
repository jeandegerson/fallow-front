const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export const fleet=()=>[0,1].map(id=>({id,x:id?-2:2,z:id?46:-46,yaw:id?Math.PI:0,v:0,turn:0,wheel:0,seats:[null,null,null,null],hp:100,lights:false,bump:0}));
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
export function drive(m,dt,blocked){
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
  const gas=i.mz||0;
  j.turn+=((i.mx||0)-j.turn)*Math.min(1,dt*7);
  const max=j.hp<35?6:13;
  j.v=clamp(j.v+(gas?gas*(gas*j.v<0?14:6)*dt:-Math.sign(j.v)*Math.min(Math.abs(j.v),dt*(driver?3:10))),-5,max);
  j.bump*=Math.exp(-dt*6);
  const next={...j,yaw:j.yaw+j.turn*clamp(j.v*.33,-1.65,1.65)*dt};
  Object.assign(next,point(next,0,j.v*dt));
  const other=m.cars[1-j.id];
  if([-1,0,1].some(k=>{const q=point(next,0,k);return blocked(q.x,q.z,.89)||[-1,0,1].some(h=>distance(q,point(other,0,h))<1.79)})){
   if(Math.abs(j.v)>6){damage(m,j,12,blocked);j.bump=1}
   j.v=0;
  }else{j.x=next.x;j.z=next.z;j.yaw=next.yaw;j.wheel+=j.v*dt/.39}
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
