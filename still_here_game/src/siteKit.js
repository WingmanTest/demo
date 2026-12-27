// Zone-independent placement. The art recipe owns the palette, footprint and silhouette.
// A site's source coordinate remains its map pin. Local +Z faces the approach.
import * as T from 'three';
import {surface} from './grain16.js?v=1';
import {paint} from './homestead.js?v=23';

export function siteKit({gfx,world,level,root,definitions,recipe}){
  const ground=world.parish.ground;
  const solid=gfx.lambertFade(0xffffff,{side:T.DoubleSide,vertexColors:true});
  // Reuse the existing character grain. Object-space projection keeps the finish
  // attached to each piece as the world bends, including the bridge on a slope.
  const base=solid.onBeforeCompile;
  solid.customProgramCacheKey=()=> 'weathered-sites-v1';
  solid.onBeforeCompile=shader=>{
    base(shader);
    shader.uniforms.siteMask={value:surface()};
    shader.vertexShader='varying vec3 sitePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsitePos=position;');
    shader.fragmentShader='varying vec3 sitePos;uniform sampler2D siteMask;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 local=vec2(sitePos.x+.64*sitePos.z,sitePos.y+.47*sitePos.z-.21*sitePos.x);
      vec4 grain=texture2D(siteMask,local*.39);
      float warm=smoothstep(.01,.057,diffuseColor.r-diffuseColor.b);
      vec4 streak=texture2D(siteMask,local*vec2(.7,1.4+warm));
      float dirt=1.-smoothstep(.0,1.2,sitePos.y+.6*(grain.r-.65));
      float patina=.72+.42*(grain.r+streak.r-.77)+.17*(grain.g-.5)+.24*(grain.b-grain.a);
      diffuseColor.rgb*=max(.32,patina)*mix(vec3(1.),vec3(.55,.62,.51),dirt);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.059,.073,.032),.38*(1.-warm)*smoothstep(.69,.9,grain.r+streak.r*.16));
    `);
  };
  const light=gfx.basic(0xffffff,{side:T.DoubleSide,vertexColors:true});
  const water=gfx.lambertFade(0x96b9be,{side:T.DoubleSide,vertexColors:true});
  const flow={value:0},fallBase=water.onBeforeCompile;
  water.customProgramCacheKey=()=> 'corrick-cascade-1';
  water.onBeforeCompile=shader=>{
    fallBase(shader);
    Object.assign(shader.uniforms,{flow,foam:{value:surface()}});
    shader.vertexShader='varying vec3 rockPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrockPos=position;');
    shader.fragmentShader='uniform float flow;uniform sampler2D foam;varying vec3 rockPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float y=rockPos.y;
      vec2 uv=vec2(rockPos.x+.029*sin(y*4.+flow*6.),y*.18+flow*.57);
      float crest=texture2D(foam,uv).r*.8+texture2D(foam,uv*vec2(2.2,1.7)).r*.4;
      float white=1.-smoothstep(.23,.89,y)+smoothstep(4.92,5.92,y);
      diffuseColor.rgb=mix(vec3(.042,.118,.159),vec3(.67,.81,.8),smoothstep(.31,1.09,crest+white*.33));
    `);
  };
  const shadow=gfx.basic(0x07080e,{transparent:true,opacity:.57,vertexColors:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const entries=definitions.map(def=>{
    const spec=recipe(def);
    if(!spec)throw Error('No art for '+def.id);
    const x=spec.x??def.x,z=spec.z??def.z,yaw=spec.yaw??def.ry??0;
    const c=Math.cos(yaw),s=Math.sin(yaw),y=ground(x,z);
    const localY=(u,v)=>ground(x+c*u+s*v,z-s*u+c*v)-y;
    // Register once, independent of visual distance. Never make an entire arch or bridge solid.
    for(const [u,v,w,d] of spec.walls||[]){
      level.addCollider({x:x+c*u+s*v,z:z-s*u+c*v,hx:w/2,hz:d/2,c,s,ext:Math.hypot(w,d)/2,chunkKey:'site/'+def.id});
    }
    return {def,x,y,z,yaw,spec,localY};
  });
  // A shallow gradient follows the triangulated ground, independent of shadow maps.
  function shade(h,rx,rz){
    const pos=[],rgba=[],idx=[],n=12;
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
      const u=i*2/n-1,v=j*2/n-1,x=u*rx,z=v*rz;
      pos.push(x,h(x,z)+.021,z);
      rgba.push(1,1,1,Math.min(1,Math.max(0,1-(u*u+v*v))*2.5));
      const k=i*(n+1)+j;
      if(i*j)idx.push(k,k-1,k-n-1,k-1,k-n-2,k-n-1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
    geo.setIndex(idx);
    return new T.Mesh(geo,shadow);
  }
  function build(e){
    const {spec,def,localY}=e,g=new T.Group();
    g.name='site/'+def.id;
    g.position.set(e.x,e.y,e.z);g.rotation.y=e.yaw;
    const body=paint(gfx),glow=paint(gfx),moving=paint(gfx);
    spec.draw({ ...body,glow,moving,ground:localY,def });
    g.add(body.mesh(solid));
    if(glow.count())g.add(glow.mesh(light));
    if(moving.count()){
      e.effect=moving.mesh(spec.flow?water:light);g.add(e.effect);
    }
    if(spec.shade)g.add(shade(localY,...spec.shade));
    root.add(g);
    e.group=g;
    e.bounds=new T.Box3().setFromObject(g).expandByScalar(.4);
  }
  function release(e){
    root.remove(e.group);
    for(const mesh of e.group.children)mesh.geometry.dispose();
    e.group=e.bounds=e.effect=null;
  }
  function update(time,x,z){
    flow.value=time;
    for(const e of entries){
      const d=(x-e.x)**2+(z-e.z)**2;
      if(d>125**2){if(e.group)release(e);continue}
      if(!e.group&&d<95**2)build(e);
      if(!e.group)continue;
      const show=d<88**2&&(!world.sight?.enabled||world.sight.visible(e.bounds));
      e.group.visible=show;
      if(show&&e.effect)e.spec.animate?.(e.effect,time);
    }
  }
  return {update};
}
