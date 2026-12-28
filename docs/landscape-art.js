// Environmental art adapted from The Coming World v1.103 render.js.
// World layout remains independent of this deterministic art noise.
const table=new Float32Array(65536);let state=27;
for(let i=0;i<table.length;i++){state=(Math.imul(1664525,state)+1013904223)>>>0;table[i]=state/4294967296}
const hash=(x,y)=>table[(x&255)+((y&255)<<8)];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
export function noise(x,y){const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)}
export function groundTone(x,z){
 const patch=noise(x*.073+12,z*.073+31),grain=noise(x*.24+90,z*.24-17),moist=noise(x*.031-41,z*.031+2);
 return [(.73+.37*patch+.14*grain)*(.95+.05*moist),(.74+.32*patch+.13*grain)*(1-.06*moist),(.70+.27*patch+.12*grain)*(1-.04*moist)];
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const edge=t=>Math.abs(t-Math.floor(t)-.5)*2;
export function surfacePixels(kind,base,size=256){
 const col=rgb(base),pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x*256/size,v=y*256/size;
  const n=noise(7+u*.079,3+v*.085),patch=noise(u*.024+2,v*.024+6)-.5;
  let grain=.83+n*.25+hash(x+32,y+58)*.12+patch*.38,tint=[1,1,1];
  if(kind==='wornRoad'){
   // Compact dirt, old setts, gravel and wet irregular seams, painted into one tile.
   const coarse=noise(u*.22+21,v*.24+13),fine=hash(x+59,y+97),wear=noise(u*.034+60,v*.045-15);
   const rowish=(v+5*n)/22,row=Math.floor(rowish),colish=(u+4*n)/27+row*.51;
   const seam=smooth(clamp((Math.max(edge(rowish),edge(colish))-.82)*5)),stone=smooth(clamp((wear-.43)*2.5));
   grain=(.72+coarse*.27+fine*.27+patch*.19)*(.91+n*.15);grain*=mix(1,.79+.31*(1-seam),stone);
   tint=[1.018+.12*(1-wear),.99+.04*wear,.94+.12*wear];
  }else if(kind==='stone'||kind==='cobbles'){
   const road=kind==='cobbles',rowish=(v+4*(n-.5)+patch*5)/(road?13:25),row=Math.floor(rowish);
   const width=256/((road?11:6)+((row+16)%3)),column=(u+5*patch+3*n)/width+row*.47;
   const dx=edge(column),dy=edge(rowish),e=Math.max(dx,dy)+.19*dx*dy;
   const pits=noise(u*.29+91,v*.31-9),weather=noise(u*.047-50,v*.052+4);
   grain*= (.65+.55*noise(32+Math.floor(column)*.71,31+row*.77))*mix(1.12,.46,smooth(clamp((e-.80)*4)))*(.79+.24*pits+.22*weather);
   const moss=smooth(clamp((patch+.08)*2.6))*.34;
   tint=[1-.10*moss,1+.15*moss,1-.13*moss];
  }else if(kind==='plank'||kind==='bark'){
   const stripe=noise(u*.56,v*.045),line=edge((u+2*n)/32);
   grain*=.64+stripe*.50+noise(u*.19,v*.037+31)*.14;
   if(kind==='plank')grain*=mix(1,.61,smooth(clamp((line-.88)*6)));
   else grain*=.72+.40*noise(u*.16,v*.022+11);
  }else if(kind==='roof'){
   const row=(v+n*2)/21,ix=(u+Math.floor(row)*15)/32;
   grain*=mix(1.10,.45,smooth(clamp((Math.max(edge(row),edge(ix))-.83)*6)))*(.76+.44*noise(Math.floor(ix)+71,Math.floor(row)-19));
  }else if(kind==='grass'||kind==='leaf'){
   const tuft=noise(u*.30+5,v*.30-8),clump=noise(u*.047+51,v*.05+1);
   grain*=.68+tuft*.25+clump*.38;
   tint=[.98+.12*patch,1.0+.09*patch,.95+.10*patch];
  }else if(kind==='earth'||kind==='mud'){
   grain*=.84+patch*.55+noise(u*.29+8,v*.29+2)*.23;
   tint=[1.02+.12*patch,.98+.06*patch,.93-.07*patch];
  }else if(kind==='plaster'){
   grain*=.76+.28*noise(u*.043+55,v*.07)+.24*patch+.12*noise(u*.21,v*.29);
   tint=[1,.99,.94];
  }else if(kind==='cloth'){
   grain*=.92+.12*noise(u*.9,v*.18);
  }
  const i=4*(y*size+x);for(let k=0;k<3;k++)pixels[i+k]=Math.round(Math.max(0,Math.min(255,col[k]*grain*tint[k])));pixels[i+3]=255;
 }
 // Blend opposite edge bands into one shared tile seam, for all diffuse maps.
 const copy=pixels.slice(),band=Math.max(2,Math.round(size*.045));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const wx=.5*(1-smooth(clamp(Math.min(x,size-1-x)/band))),wy=.5*(1-smooth(clamp(Math.min(y,size-1-y)/band)));
  if(!wx&&!wy)continue;
  for(let k=0;k<3;k++){
   const at=(a,b)=>copy[(b*size+a)*4+k],xx=size-1-x,yy=size-1-y;
   pixels[(y*size+x)*4+k]=Math.round(mix(mix(at(x,y),at(xx,y),wx),mix(at(x,yy),at(xx,yy),wx),wy));
  }
 }
 return pixels;
}
// Same uneven crown ring structure and local woodland field as TCW.
const crownRings={
 spruce:[[0,.90],[.17,1],[.31,.55],[.27,.83],[.50,.42],[.45,.62],[.73,.25],[.67,.40],[1,.015]],
 fir:[[0,.88],[.12,1],[.36,.47],[.30,.67],[.60,.30],[.53,.44],[.80,.14],[1,.015]],
 pine:[[0,.22],[.19,.73],[.37,1],[.67,.91],[.87,.68],[1,.21]],
 oak:[[0,.32],[.20,.76],[.43,1],[.69,.96],[.91,.63],[1,.20]],
 beech:[[0,.27],[.18,.54],[.41,.88],[.72,1],[.91,.65],[1,.12]],
 birch:[[0,.16],[.23,.51],[.43,.75],[.66,.84],[.87,.56],[1,.08]],
 chestnut:[[0,.36],[.22,.79],[.52,1],[.77,.80],[.94,.49],[1,.16]]
};
export function woodlandStyle(x,z){
 const stand=noise(x*.028+109,z*.028-73),age=noise(x*.048-91,z*.048+91),grain=noise(x*.47+19,z*.47-15),mixField=noise(x*.081,z*.081);
 const needle=noise(x*.043+23,z*.043+9)<.44;
 const kind=needle?(stand<.38?'pine':stand>.64?'fir':'spruce'):(stand<.33?'birch':stand>.69?'oak':mixField>.58?'chestnut':'beech');
 return {kind,width:(kind==='birch'||kind==='fir'?.69:kind==='oak'||kind==='pine'?1.12:.89)*(.78+.46*age)*(.82+.36*grain),height:(.82+.38*age)*(.92+.16*grain),angle:grain*Math.PI*2,tone:kind==='birch'?2:kind==='oak'?0:kind==='chestnut'?2:needle?0:3};
}
export function crownGeometry(kind){
 const rings=crownRings[kind]||crownRings.oak,positions=[],indices=[],uvs=[],sides=7,needle=kind==='spruce'||kind==='fir';
 for(const [row,[h,r]] of rings.entries())for(let j=0;j<sides;j++){
  const a=j*Math.PI*2/sides+row*.11,scallop=1+(needle?.085:.15)*Math.sin(a*3+row*.96)+.045*Math.cos(a*5-row);
  positions.push(Math.cos(a)*r*scallop+(needle?.035:.13)*Math.sin(h*4.1+1)*h,h+(row&&row<rings.length-1?.022*Math.sin(a*2+row):0),Math.sin(a)*r*scallop+(needle?.022:.10)*Math.cos(h*4.6)*h);
  uvs.push(j/(sides-1),h);
  if(row){const k=row*sides+j,n=row*sides+(j+1)%sides;indices.push(k-sides,k,n,n,n-sides,k-sides)}
 }
 for(let i=1;i<sides-1;i++){indices.push(0,i,i+1);const t=(rings.length-1)*sides;indices.push(t,t+i+1,t+i)}
 return {positions,indices,uvs};
}
export function skyTint(x,y,z){
 const len=Math.hypot(x,y,z)||1;x/=len;y/=len;z/=len;
 const h=Math.max(0,y),u=x/(h+.16)*2.5,v=z/(h+.16)*3.7;
 const cloud=noise(u,v)*.67+noise(2.25*u+7,2.25*v)*.33;
 const ramp=(a,b,t)=>smooth(clamp((t-a)/(b-a)));
 const height=ramp(.015,.68,h),mist=ramp(0,.19,h);
 const glow=Math.max(0,(-.76*x+.186*y+.61*z))**11,veil=ramp(.39,.69,cloud)*.86;
 return [0,1,2].map(j=>{
  const base=mix([.31,.35,.42][j],[.09,.125,.205][j],height)+[.07,.048,.025][j]*glow;
  const grey=mix([.32,.36,.43][j],[.15,.19,.27][j],ramp(.42,.84,cloud))+[.065,.04,.02][j]*glow;
  return clamp(mix([.315,.35,.415][j],mix(base,grey,veil),mist));
 });
}

// Alpha-tested leaf pattern, original pixel artwork rather than imported game assets.
export function foliagePixels(size=128){
 const out=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size*18,v=y/size*18,ix=Math.floor(u),iy=Math.floor(v);
  let leaf=0,shade=.28;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const a=ix+i,b=iy+j,cx=a+.15+.7*hash(a%18,b%18),cy=b+.12+.76*hash(a+28,b+45),r=hash(a+61,b+70)*Math.PI;
   const dx=u-cx,dy=v-cy,xx=dx*Math.cos(r)+dy*Math.sin(r),yy=-dx*Math.sin(r)+dy*Math.cos(r);
   const d=(xx/.57)**2+(yy/.33)**2;if(d<1){leaf=1;shade=Math.max(shade,.52+.37*hash(a+79,b+90)+.12*(1-d));}
  }
  const k=(y*size+x)*4;out[k]=Math.round(220*shade);out[k+1]=Math.round(220*shade);out[k+2]=Math.round(194*shade);out[k+3]=leaf?255:0;
 }
 return out;
}
// Small precomputed light decal, not an additional real-time light source.
export function glowPixels(size=64){
 const p=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const r=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1),a=Math.max(0,1-r);
  const k=(y*size+x)*4;p[k]=236;p[k+1]=164;p[k+2]=82;p[k+3]=Math.round(255*a*a*.52);
 }return p;
}
export function roadTone(x,z,width,isMain){
 const across=Math.abs(isMain?x:z)/(width/2),along=isMain?z:x,worn=noise(along*.08+27,across*2+.8);
 const t=.79+.22*worn+.08*noise(x*.46+63,z*.42+90)-.13*Math.exp(-(((across-.40)/.13)**2));
 return [t*1.05,t,t*.96,1];
}
