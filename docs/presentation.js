// Presentation only: this never feeds the simulation, cursor, input, or hit logic.
import {rayBox} from './sim.js?v=35';
import {avatarProfile} from './cover-pose.js?v=28';
export function opponentInView(observer, eye, yaw, pitch, players, walls, wasReady=false){
 const dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
 const slope=Math.tan((wasReady?12:8)*Math.PI/180);
 for(const q of players){
  if(!q.alive||q.id===observer.id||q.team===observer.team)continue;
  const bx=q.x-eye.x,bz=q.z-eye.z;
  if(bx*bx+bz*bz>55*55)continue;
  const profile=avatarProfile(q);
  for(const [y,ox,oz] of [[profile.torso,profile.torsoX,profile.torsoZ],[profile.head,profile.headX,profile.headZ]]){
   const x=bx+ox,z=bz+oz;
   const h=y-eye.y,t=x*dx+h*dy+z*dz;
   if(t<.4)continue;
   const radial=Math.sqrt(Math.max(0,x*x+h*h+z*z-t*t));
   if(radial>.28+t*slope)continue;
   // The visual cue must not reveal a figure hidden by scenery.
   const len=Math.hypot(x,h,z);
   if(walls.some(w=>rayBox(eye.x,eye.y,eye.z,x/len,h/len,z/len,w)<len-.12))continue;
   return true;
  }
 }
 return false;
}
export function blendPose(value,target,dt,up=15,down=8){
 return target+(value-target)*Math.exp(-Math.max(0,dt)*(target>value?up:down));
}

// Closed-form damped spring, stable at a variable rendering cadence.
export function spring(value,velocity,target,dt,omega=18,damping=.68){
 dt=Math.max(0,Math.min(.18,dt));
 const d=Math.min(.99,Math.max(.05,damping)),wd=omega*Math.sqrt(1-d*d),offset=value-target;
 const a=offset,b=(velocity+d*omega*offset)/wd,e=Math.exp(-d*omega*dt),c=Math.cos(wd*dt),s=Math.sin(wd*dt);
 return [target+e*(a*c+b*s),e*((-a*wd*s+b*wd*c)-d*omega*(a*c+b*s))];
}
export function strideSample(phase,running){
 const u=((phase%1)+1)%1,stance=.64-.16*running;
 if(u<stance)return {travel:1-2*u/stance,lift:0,roll:Math.max(0,(u/stance-.66)/.34),planted:true};
 const x=(u-stance)/(1-stance),ease=x*x*(3-2*x),tangent=-2*(1-stance)/stance;
 const travel=-1+2*ease+tangent*(2*x*x*x-3*x*x+x);
 return {travel,lift:Math.sin(Math.PI*x)**1.15,roll:Math.cos(Math.PI*x),planted:false};
}
// Joint geometry is an animation constraint, not a gameplay collision.
export function twoBoneMid(a,b,hint,l1,l2){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,raw=Math.hypot(dx,dy,dz);
 const length=Math.max(.0001,raw),ux=dx/length,uy=dy/length,uz=dz/length;
 const d=Math.min(l1+l2-.001,Math.max(Math.abs(l1-l2)+.001,length));
 const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 let hx=hint.x-a.x,hy=hint.y-a.y,hz=hint.z-a.z,project=hx*ux+hy*uy+hz*uz;
 hx-=project*ux;hy-=project*uy;hz-=project*uz;
 let n=Math.hypot(hx,hy,hz);
 if(n<.0001){hx=-uz;hy=0;hz=ux;n=Math.hypot(hx,hz);if(n<.0001){hx=1;hy=0;hz=0;n=1}}
 return {x:a.x+ux*along+hx/n*height,y:a.y+uy*along+hy/n*height,z:a.z+uz*along+hz/n*height};
}
