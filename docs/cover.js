// Authored/generated hiding places for the fictional map's NPC presentation.
// Markers use only the game's simple collision shapes and visible character data.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function makeShelters(nav,walls){
 const result=[];
 for(let i=0;i<walls.length;i++){
  const o=walls[i];if(o.h<.75)continue;
  const pad=.66;
  for(let side=0;side<4;side++){
   const horizontal=side<2,width=horizontal?o.w:o.d,sign=side%2?1:-1;
   const offsets=o.h>=1.5&&width>1?[-width/2+.17,width/2-.17]:width>4?[-width*.28,0,width*.28]:[0];
   for(const along of offsets){
    const p=horizontal?{x:o.x+along,z:o.z+sign*(o.d/2+pad)}:{x:o.x+sign*(o.w/2+pad),z:o.z+along};
    if(nav.clear(p,p,.58)&&!result.some(q=>dist(p,q)<.7))result.push({...p,id:result.length,object:i});
   }
  }
 }
 return result;
}
export function shelterQuality(point,known,walls,rayBox){
 if(!known)return false;
 const dx=known.x-point.x,dz=known.z-point.z;
 let quality=0;
 for(const sample of [.73,1.02]){
  const dy=(known.y||0)+(known.crouch?1.1:1.5)-sample,length=Math.hypot(dx,dz,dy);
  if(length>.1&&walls.some(o=>rayBox(point.x,sample,point.z,dx/length,dy/length,dz/length,o)<length-.12))quality++;
 }
 return quality;
}
export const sheltered=(point,known,walls,rayBox)=>shelterQuality(point,known,walls,rayBox)>0;

export function chooseShelter({nav,markers,p,known,goal,last,avoid=[],advance=false,reserved=[],walls,rayBox}){
 const candidates=[];
 for(const slot of markers){
  const distance=dist(p,slot);if(distance>17||slot.id===last||avoid.includes(slot.id))continue;
  if(reserved.some(q=>dist(q,slot)<1.6))continue;
  const progress=goal?dist(p,goal)-dist(slot,goal):0;
  const quality=known?shelterQuality(slot,known,walls,rayBox):0;
  if(known&&!quality)continue;
  if(advance&&goal&&progress<1.2)continue;
  if(!known&&(!goal||distance<2.5||progress<2.0))continue;
  // Fictional game pacing: shorter trips and useful forward progress.
  const score=distance-(known?(advance?.65:.15):.85)*progress-quality*1.8;
  candidates.push({slot,score,distance});
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const {slot,distance} of candidates.slice(0,5)){
  if(distance<.75)return slot;
  const route=nav.route(p,slot);if(!route.length)continue;
  const end=route.at(-1);if(dist(end,slot)>.7)continue;
  let length=0,from=p;for(const next of route){length+=dist(from,next);from=next}
  if(length<distance*1.8+3)return slot;
 }
 return null;
}
