// Configurations for the fictional game. Timings, spread and movement are game balance values.
export const CLASSES=Object.freeze([
 {id:'rifleman',name:'Rifleman',description:'The ordinary infantryman. Versatile and steady.'},
 {id:'assault',name:'Assault',description:'Lighter equipment and rapid action at short range.'},
 {id:'sniper',name:'Sniper',description:'A deliberate pace, an optical sight and limited ammunition.'}
]);
export const classId=id=>CLASSES.some(c=>c.id===id)?id:'rifleman';
const weapon=(id,name,capacity,reserve,interval,reload,spread,aimSpread,mobility,recoil,kind,scope=false)=>Object.freeze({id,name,capacity,reserve,interval,reload,spread,aimSpread,mobility,recoil,kind,scope});
const EQUIPMENT=[
 {rifleman:weapon('garand','M1 Garand',8,48,.48,2.05,.014,.005,1,1,'rifle'),
 assault:weapon('thompson','Thompson',20,80,.115,2.35,.038,.021,1.075,.60,'compact'),
 sniper:weapon('springfield','Springfield M1903A4',5,25,1.15,2.65,.020,.0028,.97,1.15,'bolt',true)},
 {rifleman:weapon('kar98k','Kar98k',5,40,.92,2.45,.014,.005,1,1.06,'bolt'),
 assault:weapon('mp40','MP40',32,96,.13,2.55,.040,.022,1.075,.52,'compact'),
 sniper:weapon('scoped-kar98k','Scoped Kar98k',5,25,1.15,2.65,.020,.0028,.97,1.15,'bolt',true)}
];
export const equipment=(p)=>EQUIPMENT[p?.team===1?1:0][classId(p?.classId)];
export const botClass=index=>['rifleman','assault','sniper','rifleman'][index%4];
export const loadout=p=>({ammo:equipment(p).capacity,reserve:equipment(p).reserve});
