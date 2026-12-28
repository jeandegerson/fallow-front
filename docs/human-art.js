// Original low-poly anatomical study, designed for game character silhouettes.
// Shared mesh and small painted maps; no imported character assets.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const pulse=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
export const shoulderSide=(base,lean)=>{
 const t=clamp(-lean,0,1),s=t*t*(3-2*t);
 return base*(1-2*s);
};
export function faceGeometry(variant=0){
 // Chin, mandible, lips, cheekbones, nose bridge, brows, forehead and cranium.
 const rows=[
  [-.147,.037,.046,.028,0],[-.135,.055,.062,.023,0],[-.112,.070,.076,.015,0],
  [-.090,.076,.083,.009,.003],[-.065,.086,.088,.005,.006],
  [-.043,.092,.088,.004,.029],[-.029,.092,.088,.002,.038],
  [-.014,.088,.088,.000,.023],[.004,.090,.089,0,.016],
  [.024,.094,.094,-.003,.004],[.052,.094,.097,-.006,0],
  [.085,.087,.093,-.008,0],[.114,.069,.076,-.009,0],[.137,.008,.011,-.009,0]
 ];
 const N=24,positions=[],indices=[],uvs=[];
 const width=[1,.955,1.035][variant%3];
 for(let i=0;i<rows.length;i++){
  const [y,rx,rz,z,nose]=rows[i];
  for(let k=0;k<=N;k++){
   const u=k/N,a=(u-.5)*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
   const face=Math.max(0,c),socket=(i===7||i===8)?.006:0;
   positions.push(width*rx*s,y,z+rz*c+nose*face**29-socket*face*pulse(Math.abs(s),.49,.20));
   uvs.push(u,(y+.147)/.284);
   if(i&&k){const q=i*(N+1)+k;indices.push(q-N-2,q-1,q,q-N-2,q,q-N-1)}
  }
 }
 return {positions,indices,uvs};
}
export function facePixels(variant=0,size=128){
 // Hand-painted tonal features in diffuse colour. Tiny eyes, shaded brow,
 // cheeks, lips and stubble rather than extruded blocks.
 const p=new Uint8Array(size*size*4),eyeY=.48,browY=.55,mouthY=.19;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/(size-1),v=y/(size-1),front=pulse(u,.5,.26);
  const n=((Math.imul(x+variant*27+23,73856093)^Math.imul(y+93,19349663))>>>0)%23/23-.5;
  let r=211+n*13,g=190+n*13,b=172+n*12;
  const jaw=front*pulse(v,.13,.17)*(variant===1?18:9);
  r-=jaw;g-=jaw*.88;b-=jaw*.56;
  const temple=(pulse(u,.28,.09)+pulse(u,.72,.09))*pulse(v,.62,.24)*17;r-=temple;g-=temple;b-=temple;
  const cheeks=(pulse(u,.39,.055)+pulse(u,.61,.055))*pulse(v,.345,.085)*17;r+=cheeks;g-=cheeks*.48;b-=cheeks*.55;
  for(const center of [.427,.573]){
   const socket=pulse(u,center,.043)*pulse(v,eyeY,.054)*39;r-=socket;g-=socket;b-=socket;
   const brow=pulse(u,center,.035)*pulse(v,browY,.013)*54;r-=brow;g-=brow;b-=brow;
   const line=pulse(u,center,.031)*pulse(v,eyeY,.016);r-=line*36;g-=line*34;b-=line*29;
   const white=pulse(u,center,.024)*pulse(v,eyeY,.009);r+=white*28;g+=white*35;b+=white*38;
   const iris=pulse(u,center+.002,.009)*pulse(v,eyeY,.014);r-=iris*91;g-=iris*84;b-=iris*70;
  }
  const lips=pulse(u,.5,.047)*pulse(v,mouthY,.024);r-=lips*21;g-=lips*36;b-=lips*34;
  const seam=pulse(u,.5,.041)*pulse(v,mouthY,.007)*45;r-=seam;g-=seam;b-=seam;
  const nostrils=(pulse(u,.483,.012)+pulse(u,.517,.012))*pulse(v,.357,.016)*52;r-=nostrils;g-=nostrils;b-=nostrils;
  const hair=(1-front)*pulse(v,.67,.28)*25;r-=hair;g-=hair;b-=hair;
  const i=(y*size+x)*4;p[i]=clamp(Math.round(r),0,255);p[i+1]=clamp(Math.round(g),0,255);p[i+2]=clamp(Math.round(b),0,255);p[i+3]=255;
 }
 return p;
}
