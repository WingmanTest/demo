// Static, shared homes. Never roll encounters per client or on entering a cell.
import {zoneAt, insideWorld, SEALED_PASSES, ZONES} from 'sh/openworld_data';
import {tracks, mouth} from './westmarch.js?v=31';
import {reserved, street} from './lanes11.js?v=1';
const cell=(x,z)=>Math.floor(x/100)*1000+Math.floor(z/100);
export function orlainFields(camps,safe){
  const occupied=new Map(), index=new Map(), packs=[];
  function put(map,p){
    const k=cell(p.x,p.z);
    if(!map.has(k)) map.set(k,[]);
    map.get(k).push(p);
  }
  function nearby(map,x,z,r,visit){
    for(let i=Math.floor((x-r)/100);i<=Math.floor((x+r)/100);i++)
      for(let j=Math.floor((z-r)/100);j<=Math.floor((z+r)/100);j++){
        const list=map.get(i*1000+j);
        if(list)for(const p of list)if((x-p.x)**2+(z-p.z)**2<r*r && visit(p))return true;
      }
    return false;
  }
  const buffer=[
    ...safe.map(p=>({...p,r:32})),...SEALED_PASSES.map(p=>({...p,r:p.radius+24})),
    ...ZONES[0].pois.map(p=>({...p,r:22})),{...mouth,r:34},
    {x:-971,z:967,r:68},{x:-230,z:1418,r:66},
    ...camps.filter(c=>c.miniBoss).map(c=>({...c,r:49}))
  ];
  for(const c of camps)put(occupied,c);
  let seed=137035;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  function place(px,pz,spacing,crew){
    const x=Math.round(px),z=Math.round(pz);
    if(!insideWorld(x,z)||x< -3174||z>2174||reserved(x,z,25)||nearby(occupied,x,z,spacing,()=>true))return;
    if(buffer.some(p=>(x-p.x)**2+(z-p.z)**2<p.r*p.r))return;
    for(const dx of [-10,10])for(const dz of [-10,10])if(zoneAt(x+dx,z+dz).id!=='Z1')return;
    // Gentle first road, then harder country to the north and west.
    const dist=Math.hypot(x+650,z-1580);
    const base=1+Math.min(6.8,dist/144)+Math.max(0,(1250-z)/208);
    const lv=Math.min(dist<145?2:dist<270?4:10,Math.max(1,Math.round(base+(random()-.5)*(dist>700?4:2))));
    const wet=z<910&&x> -800;
    const kinds=wet?['silt_hound','mire_stalker','moor_stray']:['moor_stray','pulled_hound','brush_prowler'];
    const roll=random(),size=roll<.21?1:roll<.81||lv<=2?2:3;
    const members=[],angle=random()*6.28;
    for(let i=0;i<size;i++){
      const a=angle+(i-1)*2.35;
      members.push([kinds[Math.floor(random()*(lv<=2?2:3))],Math.max(1,lv-(i&&random()<.48?1:0)),
        i?Math.round(6*Math.cos(a)):0,i?Math.round(6*Math.sin(a)):0]);
    }
    if(crew){
      members.length=0;
      crew.forEach((kind,i)=>members.push([kind,Math.max(3,lv-i),i*3,i*2]));
    }
    const p={id:'orlain_'+packs.length,zoneId:'Z1',x,z,members,field:packs.length};
    packs.push(p);put(index,p);put(occupied,p);
  }
  // Place encounters beside actual switchbacks and the eastern street first.
  function line(points){
    let gap=48;
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i],dx=u-x,dz=v-z,d=Math.hypot(dx,dz);
      if(!d)continue;
      while(gap<=d){
        const offset=(random()>.5?1:-1)*(6+random()*8);
        place(x+(dx*gap-dz*offset)/d,z+(dz*gap+dx*offset)/d,53);
        gap+=88+random()*18;
      }
      gap-=d;
    }
  }
  for(const t of tracks)line(t.pts);
  line(Array.from({length:84},(_,i)=>[-652+i*4,street(-652+i*4,ZONES[0])[0]]));
  for(const p of ZONES[0].pois.slice(1))line([[-650,1150],[p.x,p.z]]);
  line([[-650,2180],[-650,555]]);
  // Spaced samples prevent empty straight corridors between rows of camps.
  for(let i=0;i<16000;i++)place(-3180+random()*3210,540+random()*1640,55);
  for(let x=-3170;x<25;x+=22)for(let z=560;z<2180;z+=22)place(x,z,52);
  // Small northern wedge where the nearest-zone boundary bends around Z3.
  for(let x=-1760;x<-1220;x+=21)for(let z=350;z<565;z+=21)place(x,z,52);
  // Break up long sight gaps found by sweeping 48 walking directions.
  const crossings=[
    [-552, 851], [-612, 1138], [-2525, 1587], [-756, 1016], [-2787, 1807],
    [-1644, 1700], [-1748, 1545], [-1509, 940], [-1708, 931], [-1148, 785],
    [-349, 1082], [-805, 2053], [-565, 1865], [-1715, 1252], [-2046, 1142],
    [-2163, 1358], [-909, 1900], [-228, 1545], [-1166, 2021], [-2226, 1938],
    [-471, 1443], [-729, 655], [-129, 1006], [-1129, 1522], [-2028, 1895],
    [-1278, 1413], [-852, 1300], [-1364, 1157], [-2903, 1993], [-880, 1522],
    [-21, 1830], [-988, 985],
  ];
  for(const [x,z] of crossings)place(x,z,41);
  function safePath(x,z){
    return !reserved(x,z,12)&&!buffer.some(p=>(x-p.x)**2+(z-p.z)**2<(p.r-9)**2);
  }
  // Add these only after regular pack assignment. Existing field IDs and
  // random draws must be identical for players already in the shared world.
  function westCrossings(){
    const posts=[
      // West trail to Rowan Tor, then across the northern ridge.
      [-1857,1437,'levy','crofter'],[-2203,1447,'boar'],[-2305,1449,'rook','moor_stray'],
      [-1725,1163,'hart'],[-1711,872,'levy','crofter'],[-1727,778,'bear'],
      // Harthfall and the direct route from Bellorn, away from the mine ledge.
      [-1285,1336,'boar'],[-1465,1349,'crofter','rook'],
      [-1543,1389,'deserter'],[-1617,1442,'levy'],
      // South past Thornrest and the two kiln approaches.
      [-1729,1652,'knight'],[-1713,2103,'boar'],
      [-1394,1259,'hart'],
    ];
    for(const [x,z,...crew] of posts)place(x,z,37,crew);
  }
  return {packs,safePath,westCrossings,around(x,z,r,fn){nearby(index,x,z,r,p=>{fn(p);return false;});}};
}
