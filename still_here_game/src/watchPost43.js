// Fits the existing east-verge lamp, basket and culvert in road_stops.
// Local -X faces the road, north is -Z. No triggers, loot or collisions.
import * as T from 'three';
import {paint} from './homestead.js?v=23';

function sprig(p,x,y,z,i,size=1){
  const angle=i*2.4, dx=Math.sin(angle)*.14*size,dz=Math.cos(angle)*.14*size;
  const h=(.54+.07*Math.cos(5*i))*size;
  const at=t=>[x+dx*t,y+h*t,z+dz*t];
  p.beam(at(0),at(1),.009*size,.004*size,0x738361,4);
  for(let k=0;k<4;k++)for(const sign of [-1,1]){
    const [u,v,w]=at(.25+.18*k),a=angle+1.55*k;
    const len=(.164-.018*k)*size*sign;
    function leaf(r,l,b){
      return [u+len*(r*Math.cos(a)-l*Math.sin(a)),v+b*size,w+len*(r*Math.sin(a)+l*Math.cos(a))];
    }
    const base=leaf(0,0,0),rib=leaf(.59,0,.066),notch=leaf(.72,0,.071);
    for(const j of [-1,1]){
      const rim=leaf(.48,.34*j,.034),tip=leaf(1,.2*j,.13);
      p.tri(base,rim,rib,j<0?0x78915a:0x9bb376);
      p.tri(rib,rim,tip,k===3?0xcadd99:0xb0c98c);
      p.tri(rib,tip,notch,0xd1dfa3);
    }
  }
}

function post(gfx){
  const p=paint(gfx),{beam,box,tri,oval}=p;
  const oak=0x51392b,edge=0x996740,iron=0x302d30,brass=0xb58c56;
  // Roadside herb cart, on the far side of Merren's interaction point.
  const wood=[0x6f4930,0x583c2c,0x85593c,0x64452c];
  for(let i=0;i<8;i++)box(1.48,.78,-1.19+i*.317,1.31,.092,.307,wood[i%4]);
  for(const x of [.92,2.04]){
    box(x,.658,-.08,.14,.17,2.75,oak);
    for(const z of [-1.34,1.17]){
      box(x,1.38,z,.108,1.88,.114,oak);
      box(x,1.03,z,.12,.11,.13,iron);
      box(x,2.23,z,.12,.077,.13,brass);
    }
    for(let i=0;i<(x<1?1:4);i++)box(x,.915+.155*i,-.08,.077,.145,2.5,wood[(i+1)%4]);
    beam([x,.66,1.05],[x,.15,2.49],.065,.043,oak);
    box(x,2.27,-.085,.12,.12,2.81,oak);
    for(const z of [-1.32,1.15])beam([x,1.81,z],[x,2.24,z-Math.sign(z)*.41],.055,.056,edge,4);
  }
  for(const z of [-1.325,1.16]){
    for(let i=0;i<3;i++)box(1.48,.91+i*.16,z,1.12,.15,.09,wood[i]);
    box(1.48,1.35,z,1.35,.07,.14,edge);
  }
  for(const x of [.71,2.25]){
    const wheel=(a,r)=>[x,.62+r*Math.cos(a),-.23+r*Math.sin(a)];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,b=a+Math.PI/8;
      beam(wheel(a,.563),wheel(b,.563),.065,.065,wood[i%4],6);
      beam(wheel(a,.608),wheel(b,.608),.029,.029,iron,6);
      if(!(i%2))beam(wheel(a,.09),wheel(a,.565),.045,.024,edge,5);
    }
    beam([x-.15,.62,-.23],[x+.15,.62,-.23],.131,.131,oak,9);
    beam([x-.16,.62,-.23],[x+.16,.62,-.23],.072,.072,iron,8);
  }
  // Sag the weathered oilcloth between the bows. Face the opening west.
  const roof=(i,j)=>[.66+i*.137,2.22+.44*Math.sin(i*Math.PI/12)-.067*Math.sin(j*Math.PI/6)**2,
    -1.55+j*.49];
  for(let j=0;j<6;j++)for(let i=0;i<12;i++){
    const a=roof(i,j),b=roof(i+1,j),c=roof(i,j+1),d=roof(i+1,j+1);
    const wax=[0x485049,0x53584f,0x5d6155,0x4e544c][(i+2*j)%4];
    tri(a,b,c,wax);tri(c,b,d,wax);
    if(j===0||j===3)beam(a,b,.023,.023,oak,4);
    if(j===5)beam(c,d,.028,.028,edge,5);
    if(i===0||i===11){
      const l=i===0?a:b,r=i===0?c:d;
      const hem=[l[0],l[1]-.16-.04*(j%2),l[2]+.24];
      tri(l,r,hem,0x672f30);
      beam(l,hem,.011,.011,brass,4);beam(r,hem,.011,.011,brass,4);
    }
  }
  // Drying plants, stoneware bottles, linen rolls, an open mortar and pestle.
  for(let k=0;k<4;k++){
    const z=-1.05+k*.27;
    beam([.92,2.22,z],[.92,2,z],.012,.012,edge,4);
    for(let j=-2;j<=2;j++)
      beam([.92,2.04,z],[.94+j*.03,1.69-.06*Math.cos(j+k),z+.04*j],.014,.044,
        [0x8a934c,0x757541,0xa09c58,0x616738,0x94874b][j+2],5);
    beam([.92,1.964,z],[.92,2,z],.04,.042,brass,6);
  }
  box(1.13,1.04,-.09,.62,.10,2.38,oak);
  for(let i=0;i<4;i++){
    const x=1.12,z=-.94+i*.229,h=1.29+(i%2)*.1,c=[0x7c4a28,0x42614d,0x8a6544,0x4d4136][i];
    beam([x,1.08,z],[x,h-.06,z],.08,.092,c,9);
    beam([x,h-.06,z],[x,h,z],.092,.038,c,9);
    beam([x,h,z],[x,h+.06,z],.042,.04,c,8);
    beam([x,h+.06,z],[x,h+.095,z],.033,.034,edge,6);
    beam([x,1.14,z],[x,1.21,z],.093,.094,0xc0a67c,9);
  }
  for(let i=0;i<3;i++){
    const y=1.17+(i===2?.134:0),z=.8+.18*(i===2?.5:i);
    beam([.904,y,z],[1.39,y,z],.082,.084,0xcbbb99,10);
    beam([1.12,y,z],[1.15,y,z],.088,.089,oak,8);
  }
  beam([1,1.09,.31],[1,1.25,.31],.083,.15,0x5c554e,9);
  beam([1,1.25,.31],[1,1.256,.31],.122,.122,iron,9);
  beam([1,1.21,.31],[.9,1.49,.42],.022,.039,0xaa8863,6);
  // Tareth's saved position is (+1.50, +1.40) relative to this stop.
  // Park the wagon up the verge, leaving the basket and lamp on their anchors.
  const wagonEnd=p.count();
  // Retain the original lamp's lit core. Reinforce its existing bracket.
  box(.30,1.59,1.70,.17,3.22,.176,oak);
  box(-.38,3.27,1.70,1.61,.105,.129,edge);
  beam([.3,2.66,1.7],[-.66,3.23,1.7],.045,.042,oak,5);
  for(const y of [.19,.35,2.58,3.16])box(.3,y,1.7,.20,.061,.20,iron);
  for(const y of [2.84,3.16])box(-1.01,y,1.7,.29,.035,.28,iron);
  for(const x of [-1.13,-.89])for(const z of [1.58,1.82])box(x,3,z,.021,.32,.021,iron);
  beam([-1.01,3.17,1.7],[-1.01,3.25,1.7],.189,.04,iron,6);
  const bracketEnd=p.count();
  // Basket at the old prop anchor, safely outside the central four metres.
  for(let i=0;i<8;i++)beam([-.75,.044*i,.55],[-.75,.044*i+.046,.55],
    .25+i*.011,.26+i*.011,i%2?edge:oak,11);
  for(let i=0;i<7;i++)sprig(p,-.75+.16*Math.cos(i*2.4),.28,.55+.16*Math.sin(i*2.4),i,.9);
  const stonesStart=p.count();
  for(let i=0;i<7;i++)oval(.31+.24*Math.sin(i),.045,1.7+.24*Math.cos(i),.16,.126,.145,0x5d5751);
  const mesh=p.mesh();
  const pos=mesh.geometry.attributes.position;
  for(let i=0;i<wagonEnd;i++)pos.setZ(i,pos.getZ(i)-2.75);
  // Set the lamp behind the speakers so the arm clears both faces in portrait.
  for(let i=wagonEnd;i<pos.count;i++)if(i<bracketEnd||i>=stonesStart)pos.setZ(i,pos.getZ(i)-2.57);
  mesh.name='Merren · east verge';
  mesh.frustumCulled=true;
  return mesh;
}

// Keep the source pickup groups and halos. Their owner controls visibility,
// rotation, collection and save state. Remove only presentation on unmount.
const mounted=new WeakSet();
export function dressWatchPost(gfx,group,fen=[]){
  if(!group||mounted.has(group))return null;
  mounted.add(group);
  const lamp=[],replaced=[],plants=[],mesh=post(gfx);
  let halo,oldGlow;
  function hide(obj){
    if(obj.visible){obj.visible=false;replaced.push(obj);}
  }
  for(const m of group.children){
    if(!m.isMesh)continue;
    const {x,y,z}=m.position;
    if(z===1.7){
      lamp.push([m,x,z]);
      m.position.z-=2.57;
    }
    if(x===-.15&&z===1.7&&y>=3){
      m.position.x=-1.01;
      if(m.geometry.type==='SphereGeometry'){
        halo=m;oldGlow=m.material;
        const glow=oldGlow.clone();
        glow.customProgramCacheKey=()=> 'southern-post-halo';
        glow.onBeforeCompile=shader=>{
          oldGlow.onBeforeCompile(shader);
          shader.vertexShader='varying vec3 bulb;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>','#include <begin_vertex>\n bulb=normalMatrix*normal;');
          shader.fragmentShader='varying vec3 bulb;\n'+shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            'diffuseColor.a*=2.4*pow(max(0.,normalize(bulb).z),5.);\n#include <opaque_fragment>');
        };
        m.material=glow;
      }
    }
    if((x===-.75&&z===.55&&y===.18)||(m.geometry.type==='ConeGeometry'&&z>=.5&&z<=.61&&y===.46))hide(m);
  }
  group.add(mesh);
  const p=paint(gfx);
  for(let i=0;i<5;i++)sprig(p,.14*Math.sin(i*2.4),0,.14*Math.cos(i*2.4),i,1.35);
  const mint=p.mesh(gfx.lambert(0xffffff,{side:T.DoubleSide,vertexColors:true,emissive:0x1b2911}));
  mint.name='Widow’s Mint';
  mint.frustumCulled=true;
  for(const {g} of fen){
    if(!g)continue;
    for(const leaf of g.children)if(leaf.geometry?.type==='ConeGeometry')hide(leaf);
    const tuft=mint.clone();
    g.add(tuft);plants.push(tuft);
  }
  let disposed=false;
  return ()=>{
    if(disposed)return;
    disposed=true;
    mounted.delete(group);
    for(const [m,x,z] of lamp){m.position.x=x;m.position.z=z;}
    if(halo){halo.material.dispose();halo.material=oldGlow;}
    for(const m of replaced)m.visible=true;
    for(const m of plants)m.removeFromParent();
    mesh.removeFromParent();
    for(const m of [mesh,mint]){m.geometry.dispose();m.material.dispose();}
  };
}
