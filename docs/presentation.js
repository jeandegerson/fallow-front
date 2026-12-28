// Presentation only: this never feeds the simulation, cursor, input, or hit logic.
import {rayBox} from './sim.js';
export function opponentInView(observer, eye, yaw, pitch, players, walls, wasReady=false){
 const dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
 const slope=Math.tan((wasReady?12:8)*Math.PI/180);
 for(const q of players){
  if(!q.alive||q.id===observer.id||q.team===observer.team)continue;
  const x=q.x-eye.x,z=q.z-eye.z;
  if(x*x+z*z>55*55)continue;
  for(const y of [q.crouch?.73:1.12,q.crouch?1.08:1.62]){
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
