// All clients allocate the same camps, including a host on the surface.
// The spaces are separated by more than the camera, aggro and reward ranges.
import {mouth,deep,chambers,span,centre} from './westmarch.js?v=31';

export const original={
  id:mouth.id,portal:mouth,zone:'Z1',levels:[7,9],...deep,chambers,span,centre,
  hint:'Clear each chamber and light its brazier',done:'Dunwold rekindled · Vaulgor tunnel drag marks exposed',unit:'braziers',
  clue:{id:'dunwold_vaulgor_drag_marks',name:'Vaulgor Tunnel Drag Marks',leadsTo:'ithval'}
};

// Depth, width, lateral offset, guarding creature, level, optional named guardian.
// A single unguarded landmark can serve as a discovery or a return destination.
function route(id,name,zone,x,z,length,levels,wave,hint,done,unit,points,order=null){
  const portal={id,name,x,z,zone,form:'mine'};
  const c={id,portal,zone,x,z:2500,length,levels,hint,done,unit,order};
  c.centre=d=>x+wave[0]*Math.sin(d*wave[1])+wave[2]*Math.sin(d*.066);
  c.span=d=>{
    let w=3.45+.22*Math.cos(d*.83);
    for(const [at,r] of points)w+=r*Math.exp(-(((d-at)/7.2)**2));
    return w;
  };
  c.chambers=points.map(([at,r,offset,label,kind,level,guardian],i)=>({
    id:id+'_'+i,zoneId:zone,name:label,x:c.centre(at),z:c.z-at,at,offset,guardian,
    members:kind?[[kind,level,0,0]]:[]
  }));
  return c;
}

export const additions=[
  Object.assign(route('reed','Rushlight Hollow','Z2',1044,1170,73,[11,13],[3.2,.104,1],
    'Gather two lost lights and return to the boat','Boat lantern rekindled · Fort Arven seal & Serael’s clasp found','lights',[
    [10,1.6,-2.9,'Boat lantern'],
    [32,4.6,4.4,'First lost light','silt_hound',11],
    [59,5.7,-5.1,'Second lost light','mire_stalker',13,'Miren, Lantern of the Reeds']
  ],[1,2,0]),{clue:{id:'fort_arven_seal_and_serael_clasp',name:'Fort Arven Seal & Serael’s Clasp',leadsTo:'kellis'}}),
  Object.assign(route('ice','Vaelglass Rift','Z5',-927,-2704,90,[23,26],[-2.3,.151,2.6],
    'Align the three sight-lenses in the order shown','Sight-lenses aligned · Melt-river clue revealed','lenses',[
    [22,4.9,-4.5,'First sight-lens','moor_stray',23],
    [47,4.5,4.3,'Second sight-lens','pulled_hound',24],
    [76,6.2,-5.4,'Focus sight-lens','brush_prowler',26,'Tharen, Prism of Winter']
  ],[0,2,1]),{clue:{id:'melt_river_water_door',name:'Melt-River Clue (Water Door)',leadsTo:'water_door'},legacyAliases:['chimes','ice_chimes']}),
  route('forge','Cinder Vault','Z8',2050,-1526,82,[41,44],[0,0,0],
    'Close both vents, then quench the crucible','Furnace quenched','seals',[
    [24,5.7,-5.5,'West vent','brush_prowler',41],
    [38,5.7,5.5,'East vent','pulled_hound',42],
    [67,6,0,'Crucible','mire_stalker',44,'Gorren, Last Stoker']
  ]),
  route('tide','Brinewake Grotto','Z9',2460,-2430,78,[46,48],[-3,.122,-1.55],
    'Find both ship lamps among the wrecks','Harbour lights restored','lamps',[
    [25,6.3,5,'Bow lamp','silt_hound',46],
    [61,6.8,-5.1,'Stern lamp','silt_hound',48,'Osric, Wreck Warden']
  ]),
  route('tomb','Greybanner Barrow','Z10',-2320,-466,99,[50,53],[1.45,.116,0],
    'Recover the standards and lay them at the tomb','Watch laid to rest','rites',[
    [21,3.4,-3.3,'Torn standard','brush_prowler',50],
    [44,3.9,4,'Burnt standard','moor_stray',51],
    [69,4.4,-4.2,'Lost standard','pulled_hound',52],
    [87,5,0,'Oath tomb','brush_prowler',53,'Edran, Guard of Ash']
  ])
];
export const caves=[original,...additions];
export const caveCamps=additions.flatMap(c=>c.chambers.filter(p=>p.members.length));
export const entrances=caves.map(c=>c.portal);
export function caveAt(x,z){
  if(z<2370 || z>2516)return null;
  return caves.find(c=>Math.abs(x-c.x)<32&&z>c.z-c.length-16&&z<c.z+16)||null;
}
export function at(c,d){return {x:c.centre(d),z:c.z-d};}
export function ledge(c){return {x:c.portal.x,z:c.portal.z+6};}
export function walkInside(c,x,z){
  const d=c.z-z;
  return d>=0 && d<=c.length && Math.abs(x-c.centre(d))<=c.span(d);
}
export function confine(c,x,z,r=.6){
  z=Math.min(c.z-r,Math.max(c.z-c.length+r,z));
  const d=c.z-z,w=c.span(d)-r,mid=c.centre(d);
  return {x:Math.max(mid-w,Math.min(mid+w,x)),z};
}
export function clearedFor(c,i,lit){
  if(lit.has(i))return false;
  if(c.order)return c.order[lit.size]===i;
  if(c.id==='forge'||c.id==='tomb')return i<c.chambers.length-1||lit.size===i;
  return true;
}
