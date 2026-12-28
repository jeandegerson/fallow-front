export const depots=[{x:-4,z:-46},{x:4,z:46}];
export const withinSupply=p=>Math.hypot(p.x-depots[p.team].x,p.z-depots[p.team].z)<=2.4;
