import * as T from 'three';
import {rng} from 'sh/util';

// One transparent draw during a shower. Each drop and its short-lived
// splash share a world-space anchor, with no particles added to the scene.
export function showers({world,ground,market}) {
  const {gfx}=world,p=gfx.BU.uPlayer.value;
  const rand=rng(1643),pos=[],shape=[],cycle=[],indices=[],anchors=[];
  const roofs=market.layout.filter(([k])=>/^(inn|house|stall|bell)/.test(k))
    .map(([k,x,z,a])=>[x,z,Math.cos(a),Math.sin(a),...(k==='stall'?[1.61,1.1]:k==='bell'?[1.5,1.5]:[3.65,3.15])]);
  const clock={value:0};
  for(let j=0;j<440;j++){
    const a=rand(),b=.86+.41*rand(),h=.108+.148*rand();
    anchors.push({i:pos.length,x:18*rand(),z:18*rand()});
    const vertex=(x,y,z)=>{
      pos.push(0,0,0);shape.push(x,y,z);cycle.push(a,b);
    };
    let start=pos.length/3;
    vertex(-.009,0,0);vertex(.009,0,0);vertex(0,h,0);
    indices.push(start,start+1,start+2);
    // Broken rings on a subset of the drops.
    if(j%3===0)for(let k=0;k<9;k++) {
      const t=2*Math.PI*k/9+a;
      start=pos.length/3;
      for(const r of [1,.81])vertex(Math.cos(t)*r,-1,Math.sin(t)*r);
      if(k%4!==0)indices.push(start-2,start-1,start,start,start-1,start+1);
    }
  }
  const geo=new T.BufferGeometry(), points=new T.Float32BufferAttribute(pos,3);
  geo.setAttribute('position',points);
  geo.setAttribute('shape16',new T.Float32BufferAttribute(shape,3));
  geo.setAttribute('cycle16',new T.Float32BufferAttribute(cycle,2));
  geo.setIndex(indices);
  const mat=gfx.basic(0xc5d3df,{transparent:true,depthWrite:false,side:T.DoubleSide,fog:false});
  mat.forceSinglePass=true;
  const prev=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'corrick-shower';
  mat.onBeforeCompile=sh=>{
    prev(sh);sh.uniforms.tick16=clock;
    sh.vertexShader='uniform float tick16;attribute vec3 shape16;attribute vec2 cycle16;varying float veil16;\n'+
      sh.vertexShader.replace('#include <begin_vertex>',`
      float t=fract(tick16*cycle16.y+cycle16.x);
      float h=7.8*(1.-t);
      float d=length(position.xz-uPlayer);
      vec3 transformed=position;
      veil16=(1.-smoothstep(6.,8.8,d))*smoothstep(1.6,4.3,distance(position,cameraPosition));
      if(shape16.y<0.){
        transformed.xz+=shape16.xz*(.029+.343*t);
        transformed.y+=.026;
        veil16*=1.-smoothstep(.01,.29,t);
      } else {
        h+=shape16.y;
        transformed.y+=h;
        transformed.x+=.153*h;
        transformed.z+=.032*h;
        transformed.xz+=shape16.x*vec2(viewMatrix[0][0],viewMatrix[2][0]);
        veil16*=smoothstep(.0,.08,t)*smoothstep(.9,3.4,distance(transformed,cameraPosition));
      }`);
    sh.fragmentShader='varying float veil16;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=veil16;\n#include <opaque_fragment>');
  };
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.visible=false;mesh.name='Corrick showers';
  world.root.add(mesh);
  let px=Infinity,pz=Infinity;
  function recenter() {
    px=p.x;pz=p.y;
    for(let k=0;k<anchors.length;k++){
      const a=anchors[k],x=a.x+18*Math.round((px-a.x)/18),z=a.z+18*Math.round((pz-a.z)/18);
      if(a.wx===x&&a.wz===z)continue;
      a.wx=x;a.wz=z;
      const under=roofs.some(([rx,rz,c,s,w,d])=>Math.abs((x-rx)*c-(z-rz)*s)<w&&Math.abs((x-rx)*s+(z-rz)*c)<d);
      const y=ground(x,z)-(under?20:0);
      for(let i=a.i;i<(anchors[k+1]?.i??points.array.length);i+=3)points.setXYZ(i/3,x,y,z);
    }
    points.needsUpdate=true;
  }
  return (t,active)=>{
    const pulse=t%206;
    const amount=active?Math.min(1,(pulse-39)/9,(94-pulse)/13,(32-Math.abs(p.x+654))/10,(39-Math.abs(p.y-1165))/10):0;
    mesh.visible=amount>0;
    if(!mesh.visible)return;
    if(Math.abs(px-p.x)>.19||Math.abs(pz-p.y)>.19)recenter();
    clock.value=t;
    mat.opacity=.33*amount;
  };
}
