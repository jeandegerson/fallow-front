// Bounded cosmetic particles and contact responses for the fictional game.
// These functions are independent of health, collision rules and input.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function floorContact(p,old,floor,rebound=.13,friction=.60){
 if(p.y>=floor)return false;
 const vx=p.x-old.x,vy=p.y-old.y,vz=p.z-old.z;
 p.y=floor;old.y=floor-Math.max(0,-vy*rebound);
 old.x=p.x-vx*friction;old.z=p.z-vz*friction;
 return true;
}
export function separate(a,b,distance){
 let x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,n=Math.hypot(x,y,z);
 if(n>=distance)return false;
 if(n<1e-6){x=1;y=z=0;n=1e-6}
 const k=(distance-n)*.5/(n===1e-6?1:n);
 if(n===1e-6){a.x-=distance*.5;b.x+=distance*.5;return true}
 a.x-=x*k;a.y-=y*k;a.z-=z*k;b.x+=x*k;b.y+=y*k;b.z+=z*k;return true;
}
export class ImpactParticles {
 constructor(cap=90){this.cap=cap;this.particles=[];this.seed=5927;}
 random(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296;}
 add(p){if(this.particles.length>=this.cap)this.particles.shift();this.particles.push(p)}
 burst(kind,point,dx=0,dz=0,count=6){
  const r=()=>this.random(),len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
  for(let i=0;i<count;i++){
   const blood=kind==='blood',size=(blood?.033:.032)+r()*(blood?.031:.038),life=blood&&i===0?1.15:(blood?.35:.23)+r()*(blood?.28:.27);
   this.add({kind,x:point.x,y:Math.max(.035,point.y),z:point.z,vx:dx*(.35+r()*.85)+(r()-.5)*1.7,vy:.5+r()*1.8,vz:dz*(.35+r()*.85)+(r()-.5)*1.7,size,life,maxLife:life,mark:blood&&i===0,shade:r()});
  }
 }
 step(dt){
  dt=clamp(dt,0,.15);const next=[];
  for(const p of this.particles){
   p.life-=dt;if(p.life<=0)continue;
   if(p.kind!=='spot'){
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    p.vy-=dt*(p.kind==='blood'?8.8:4.5);p.vx*=Math.exp(-dt*2);p.vz*=Math.exp(-dt*2);
    if(p.y<.04){
     if(p.mark){p.kind='spot';p.y=.039;p.size=.056+p.shade*.041;p.life=p.maxLife=5.5;}
     else continue;
    }
   }
   next.push(p);
  }
  this.particles=next;
 }
 clear(){this.particles=[];}
}
