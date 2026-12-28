// Static game-map navigation. Shared by practice NPCs; no per-frame mesh scans.
const INF=1e9;
export class NavGrid{
 constructor(world,walls,step=1.2,margin=.58){
  this.world=world;this.walls=walls;this.step=step;this.margin=margin;
  this.x0=-world.x+step;this.z0=-world.z+step;this.cols=Math.floor((world.x*2-step*2)/step)+1;this.rows=Math.floor((world.z*2-step*2)/step)+1;
  this.count=this.cols*this.rows;this.open=new Uint8Array(this.count);this.edges=new Uint8Array(this.count);
  this.dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  for(let k=0;k<this.count;k++){const p=this.point(k);this.open[k]=Number(this.clear(p,p));}
  for(let k=0;k<this.count;k++)if(this.open[k]){
   const x=k%this.cols,z=Math.floor(k/this.cols),p=this.point(k);
   for(let d=0;d<8;d++){const [dx,dz]=this.dirs[d],j=this.index(x+dx,z+dz);if(j>=0&&this.open[j]&&this.clear(p,this.point(j)))this.edges[k]|=1<<d}
  }
 }
 index(x,z){return x>=0&&z>=0&&x<this.cols&&z<this.rows?z*this.cols+x:-1}
 point(k){return{x:this.x0+k%this.cols*this.step,z:this.z0+Math.floor(k/this.cols)*this.step}}
 clear(a,b,margin=this.margin){
  const {x:wx,z:wz}=this.world;
  if(Math.max(Math.abs(a.x),Math.abs(b.x))>wx-margin||Math.max(Math.abs(a.z),Math.abs(b.z))>wz-margin)return false;
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const o of this.walls){
   const l=o.x-o.w/2-margin,r=o.x+o.w/2+margin,t=o.z-o.d/2-margin,u=o.z+o.d/2+margin;
   if(Math.max(a.x,b.x)<l||Math.min(a.x,b.x)>r||Math.max(a.z,b.z)<t||Math.min(a.z,b.z)>u)continue;
   let lo=0,hi=1;
   if(Math.abs(dx)<1e-8){if(a.x<l||a.x>r)continue}else{let v=(l-a.x)/dx,w=(r-a.x)/dx;lo=Math.max(lo,Math.min(v,w));hi=Math.min(hi,Math.max(v,w))}
   if(Math.abs(dz)<1e-8){if(a.z<t||a.z>u)continue}else{let v=(t-a.z)/dz,w=(u-a.z)/dz;lo=Math.max(lo,Math.min(v,w));hi=Math.min(hi,Math.max(v,w))}
   if(lo<=hi)return false;
  }
  return true;
 }
 nearest(p,requireClear=true){
  const x=Math.round((p.x-this.x0)/this.step),z=Math.round((p.z-this.z0)/this.step);
  let best=-1,dist=INF;
  for(let radius=0;radius<=5;radius++){
   for(let j=z-radius;j<=z+radius;j++)for(let i=x-radius;i<=x+radius;i++){
    const k=this.index(i,j);if(k<0||!this.open[k]||Math.max(Math.abs(i-x),Math.abs(j-z))!==radius)continue;
    const q=this.point(k),d=Math.hypot(q.x-p.x,q.z-p.z);
    if(d<dist&&(!requireClear||this.clear(p,q,.36))){dist=d;best=k}
   }
   if(best>=0&&radius>=2)return best;
  }
  return best;
 }
 route(a,b){
  if(this.clear(a,b,.48))return [{x:b.x,z:b.z}];
  const first=this.nearest(a),last=this.nearest(b,false);if(first<0||last<0)return [];
  const gx=last%this.cols,gz=Math.floor(last/this.cols),h=k=>Math.hypot(k%this.cols-gx,Math.floor(k/this.cols)-gz);
  const g=new Float32Array(this.count);g.fill(INF);g[first]=0;
  const prev=new Int32Array(this.count);prev.fill(-1);const done=new Uint8Array(this.count),heap=[];
  const push=(k,f)=>{let i=heap.length;heap.push({k,f});while(i){let p=(i-1)>>1;if(heap[p].f<=f)break;heap[i]=heap[p];i=p}heap[i]={k,f}};
  const pop=()=>{const out=heap[0],tail=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=tail.f)break;heap[i]=heap[c];i=c}heap[i]=tail}return out.k};
  push(first,h(first));let reached=false;
  while(heap.length){const k=pop();if(done[k])continue;done[k]=1;if(k===last){reached=true;break}
   const x=k%this.cols,z=Math.floor(k/this.cols);
   for(let d=0;d<8;d++)if(this.edges[k]&(1<<d)){
    const [dx,dz]=this.dirs[d],j=this.index(x+dx,z+dz);if(done[j])continue;
    const cost=g[k]+(d<4?1:Math.SQRT2);if(cost+1e-5<g[j]){g[j]=cost;prev[j]=k;push(j,cost+h(j))}
   }
  }
  if(!reached)return [];
  const points=[];for(let k=last;k>=0;k=prev[k]){points.push(this.point(k));if(k===first)break}points.reverse();
  if(this.clear(points.at(-1),b,.48))points.push({x:b.x,z:b.z});
  // Remove unnecessary grid turns, but verify every shortcut against the scenery.
  const route=[];let from=a,i=0;while(i<points.length){
   let j=points.length-1;while(j>i&&!this.clear(from,points[j],.48))j--;
   if(!this.clear(from,points[j],.36))return [];
   route.push(points[j]);from=points[j];i=j+1;
  }
  return route;
 }
}
