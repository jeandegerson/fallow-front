// Continuous low-poly sleeve/trouser geometry. Rings turn with the limb,
// so elbows/knees crease rather than opening gaps between rigid pieces.
const sections={
 sleeve:[[-.045,.002,.002],[.025,.075,.077],[.09,.088,.081],[.31,.082,.079],[.44,.071,.068],[.5,.068,.065],[.56,.071,.069],[.73,.073,.068],[.91,.056,.053],[1,.050,.047]],
 trousers:[[0,.102,.105],[.12,.110,.112],[.30,.103,.102],[.43,.082,.086],[.5,.078,.082],[.57,.080,.085],[.70,.092,.093],[.82,.082,.082],[.92,.067,.069],[1,.059,.060]]
};
export function garmentDefinition(arm){
 const profile=arm?sections.sleeve:sections.trousers,N=10,indices=[],uvs=[],colors=[];
 for(let i=0;i<profile.length;i++){
  const [t]=profile[i];
  for(let k=0;k<=N;k++){
   uvs.push(k/N,Math.max(0,t));
   // Baked crease and dirty knee/cuff tint, without per-character textures.
   const shade=(i===0?.85:1)*(i===4?.88:i===5?.94:1)*(arm?1:t>.82?.72:1);
   const v=shade*(.96+.04*Math.cos(k*2*Math.PI/N));
   colors.push(v,v,v,1);
   if(i&&k){const n=i*(N+1)+k;indices.push(n-N-2,n-1,n,n-N-2,n,n-N-1)}
  }
 }
 return {profile,N,indices,uvs,colors};
}
const norm=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]};
export function writeGarment(def,a,b,c,out){
 const {profile,N}=def;
 const upper=norm(b.x-a.x,b.y-a.y,b.z-a.z),lower=norm(c.x-b.x,c.y-b.y,c.z-b.z);
 // Stable lateral reference orthogonal to the averaged limb direction.
 for(let i=0;i<profile.length;i++){
  const [t,rx,rz]=profile[i],p=t<=.5?a:b,q=t<=.5?b:c,u=t<=.5?t*2:(t-.5)*2;
  const centre=[p.x+(q.x-p.x)*u,p.y+(q.y-p.y)*u,p.z+(q.z-p.z)*u];
  const blend=Math.max(0,Math.min(1,(t-.36)/.28));
  const d=norm(upper[0]*(1-blend)+lower[0]*blend,upper[1]*(1-blend)+lower[1]*blend,upper[2]*(1-blend)+lower[2]*blend);
  const mix=Math.max(0,Math.min(1,(Math.abs(d[0])-.87)/.12));
  const ref=[1-mix,0,mix],dot=ref[0]*d[0]+ref[1]*d[1]+ref[2]*d[2];
  const r=norm(ref[0]-dot*d[0],ref[1]-dot*d[1],ref[2]-dot*d[2]);
  const v=[r[1]*d[2]-r[2]*d[1],r[2]*d[0]-r[0]*d[2],r[0]*d[1]-r[1]*d[0]];
  for(let k=0;k<=N;k++){
   const angle=k*Math.PI*2/N,x=rx*Math.sin(angle),z=rz*Math.cos(angle),at=(i*(N+1)+k)*3;
   out[at]=centre[0]+r[0]*x+v[0]*z;out[at+1]=centre[1]+r[1]*x+v[1]*z;out[at+2]=centre[2]+r[2]*x+v[2]*z;
  }
 }
 return out;
}
