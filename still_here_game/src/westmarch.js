// Southern Orlain's western fringe. One source for map, scenery and encounters.
// The cut is south of the sealed pass. Nothing opens Kaross Gate.
export const mouth = { id:'dunwold', name:'Dunwold Deep', x:-1720, z:1440, form:'mine' };
export const sites = [
  {id:'harth',name:'Harthfall Watch',x:-1170,z:1250,form:'watch'},
  {id:'bracken',name:'Bracken Fold',x:-1400,z:1350,form:'fold'},
  {id:'kest',name:'Kest Kiln',x:-1550,z:1230,form:'kiln'},
  mouth,
  {id:'mereward',name:'Mereward Stones',x:-1970,z:1290,form:'ring'},
  {id:'rowan',name:'Rowan Tor',x:-2220,z:1540,form:'watch'},
  {id:'hush',name:'Hush Cairns',x:-2000,z:1750,form:'cairn'},
  {id:'thorn',name:'Thornrest',x:-1580,z:1850,form:'ring'},
  {id:'crofts',name:'Abandoned Crofts',x:-1330,z:1630,form:'fold'},
  {id:'ell',name:'Ellan’s Pyre',x:-1810,z:2020,form:'kiln'}
];

// Separate, unreachable from ordinary terrain, but in the same room and
// coordinate system so all players see the same enemies and drops.
export const deep = {x:mouth.x,z:2500,length:90};
export function underground(x,z) {
  return z>deep.z-deep.length-16 && z<deep.z+16 && Math.abs(x-deep.x)<32;
}
export function span(d) {
  return 3.7 + .37*Math.sin(d*.54) + .24*Math.cos(d*.9)
    + 4.3*Math.exp(-(((d-21)/8)**2)) + 5.2*Math.exp(-(((d-48)/8)**2))
    + 6.5*Math.exp(-(((d-77)/9)**2));
}
export function centre(d){return deep.x+1.75*Math.sin(d*.142);}
export function limit(x,z,r=.6) {
  z=Math.min(deep.z-r,Math.max(deep.z-deep.length+r,z));
  const d=deep.z-z, w=span(d)-r, c=centre(d);
  return {x:Math.max(c-w,Math.min(c+w,x)),z};
}
export function onFloor(x,z){
  const d=deep.z-z;
  return d>=0 && d<=deep.length && Math.abs(x-centre(d))<=span(d);
}
export const atDepth = d=>({x:centre(d),z:deep.z-d});
export const exitPoint = {x:mouth.x,z:mouth.z+6};
export const guardian='Orven, Keeper of Embers';
export const chambers = [
  {id:'dun_entry', name:'Lamp Gallery',...atDepth(22),members:[['moor_stray',7,-1.7,0],['pulled_hound',7,1.7,-1]]},
  {id:'dun_cut', name:'Split Seam',...atDepth(49),members:[['brush_prowler',8,-2,0],['moor_stray',8,1.5,-1.4]]},
  {id:'dun_hearth', name:'Cold Hearth',...atDepth(78),members:[['pulled_hound',9,0,0]],guardian}
];
const levels=[6,7,7,8,8,9,9,8,6,9];
export const westCamps = sites.map((s,i)=>{
  const lv=levels[i], side=i%2?1:-1;
  return {id:'west_'+s.id, name:s.name, x:s.x+side*(s===mouth?28:10),z:s.z+6,
    members:[['pulled_hound',lv,0,0],[i%3===2?'brush_prowler':'moor_stray',lv,side*3,2]]};
}).concat(chambers).map(c=>({...c,zoneId:'Z1'}));

// Switchbacks use the same sampled line on the terrain and the paper atlas.
// Index by 32 m cells once, rather than scanning every segment per vertex.
const cells=new Map();
export const tracks=[];
const node=(i,dx=0,dz=7)=>[sites[i].x+dx,sites[i].z+dz];
for(const route of [
  [[-998,1054],[-1090,1165],node(0),node(1),[-1540,1420],node(3),[-1850,1370],node(4),node(5),node(6),node(7),node(8),node(1)],
  [node(1),node(2),[-1670,1280],node(4)],
  [node(3),[-1700,1570],node(7),node(9),node(6),[-1870,1580],node(3)]
]){
  const pts=[];
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[u,v]=route[i],l=Math.hypot(u-x,v-z),n=Math.ceil(l/6);
    for(let j=0;j<n;j++){
      const f=j/n,s=Math.sin(f*Math.PI),bend=s*(8*Math.sin(11*f)+11*Math.sin(i*2));
      pts.push([x+f*(u-x)+(v-z)*bend/l,z+f*(v-z)-(u-x)*bend/l]);
    }
  }
  pts.push(route.at(-1));
  tracks.push({width:1.28,pts});
  for(let i=1;i<pts.length;i++){
    const [x,z]=pts[i-1],[u,v]=pts[i],dx=u-x,dz=v-z,len=dx*dx+dz*dz;
    const edge={x,z,dx,dz,len};
    for(let a=Math.floor((x-16)/32);a<=Math.floor((x+16)/32);a++){
      for(let b=Math.floor((z-16)/32);b<=Math.floor((z+16)/32);b++){
        const id=a*1024+b;
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push(edge);
      }
    }
  }
}
export function trackGap(x,z){
  if(x>-980 || x<-2250 || z<1030 || z>2060)return 100;
  const edges=cells.get(Math.floor(x/32)*1024+Math.floor(z/32));
  if(!edges)return 100;
  let best=100;
  for(const e of edges){
    const u=x-e.x,v=z-e.z,t=Math.min(1,Math.max(0,(u*e.dx+v*e.dz)/e.len));
    best=Math.min(best,(u-e.dx*t)**2+(v-e.dz*t)**2);
  }
  return Math.sqrt(best);
}
