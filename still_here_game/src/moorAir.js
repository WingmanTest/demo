// One transparent pass, shared by cool, low-lying mist and windborne seed.
// The grid is anchored in world space. Its outer cells turn over at zero opacity.
import * as T from 'three';
import {rng} from 'sh/util';

function wisps(){
  const r=rng(314721), data=new Uint8Array(128*128);
  for(const step of [32,16,8,4,2]){
    const count=128/step, lattice=Float32Array.from({length:count*count},()=>r());
    const sample=(x,y)=>lattice[(y%count)*count+x%count];
    const smooth=t=>t*t*(3-2*t),mix=T.MathUtils.lerp;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const i=Math.floor(x/step),j=Math.floor(y/step),u=smooth(x/step-i),v=smooth(y/step-j);
      const a=mix(sample(i,j),sample(i+1,j),u),b=mix(sample(i,j+1),sample(i+1,j+1),u);
      data[x+y*128]+=Math.round(mix(a,b,v)*step*4);
    }
  }
  const tex=new T.DataTexture(data,128,128,T.RedFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export function moorAir(g,height,u){
  const geo=new T.BufferGeometry(), indices=[], uv=[], anchors=[], seeds=[];
  // Segments let the strips follow the curved horizon even during camera turns.
  function ribbon(n){
    const start=anchors.length/3;
    for(let i=0;i<=n;i++){
      for(let j=0;j<2;j++){
        uv.push(2*i/n-1,2*j-1);anchors.push(0,0,0);seeds.push(0,n===1?1:0);
      }
      const q=start+i*2;
      if(i<n)indices.push(q,q+2,q+1,q+1,q+2,q+3);
    }
  }
  for(let i=0;i<81;i++){
    ribbon(5);
    if(Math.abs(i%9-4)<=2&&Math.abs(Math.floor(i/9)-4)<=2)for(let j=0;j<5;j++)ribbon(1);
  }
  geo.setIndex(indices);
  const pos=new T.Float32BufferAttribute(anchors,3).setUsage(T.DynamicDrawUsage);
  const seed=new T.Float32BufferAttribute(seeds,2).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('seed',seed);
  const clock={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{...g.BU,clock,air:{value:g.scene.fog.color},cloud:{value:wisps()},
      weight:u.moorWeight,day:u.daylight,shadeMap:u.shadeMap,shadeCentre:u.shadeCentre},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying float strength;
      attribute vec2 seed;
      uniform float uK,uDs,clock,weight,day;
      uniform vec2 uPlayer,shadeCentre;
      uniform sampler2D shadeMap;
      varying vec2 st;
      varying vec3 data;
      void main(){
        st=uv;
        float d=length(position.xz-uPlayer),t=seed.x*73.1;
        vec3 p=position;
        float dust=seed.y;
        float alpha;
        vec2 right=vec2(viewMatrix[0][0],viewMatrix[2][0]);
        float glow=0.;
        if(dust<.5){
          alpha=smoothstep(5.8,13.,d)*(1.-smoothstep(18.,25.,d))*(.17+.12*seed.x);
          p.xz+=right*uv.x*(4.6+2.8*seed.x)+vec2(1.43,.67)*sin(.106*clock+t);
          p.y+=.93+.33*sin(t)+uv.y*(.84+.76*seed.x)+.13*sin(t+uv.x*3.+clock*.4);
        }else{
          p.xz+=vec2(1.63*sin(t+.26*clock),.77*sin(2.7*t+.39*clock));
          p.y+=1.61+.97*cos(t*1.37)+.46*sin(t+.58*clock);
          alpha=(1.-smoothstep(8.,14.,d))*(.44+.39*sin(t+.79*clock));
          glow=texture2D(shadeMap,.5+(p.xz-shadeCentre)/48.).g;
        }
        float drop=max(length(p.xz-uPlayer)-uDs,0.);
        p.y-=uK*drop*drop;
        vec4 mv=viewMatrix*vec4(p,1.);
        if(dust>.5)mv.xy+=uv*(.012+.017*seed.x);
        data=vec3(t,dust,glow);
        gl_Position=projectionMatrix*mv;
        strength=alpha*weight*smoothstep(5.,9.,-mv.z);
        if(alpha<.001)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      uniform float clock,day;
      uniform vec3 air;
      uniform sampler2D cloud;
      varying vec2 st;
      varying vec3 data;
      varying float strength;
      void main(){
        float fade=1.-smoothstep(.02,1.,dot(st,st));
        vec3 tone;
        if(data.y<.5){
          vec2 offset=vec2(data.x-clock*.016,data.x*.32);
          float v=texture2D(cloud,st*vec2(.59,.44)+offset).r;
          fade*=smoothstep(.21,.72,v)*(.97-.21*day);
          tone=air*1.36+vec3(.021,.032,.040);
        }else{
          tone=mix(vec3(.22,.31,.39),vec3(.75,.61,.35),day)+data.z*vec3(1.,.32,.034);
        }
        gl_FragColor=vec4(tone,fade*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Vessmoor low mist'; mesh.frustumCulled=false;mesh.renderOrder=-2;g.scene.add(mesh);
  let oldX,oldZ;
  function update(dt,x,z){
    clock.value+=dt;
    const cx=Math.round(x/7),cz=Math.round(z/7);
    if(oldX===cx&&oldZ===cz)return;
    oldX=cx;oldZ=cz;
    let n=0;
    for(let i=cx-4;i<=cx+4;i++)for(let j=cz-4;j<=cz+4;j++){
      const rand=rng(Math.imul(i,711317)^Math.imul(j,742807));
      const count=Math.abs(i-cx)<=2&&Math.abs(j-cz)<=2?6:1;
      for(let k=0;k<count;k++){
        const X=i*7+(rand()-.5)*6.6,Z=j*7+(rand()-.5)*6.6,Y=height(X,Z),s=rand();
        for(let a=k===0?12:4;a>0;a--,n++){
          pos.setXYZ(n,X,Y,Z);seed.setX(n,s);
        }
      }
    }
    pos.needsUpdate=seed.needsUpdate=true;
  }
  return {mesh,update};
}
