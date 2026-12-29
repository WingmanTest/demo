// Vessmoor Hearth. Measurements are millimetres in the existing 17-bone bind
// pose. Compose a single indexed skin on first use, outside the pose loop.
// Slot ranges belong to the two v2hair meshes. Keep the original model intact
// when a different source is supplied.
import * as T from 'three';
import {surface} from './grain16.js?v=1';
// Both casts reuse the market's grain mask and shader program.
export function hearthMaterial(gfx){
  const mat=gfx.lambertFade(0xffffff,{side:T.DoubleSide,vertexColors:true,flatShading:false});
  const base=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'corrick-resident16';
  mat.onBeforeCompile=sh=>{
    base(sh);sh.uniforms.cloth16={value:surface()};
    sh.vertexShader='varying vec3 rest16;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest16=position;');
    sh.fragmentShader='uniform sampler2D cloth16; varying vec3 rest16;\n'+sh.fragmentShader.replace('float edgeInk=',`
      vec2 st16=rest16.xy+rest16.z*vec2(.64,-.36);
      vec2 dirt=texture2D(cloth16,st16*2.43).rg;
      float fabric=1.-smoothstep(1.412,1.46,rest16.y);
      float crease=cos(65.*rest16.x+sin(9.*rest16.y+rest16.z*6.)+19.*rest16.z);
      float ash=dot(outgoingLight,vec3(.25,.66,.09));
      outgoingLight=mix(outgoingLight,vec3(ash),.27);
      outgoingLight*=mix(1.26,(.93+.17*crease+.37*(dirt.g-.5)+.86*(dirt.r-.5)),fabric);
      outgoingLight+=vec3(.008,.007,.006)+vec3(.023,.021,.018)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      float edgeInk=`);
  };
  return mat;
}
const counts={keeper:3692,baker:3834,orchard:3433,carter:4026,miller:4041,dyer:3936,courier:4051,
  soldier:1823,scout:1395,elder:1438,field:1410,herbalist:1459,mill:1399,trader:1800};
const {sin,cos,PI}=Math;
const leather=0x593428,brass=0xd8a960,ink=0x2b2125,flax=0xd7bb8d,iron=0x586473;
const local={
 // Ground cloth, second layer, binding, hair.
 mill_watch:[0x3e4651,0x943d2e,0xc4914f,0x6a4127],
 estate_scout:[0x483947,0x5e2937,0xb59073,0x38272a],
 overlook_scout:[0x344342,0x456458,0xb59b65,0x955737],
 rusk:[0x333042,0x544366,0xc59358,0x242131],
 roadside_guard:[0x344743,0x426758,0xb6ad88,0x523624],
 town_watchman:[0x303848,0x354d64,0xbf9862,0x322731],
 wagon_guard:[0x493137,0x783a32,0xc79361,0x513a36],
 farm_elder:[0x483437,0x734334,0xc29a58,0xb6a28b],
 town_mill_hand:[0x44434c,0xb8a47b,0xdac39b,0x49352c],
 field_hand:[0x45503c,0x966039,0xd4b077,0x9f462a],
 farm_peddler:[0x1c3234,0x31716b,0xcda651,0x493633],
 mabry:[0x414537,0x4b6450,0xc3b47a,0xb6b0a1],
 town_outfitter:[0x28354d,0x415779,0xe4bf78,0x54352a],
 town_apothecary:[0x1e382f,0x52755a,0xd5b773,0x46271c],
 barber:[0x193438,0x387070,0xdbaf62,0xbb9779],
 market_factor:[0x3b222d,0x823342,0xdca95e,0x443536],
 keeper:[0x692e39,0xaa774c,0xe0bc79,0x643327],
 courier:[0x303b45,0x7b3a2e,0xcf9864,0x483734],
 orchard:[0x3f5237,0x79432d,0xcc9047,0x6f4034],
 carter:[0x62382e,0x375053,0xbb925c,0x8c7768],
 miller:[0x394652,0x664041,0xc5ad8b,0x908474],
 dyer:[0x553043,0x276268,0xcda451,0x3b2834],
 baker:[0x3f4452,0xc7a880,0x703631,0x8a4932],
 smith:[0x322f34,0x724532,0x995a3d,0x6b5747],
};
const hairStart={mill:891,elder:911,scout:860,herbalist:701,field:687,
  baker:2637,dyer:2637,keeper:2637,orchard:2504,carter:3065};
const skinHair=[0x3e2b26,0xa25834,0x543128,0x302631,0x8b6a4a,0x624132,0x633630];
const clothColors=[0x98623e,0x42645c,0x734936,0x8c603c,0x545b44,0x76444a,0x3a5159];
const kit={
 scout:[[265,321],[354,604],[1277,1338],[1387,1394]],
 soldier:[[329,400],[444,785]],
 mill:[[262,317],[349,651]],
 elder:[[262,317],[349,670],[1340,1401]],
 herbalist:[[1397,1458]],
 carter:[[396,521],[636,1594]],
 miller:[[396,521],[636,1705]],courier:[[396,521],[636,1705]]
};
const color=new T.Color();
function stitch(src,skip,paint){
  const extra=[],indices=[],base=src.attributes.position.count;
  const omit=new Uint8Array(base);
  for(const [s,e] of skip)omit.fill(1,s,e+1);
  const faces=src.index.array;
  for(let i=0;i<faces.length;i+=3){
    if(!omit[faces[i]]&&!omit[faces[i+1]]&&!omit[faces[i+2]])indices.push(faces[i],faces[i+1],faces[i+2]);
  }
  function point(j,c,x,y,z,k=1){
    const n=extra.length;
    extra.push([j,c,x*.001,y*.001,z*.001,k]);return n;
  }
  function tri(a,b,c){indices.push(base+a,base+b,base+c);}
  function bridge(a,b,c,d){tri(a,b,c);tri(c,b,d);}
  // Rings and open flared panels. Top to bottom with optional bias at the hem.
  function drape(j,rows,n=12,start=-PI,span=PI*2){
    let last;
    const loop=span>=PI*2;
    for(const [y,w,d,z,c,tilt=0,dip=0,dx=0] of rows){
      const row=[];
      for(let k=0;k<(loop?n:n+1);k++){
        const a=start+span*k/n,x=sin(a),v=cos(a),pleat=.011*cos(a*8);
        row.push(point(j,c,dx+w*x*(1+pleat),y+tilt*x-dip*Math.max(v,0)**3,z+d*v*(1+pleat),.94+.11*cos(4*a+.4)));
      }
      if(last)for(let k=0;k<n;k++){
        const next=(k+1)%row.length;
        bridge(row[k],row[next],last[k],last[next]);
      }
      last=row;
    }
  }
  // A tapered solid with pointed or flat ends. Useful for clasps, tools,
  // rolled cloth, strands of hair, cord and leaves.
  const u=new T.Vector3(),v=u.clone(),w=u.clone();
  function rod(j,c,a,b,r,s=r,N=6,flat=1){
    w.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    u.set(0,0,1);if(Math.abs(w.z)>.93)u.set(0,1,0);
    u.cross(w).normalize();v.crossVectors(w,u);
    const ring=(p,R)=>{
      const t=[];
      for(let i=0;i<(R?N:1);i++){
        const f=2*PI*i/N,h=R*cos(f),g=R*sin(f)*flat;
        t.push(point(j,c,p[0]+h*u.x+g*v.x,p[1]+h*u.y+g*v.y,p[2]+h*u.z+g*v.z,.89+.17*cos(f)));
      }return t;
    };
    const A=ring(a,r),B=ring(b,s);
    for(let i=0;i<N;i++){
      const k=(i+1)%N;
      if(r&&s)bridge(A[i],A[k],B[i],B[k]);
      else if(r)tri(A[i],A[k],B[0]);else tri(A[0],B[k],B[i]);
      if(i>0&&i<N-1){if(r)tri(A[0],A[k],A[i]);if(s)tri(B[0],B[i],B[k]);}
    }
  }
  function tape(j,c,path,width,vertical=false){
    let a,b;
    for(const [x,y,z] of path){
      const i=point(j,c,x-(vertical?0:width),y-(vertical?width:0),z,.78);
      const k=point(j,c,x+(vertical?0:width),y+(vertical?width:0),z,1.1);
      if(a!=null)bridge(a,b,i,k);a=i;b=k;
    }
  }
  // Folded, tapered cloth in bind space. Each row has two outer corners
  // and a raised centre crease. The hem can be cut on a diagonal.
  function fold(j,rows){
    let last;
    for(const [y,x,z,w,c,slope=0,ridge=8] of rows){
      const row=[point(j,c,x-w,y-slope,z,.74),point(j,c,x,y,z+ridge,1.14),point(j,c,x+w,y+slope,z,.91)];
      if(last)for(let i=0;i<2;i++)bridge(row[i],row[i+1],last[i],last[i+1]);
      last=row;
    }
  }
  function finish(){
    const g=new T.BufferGeometry(),size=base+extra.length;
    for(const [name,attr] of Object.entries(src.attributes)){
      const {itemSize,normalized}=attr;
      const out=new T.BufferAttribute(new attr.array.constructor(size*itemSize),itemSize,normalized);
      if(attr.isInterleavedBufferAttribute){
        for(let i=0;i<base;i++)for(let k=0;k<itemSize;k++)out.array[i*itemSize+k]=attr.array[i*attr.data.stride+attr.offset+k];
      }else out.array.set(attr.array);
      g.setAttribute(name,out);
    }
    const A=g.attributes;
    for(let i=0;i<base;i++)paint(A,i);
    for(let i=0;i<extra.length;i++){
      const [j,c,x,y,z,k]=extra[i],n=i+base;
      A.position.setXYZ(n,x,y,z);A.skinIndex.setX(n,j);A.skinWeight.setX(n,1);
      color.setHex(c).multiplyScalar(k);A.color.setXYZ(n,color.r,color.g,color.b);
    }
    // Only compute normals on the new pieces. Preserve the authored face
    // normals, packed skin weights and part17 labels used by the dead.
    const normal=new Float32Array(extra.length*3),p=A.position;
    for(let i=indices.length-3;i>=0&&indices[i]>=base;i-=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      u.fromBufferAttribute(p,a);v.fromBufferAttribute(p,b).sub(u);w.fromBufferAttribute(p,c).sub(u);v.cross(w);
      for(const index of [a,b,c]){
        const h=(index-base)*3;normal[h]+=v.x;normal[h+1]+=v.y;normal[h+2]+=v.z;
      }
    }
    for(let i=0;i<extra.length;i++){
      u.fromArray(normal,i*3).normalize();
      if(!u.lengthSq())u.set(0,1,0);
      A.normal.setXYZ(base+i,u.x,u.y,u.z);
    }
    // Drop the old, covered pieces from the buffers uploaded to the GPU.
    // Keep the source numbering until all the island-specific painting is done.
    if(skip.length){
      const remap=new Uint16Array(size);
      for(const i of indices)remap[i]=1;
      let count=0;
      for(let i=0;i<size;i++)if(remap[i])remap[i]=++count;
      for(const a of Object.values(A)){
        const k=a.itemSize,buf=a.array;
        for(let i=0;i<size;i++)if(remap[i]&&remap[i]!==i+1)
          buf.copyWithin((remap[i]-1)*k,i*k,i*k+k);
        a.array=buf.subarray(0,count*k);
        a.count=count;
      }
      for(let i=0;i<indices.length;i++)indices[i]=remap[indices[i]]-1;
    }
    g.setIndex(indices);
    return g;
  }
  return {rod,drape,tape,fold,finish};
}

export function fitHearth(m,role,id=role,variant=-1,dye){
  const src=m.geometry;
  if(!local[id]||src.attributes.position.count!==counts[role]||m.skeleton.bones.length!==17)return;
  const [base,layer,trim,hair]=local[id],smith=id==='smith',worker=variant>=0&&!smith;
  const shirt=dye&&!smith?dye:base,edge=worker?clothColors[variant%7]:layer;
  const locks=worker?skinHair[variant%7]:hair;
  const sentry=role==='soldier',rusk=id==='rusk',hurn=id==='mill_watch',herb=role==='herbalist';
  // Classify by job, not by body template. Rusk and Hurn both use the scout rig.
  const trade=rusk||id==='farm_peddler'||role==='trader';
  const apron=smith||['baker','orchard','dyer','field','mill','miller'].includes(role);
  const plated=sentry||hurn,scout=role==='scout';
  const skip=[...(kit[role]||[])];
  // Strip the old cap, apron, hem and covered fasteners. Retain the original belts.
  if(role==='trader')skip.push([1648,1767],[390,491]);
  if(['baker','orchard','dyer','keeper'].includes(role))skip.push([396,497],[681,837],[877,1033]);
  if(['baker','dyer','keeper'].includes(role))skip.push([1034,1121]);
  if(herb||role==='field')skip.push(herb?[470,489]:[455,474]);
  if(herb)skip.push([1026,1060],[1317,1396]);
  if(role==='dyer')skip.push([3221,3322],[3816,3935]);
  if(role==='baker')skip.push([3714,3833]);
  if(role==='field')skip.push([1258,1337]);
  if(role==='orchard'&&variant===4)skip.push([2220,2240],[2369,2422]);
  if(role==='carter'&&variant===7)skip.push([2781,2801],[2930,2983]);
  if(smith)skip.push([3555,3688]);
  if(rusk)skip.push([785,791],[803,825]);
  if(id==='estate_scout')skip.push([810,825]);
  const {rod,drape,tape,fold,finish}=stitch(src,skip,(a,i)=>{
    const p=a.position,x=p.getX(i),y=p.getY(i),z=p.getZ(i),j=a.skinIndex.getX(i),b=a.color;
    const luminosity=b.getX(i)*.26+b.getY(i)*.6+b.getZ(i)*.14;
    const tint=(hex,k)=>{
      color.setHex(hex).multiplyScalar(Math.max(.2,Math.min(k,1.65)));
      b.setXYZ(i,Math.min(1,color.r),Math.min(1,color.g),Math.min(1,color.b));
    };
    // The trader's old headwear had a dark band baked into the rear skull.
    if(role==='trader'&&i>=1142&&i<=1591&&z<-.064&&luminosity<.17){
      tint(0xbda986,.94);return;
    }
    if(rusk&&i>=210&&i<=254){
      tint(shirt,.65+luminosity);return;
    }
    if(scout&&((i>=771&&i<=777)||(i>=792&&i<=798))){tint(0xcebcaa,.81);return;}
    if(rusk&&((j===4&&i<860)||j===3||j===13||j===16||i>=1047&&i<=1059)&&b.getX(i)>b.getY(i)*1.35&&b.getX(i)>.09){
      tint(0x606d97,.56+luminosity*1.95);return;
    }
    if(j===4){
      if((scout&&i>=810&&i<860)||(role==='orchard'&&i>=2390&&i<2504)||
        (role==='carter'&&i>=2951&&i<3065)){tint(locks,.66+luminosity);return;}
      if(scout&&((i>=785&&i<=791)||(i>=803&&i<=809))){tint(locks,.95);return;}
      if(i>=hairStart[role]&&y>1.49&&(!herb||i<799||i>=811))tint(locks,.59+luminosity*2.3);
      if(sentry&&y>1.675&&b.getX(i)>b.getY(i)*2)tint(edge,1.26);
      if(worker&&hairStart[role]&&i<hairStart[role]&&y>1.43){
        p.setX(i,x*(.93+.036*(variant%5)));
        if(b.getX(i)>b.getY(i)*1.8&&b.getY(i)>.035){
          const f=[.76,1.08,.57,.89,1.18][variant%5];
          b.setXYZ(i,b.getX(i)*f,b.getY(i)*f,b.getZ(i)*f);
        }
      }
      return;
    }
    if(y>1.402&&Math.abs(x)<.109)return;
    if(j===1||j===2||j===11||j===14||j===12||j===15){
      if((j===12||j===15)&&b.getX(i)>b.getY(i)*1.65&&luminosity>.11)return;
      const sleeve=j>=11;
      if(sleeve&&z>.25&&b.getX(i)>b.getY(i)*1.6)return;
      if(j===1&&y>.924&&y<1.028)tint(luminosity>.12?brass:leather,.61+luminosity*2);
      else if(sleeve&&z>.1&&y<1.13)tint(smith||plated?leather:trim,.62+luminosity*1.8);
      else if(luminosity<.24)tint(shirt,(j===1?.45:.7)+luminosity*2.1+.12*cos(x*51+z*27));
    }
  });
  // The split grain brooch ties the watch, traders and mill families together.
  function pin(x,y,z,c=trim){
    rod(2,ink,[x,y,z-14],[x,y,z],41,36,8);
    rod(2,c,[x,y,z],[x,y,z+7],34,30,4);
    rod(2,shirt,[x,y,z+8],[x,y,z+13],19,12,4);
    for(const s of [-1,1])tape(2,c,[[x+s*6,y-22,z+4],[x+s*22,y-53,z+4],[x+s*25,y-69,z+1]],5);
  }
  function sling(s=1,c=leather){
    const points=[[s*170,1372,74],[s*149,1314,149],[s*74,1225,182],[0,1160,190],[-s*153,1003,127]];
    tape(2,c,points,33);
    tape(2,trim,points.map(([x,y,z])=>[x+s*21,y,z+2]),3);
    tape(2,c,[[s*170,1372,74],[s*165,1382,-42],[0,1170,-174],[-s*160,1002,-128]],32);
  }
  function panel(top,bottom,c,w=1,slant=0,hem=trim){
    drape(1,[[top,222,188,17,c],[bottom+49,275,245,25,c,slant,25],
      [bottom+35,278,248,25,hem,slant,25],[bottom+24,278,248,25,hem,slant,25],
      [bottom,278,249,25,c,slant,25]],8,-w,w*2);
  }
  // Open necklines leave room for hair, chins and talking poses.
  function scarf(c,fall,slant){
    drape(2,[[1413,109,112,5,c],[1386,178,162,4,c,slant*.25,18],
      [1340,231,194,3,c,slant,fall],[1324,234,196,3,c,slant,fall],
      [1314,233,195,3,trim,slant,fall]],10);
  }
  function sash(c){
    drape(1,[[1019,226,186,7,c,6],[978,233,198,9,c,-16],
      [954,236,199,10,trim,-18],[944,232,197,9,c,-18]],12);
  }
  if(plated){
    // Blackened steel, a divided tabard and the two facing chevrons of the watch.
    const s=id==='roadside_guard'?-1:1;
    const steel=0x424957;
    drape(2,[[1387,142,110,2,steel],[1312,264,175,7,iron,0,16],
      [1204,256,192,5,steel,0,32],[1116,233,189,4,steel,0,48],
      [1102,232,188,4,trim,0,48],[1023,216,177,5,ink,0,12]],12);
    for(const side of [-1,1]){
      fold(1,[[953,side*67,185,68,edge],[712,side*78,214,72,edge,0,18],
        [hurn?569:489,side*85,238,72,edge,-side*44],[hurn?548:468,side*85,239,72,trim,-side*44],
        [hurn?532:452,side*85,238,72,edge,-side*44]]);
      if(!hurn)tape(2,trim,[[side*135,1270,166],[side*78,1224,191],[0,1188,205]],11,true);
    }
    scarf(edge,hurn?67:39,hurn?-38:14*s);
    for(const side of hurn?[1]:[-1,1]){
      for(let i=0;i<(hurn?3:2);i++){
        const y=1344-i*61,x=side*(265+12*i);
        drape(2,[[y+58,1,1,6,iron,0,0,x],[y+51,54,86,6,iron,0,0,x],[y+12,108,157,6,iron,0,0,x],
          [y-32,128,170,6,steel,0,0,x],[y-47,129,171,6,trim,0,0,x]],8);
      }
    }
    if(hurn){
      // A rust half-cloak opposite Besset's layered pauldron.
      drape(2,[[1395,152,129,-8,edge],[1333,344,187,-8,edge],
        [1080,384,228,-12,edge,-114],[1064,386,229,-12,trim,-114]],9,-3.48,2.22);
      fold(2,[[1385,-163,67,59,edge],[1311,-163,177,65,edge],
        [1180,-105,206,57,edge,45],[1035,-13,195,52,edge,35]]);
      pin(-146,1294,202);
      rod(1,brass,[0,781,244],[0,781,255],58,56,8);
      rod(1,ink,[0,781,256],[0,781,260],41,39,8);
      for(const x of [-34,34])tape(1,brass,[[x,821,262],[-x,741,262]],7);
    }else pin(0,1184,220);
  }else if(trade){
    // The cart, the farm stall and the market share a gold-edged open coat.
    drape(2,[[1390,144,144,7,shirt],[1280,191,184,7,shirt],[1044,172,175,5,shirt]],6,-.74,1.48);
    const hem=rusk?544:id==='farm_peddler'?377:265;
    drape(2,[[1420,116,104,0,edge],[1412,172,148,0,trim],
      [1388,177,156,0,edge],[1300,315,186,0,edge],[1282,319,188,0,trim]],12,.88,2*PI-1.76);
    for(const side of [-1,1]){
      fold(2,[[1400,side*113,87,36,edge,side*22],[1320,side*148,162,62,edge,side*27],
        [1276,side*122,176,50,trim,side*26],[1262,side*119,178,50,edge,side*26],
        [1170,side*73,194,41,edge,side*29],[1030,side*39,184,24,edge,side*22]]);
      const start=side===1?.07:-1.68;
      drape(1,[[982,225,195,16,edge],[738,279,243,13,edge],
        [hem+45,317,279,17,edge,0,-51],[hem+27,318,280,17,trim,0,-51],
        [hem,318,280,17,edge,0,-51]],5,start,1.61);
      tape(1,trim,[[side*25,907,223],[side*26,740,263],[side*30,hem+68,302]],6);
    }
    sash(leather);pin(0,1148,211);
    rod(1,leather,[-189,743,162],[-183,891,152],72,86,7,.65);
    rod(1,ink,[-183,891,152],[-171,959,139],89,58,7,.67);
    rod(1,trim,[-183,860,210],[-183,860,221],21,18,4);
  }else if(apron){
    // Separate waist and chest sections so the lower apron moves with the hips.
    const field=role==='field',fruit=role==='orchard',dyer=role==='dyer';
    const cloth=smith?0x593428:edge;
    const tied=worker&&[2,6,8,11,13].includes(variant);
    const length=smith?444:fruit?633:role==='mill'||role==='miller'?529:field?470:dyer?383:326;
    const bias=worker?(variant%3-1)*39:field?-56:dyer?60:-12;
    const binding=smith?0x2d2424:dyer?0xb68152:leather;
    panel(961,length,cloth,fruit?.9:1.05,bias,binding);
    if(tied){
      sash(binding);
      sling(variant%2?1:-1,cloth);
    }else{
      drape(2,[[1296,157,176,19,binding],[1266,170,183,19,cloth],
        [1181,186,186,18,cloth],[1000,219,181,13,cloth]],6,-.91,1.82);
      for(const side of [-1,1]){
        tape(2,binding,[[side*99,1282,181],[side*144,1352,132],[side*161,1381,-21],
          [0,1204,-183],[-side*157,997,-116]],21);
        rod(2,brass,[side*102,1276,171],[side*102,1276,185],14,13,5);
      }
    }
    const pocket=tied?leather:binding;
    fold(1,[[885,0,210,108,pocket,-8,26],[858,0,217,108,pocket,-8,26],
      [846,0,223,110,tied?binding:cloth,-8,26],[731,0,243,108,cloth,-8,22],
      [711,0,245,92,pocket,-8,23]]);
    if(smith)for(const x of [-81,-41])rod(1,iron,[x,849,224],[x-19,949,208],10);
    if(field||role==='mill'||(dyer&&!tied))scarf(field?0x783e2e:dyer?shirt:0x675544,37,19);
    if(dyer)for(let i=0;i<3;i++){
      const x=85+i*28;
      rod(1,[flax,shirt,trim][i],[x,916,181],[x+18,671+i*27,245-i*17],17,24,5,.58);
    }
  }else{
    // Town woollens. Travellers have a longer cut on the weather side.
    const travel=scout||role==='courier',elder=role==='elder',keeper=role==='keeper';
    const sign=id==='estate_scout'||role==='courier'?-1:1;
    if(!keeper)sling(sign);
    if(keeper){
      sash(edge);
      for(const side of [-1,1]){
        fold(2,[[1370,side*146,103,42,edge],[1266,side*121,174,58,edge],
          [1044,side*77,174,59,edge],[1000,side*74,175,57,leather]]);
      }
      panel(932,variant===5?426:332,edge,.67,-29,trim);
    }else if(herb||scout)panel(929,herb?417:579,edge,.68,sign*74);
    if(travel||elder||herb){
      drape(2,[[1394,153,137,0,edge],[1331,306,190,0,edge,sign*28,32],
        [travel?1130:1195,338,213,1,edge,sign*(travel?118:58),36],
        [travel?1111:1176,339,214,1,trim,sign*(travel?118:58),36]],
        12,sign===1?.69:-3.48,2.79);
    }
    scarf(elder?0x997954:herb?0x73835e:edge,travel?103:61,-sign*37);
    fold(2,[[1364,sign*91,174,57,edge],[1271,sign*135,164,48,edge],
      [1131,sign*149,161,45,edge,-sign*19],[1112,sign*149,162,45,trim,-sign*19],
      [1066,sign*154,158,44,edge,-sign*25]]);
    pin(sign*117,1305,198);
  }
  // Cargo moves with the original fingers and basket, including on walking rigs.
  function vial(j,x,y,z,c){
    rod(j,c,[x,y,z],[x,y+92,z],42,49,7);
    rod(j,c,[x,y+92,z],[x,y+119,z],49,20,7);
    rod(j,brass,[x,y+119,z],[x,y+143,z],20,23);
    rod(j,leather,[x,y+143,z],[x,y+159,z],15);
    rod(j,flax,[x,y+41,z],[x,y+69,z],49);
  }
  function sheaf(j,x,y,z,grain,n){
    for(let i=0;i<n;i++){
      const a=i*2.4,dx=sin(a)*(58+i*6),dz=cos(a)*72,h=108+(i%4)*30;
      const tip=[x+dx,y+h,z+dz];
      rod(j,grain?0xb38448:0x608066,[x,y,z],tip,5,3,3);
      rod(j,grain?0xe0b661:[0xa3c9ba,0x649e8d,0xd6e1ce][i%3],tip,
        [x+dx*1.46,y+h+62,z+dz*1.4],grain?17:25,0,4,.55);
    }
  }
  if(id==='mabry'){
    sheaf(13,-188,1014,339,false,5);
    sheaf(16,328,577,182,false,11);
  }else if(herb){
    vial(13,-185,1021,337,0x356867);
    for(let i=0;i<3;i++)vial(16,227+i*85,573+i%2*39,205, [0x9e512b,0x385c52,0x60384a][i]);
  }else if(role==='field'){
    sheaf(16,319,584,187,true,11);
  }else if(role==='baker'){
    for(let i=0;i<3;i++){
      const x=228+i*86,h=727+i%2*64;
      rod(16,0xa65d2d,[x,542,183],[x+36,h,190],45,46,7);
      rod(16,0xcc8042,[x+36,h,190],[x+41,h+34,190],46,17,7);
      for(let k=h-12;k>645;k-=38)tape(16,flax,[[x+6,k-11,234],[x+52,k+8,232]],6,true);
    }
  }else if(role==='dyer'){
    for(let i=0;i<4;i++){
      const x=208+i*66,y=778-42*(i%3),z=i%2?245:151,c=[shirt,trim,edge,0x744158][i];
      rod(16,c,[x,543,z],[x+28,y,z],49,51,8);
      rod(16,ink,[x+28,y,z],[x+28,y+5,z],27,27,8);
    }
    rod(13,edge,[-189,988,333],[-159,1190,334],39,49,8);
    rod(13,flax,[-171,1118,334],[-169,1145,334],49);
  }else if(rusk){
    for(const [j,x,y,z] of [[13,-204,993,330],[1,166,806,204]]){
      rod(j,leather,[x,y,z],[x,y+162,z],37);
      for(let k=0;k<4;k++)rod(j,k%2?0xaf693a:brass,[x,y+66+k*20,z],[x,y+83+k*20,z],56,53,8);
      for(const k of [49,146])rod(j,ink,[x,y+k,z],[x,y+k+13,z],61,60,8);
    }
  }
  if(rusk||id==='mabry'||role==='dyer'||role==='field'||id==='estate_scout'){
    for(const s of rusk?[-1,1]:[variant%2===0?1:-1]){
      let a=[s*81,1635,22];
      for(let k=0;k<5;k++){
        const b=[s*(110+9*(k%2)),1571-k*56,58+38*k];
        rod(4,k===4?trim:locks,a,b,38-k*3,33-k*3,6);
        a=b;
      }
      rod(4,locks,a,[s*121,1267,239],28,5);
    }
  }
  if((worker&&variant%3===1)||id==='overlook_scout'||id==='farm_peddler'){
    rod(4,locks,[0,1650,-47],[0,1674,-169],51,78,8);
    rod(4,locks,[0,1674,-169],[0,1651,-225],78,23,8);
    rod(4,trim,[0,1653,-110],[0,1657,-126],75,76,8);
  }
  if(hurn){
    // Short swept fringe and a notch through the outer brow.
    rod(4,locks,[-29,1688,102],[85,1610,77],21,0,5,.52);
    rod(4,locks,[-22,1681,126],[47,1613,123],19,0,5,.51);
    rod(4,locks,[-48,1664,121],[-84,1582,87],17,0,5,.68);
    tape(4,0xc79070,[[-53,1632,111],[-34,1603,122]],4);
  }
  if(rusk)for(const [x,y,z] of [[44,1547,122],[54,1555,112],[58,1539,108]]){
    rod(4,0xe7e1c2,[x,y,z-6],[x,y,z+4],5,4,4);
  }
  m.geometry=finish();
  m.userData.hearth18=id;
  m.userData.outfit=plated?'watch':trade?'merchant':apron?'worker':'civilian';
}
