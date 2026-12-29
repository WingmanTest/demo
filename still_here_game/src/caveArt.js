import {surface} from './grain16.js?v=1';
import * as T from 'three';
import {batch} from './dunwoldArt.js?v=32';

export const paints={
  reed: {fog:0x142b27,key:0x98dbab,sky:0x779e9e,rock:0x394841,cap:0x728345,glint:0xf4e37c,soil:0x495846,edge:0x1c4649},
  ice:  {fog:0x183857,key:0xb6e9ff,sky:0x86c9f9,rock:0x406886,cap:0xc1dfef,glint:0x76edff,soil:0xa6c8df,edge:0x1f647e},
  forge:{fog:0x2e1618,key:0xffae77,sky:0xcf7160,rock:0x403337,cap:0x966340,glint:0xff781a,soil:0x6c5551,edge:0x2f1a1e},
  tide: {fog:0x103344,key:0x78e2da,sky:0x8fbad0,rock:0x414f60,cap:0x699590,glint:0x67ffdb,soil:0xb6a687,edge:0x1e8c95},
  tomb: {fog:0x201d31,key:0xb9ade7,sky:0x9283ad,rock:0x484351,cap:0x9f895d,glint:0xeab154,soil:0x726975,edge:0x2c2534}
};
const pi=Math.PI, sides=[-1,1];
function build(g,parent,c,interior){
  const b=batch(g,parent,Math.abs(c.x)*171+91),p=paints[c.id];
  const {rng,add,crag,glow}=b;
  const box=(...a)=>add('block',...a);
  const post=(col,x,y,z,r,h,lean=0)=>add('stake',col,x,y,z,r,h,r,0,lean);
  const shard=(col,x,y,z,r,h,a,lit=false)=>add('shard',col,x,y,z,r,h,r,0,a,lit);
  const orb=(x,y,z,size,col=p.glint)=>{
    add('rock',col,x,y,z,size,size*1.32,size,0,0,true);
    if(size>.08)glow(x,y,z+.13,col,Math.max(1.4,size*10),.69);
  };
  const plank=(x,y,z,w,a=0)=>box(rng()<.5?0x745139:0x584332,x,y,z,w,.13,.36,a);
  function arch(x,y,z,r,w,col,stoneCount=15){
    for(let j=0;j<stoneCount;j++){
      const a=(j+.5)*pi/stoneCount;
      box(j===stoneCount>>1?p.cap:col,x+Math.cos(a)*r,y+Math.sin(a)*r,z,
        w,r*pi/stoneCount*.985,w*1.35,0,a);
    }
  }
  function wheel(x,y,z,r,detailed){
    add('ring',p.cap,x,y,z,r,r,r);
    add('ring',0x382e30,x,y,z+.07,r*.72,r*.72,r*.7);
    for(let i=0;i<6;i++)box(p.cap,x,y,z,.09*r,r*1.82,.09*r,0,i*pi/6);
    if(detailed)for(let i=0;i<18;i++){
      const a=i*pi/9;
      box(0x855233,x+Math.cos(a)*r*1.14,y+Math.sin(a)*r*1.14,z,.29*r,.22*r,.25*r,0,a);
    }
    orb(x,y,z+.12,r*.19);
  }
  function flag(x,y,z,k=1){
    post(0x392931,x,y+1.9*k,z,.064*k,3.8*k);
    box(p.cap,x,y+3.45*k,z,1.62*k,.087*k,.08*k);
    shard(p.cap,x,y+3.9*k,z,.13*k,.62*k,0);
    // Ragged cloth strips with a gold inverted spearhead woven through them.
    for(let j=-6;j<=6;j++){
      const h=(1.78+.78*(1-Math.abs(j)/6)+rng()*.24)*k;
      const xx=x+.096*k*j,zz=z+.12*k*Math.cos(j*.81);
      box(j%3?0x782637:0x641e2e,xx,y+3.38*k-h*.5,zz,.108*k,h,.065*k);
      if(Math.abs(j)<4)box(0xc19854,xx,y+(2.15+Math.abs(j)*.12)*k,zz+.048*k,.108*k,.28*k,.035*k);
    }
  }
  function cluster(x,y,z,s,k=1){
    if(c.id==='reed'){
      for(let i=0;i<11;i++){
        const h=k*(.62+rng()*1.25),a=rng()*.76-.38;
        const xx=x+rng()*.68-.34,zz=z+rng()*.86-.4;
        shard(i%3?0x697745:0x989049,xx,y+h*.42,zz,.062*k,h,a);
        if(i%4===0)orb(xx-Math.sin(a)*h*.38,y+h*.88,zz,(i===0 ? .105 : .052)*k);
      }
    }else if(c.id==='ice'){
      for(let j=0;j<6;j++){
        const h=k*(1+rng()*2.8);
        const xx=x+s*rng(),zz=z+rng();
        shard(j%2?0x528cb7:0x8fd7e9,xx,y+.37*h,zz,.18*h,h,s*(.08+j*.058));
      }
      glow(x,y+.6,z+.42,p.glint,2.35,.58);
    }else if(c.id==='forge'){
      post(0x332b2e,x,y+1.1*k,z,.4*k,2.7*k);
      for(let j=0;j<5;j++){
        add('stake',j===2?p.glint:0xa27951,x,y+(.46+j*.39)*k,z,.44*k,.106*k,.44*k,0,0,j===2);
      }
      orb(x,y+2.65*k,z,.28*k);
    }else if(c.id==='tide'){
      // Splayed ribs from a wreck.
      post(0x594039,x,y+1.05*k,z,.142*k,2.65*k,-s*.3);
      post(0x976441,x+s*.32*k,y+2.05*k,z,.158*k,.2*k,-s*.3);
      for(let j=0;j<5;j++){
        const size=k*(.08+rng()*.21);
        crag(x+rng()-.5,y+.1,z+rng(),size,size*.56,size,0xb58864);
      }
    }else flag(x,y,z,k);
  }
  function gate(x,y,z,side=1){
    const front=z+side*.4;
    // Recess the opening behind the stone lip. Inside, daylight marks both exits.
    add('rock',interior?0xc6d9c9:0x06080b,x,y+.49,z,3.26,4.03,.45,0,0,true);
    if(interior)glow(x,y+1.6,z+side*.59,0xffe0ac,5.4,.83);
    if(!interior){
      glow(x,y+.95,z+.65,p.glint,5.9,.26);
      for(const side of sides)for(let i=0;i<4;i++)crag(x+side*(1.35+i*.28),y+.09,z+.7,.51,.18+i*.22,.5,p.rock);
    }
    for(const s of sides){
      for(let j=0;j<5;j++){
        const u=x+s*(3.48+j*.73);
        crag(u,y+.76,z-side*rng()*.6,1.45,2.7+rng()*1.44,1.6,p.rock);
      }
      if(c.id==='forge'||c.id==='tomb'){
        for(let j=0;j<5;j++)box(j===4?p.cap:p.rock,x+s*2.48,y+.16+j*.47,front,.84,.45,1.24);
        cluster(x+s*3.4,y,z+side*1.48,s,1.18);
      }
    }
    if(c.id==='forge'||c.id==='tomb'){
      arch(x,y+2.02,front,2.48,.87,p.rock);
      arch(x,y+2.02,front+side*.66,2.13,.14,p.cap,19);
      wheel(x,y+4.46,front+side*.75,.81,c.id==='forge');
      if(c.id==='forge')for(const s of sides)wheel(x+s*2.57,y+2.25,front+side*.7,.64,true);
    }else{
      for(let j=-5;j<=5;j++){
        const u=x+j*.64,h=y+4.6-j*j*.082;
        crag(u,h,z,1.28,1.25,1.31,p.rock);
        crag(u,h+.84,z,.98,.52,1.12,p.cap);
        if(c.id==='ice')shard(0x95ddef,u,h-.95,front+side*.5,.25,.8+rng()*1.9,pi);
        if(c.id==='reed'){
          const length=.36+rng()*1.75;
          post(0x44562f,u,h-.33-length*.5,front+side*.85,.044,length);
          if(j%2)orb(u,h-.34-length,front+side*.85,.1);
        }
      }
      for(const s of sides){
        cluster(x+s*2.63,y,z+side*1.32,s,1.23);
        if(c.id==='reed'){
          for(let j=0;j<4;j++)post(0x503e2b,x+s*(2.6+j*.28),y+2,z+side*(.93+j*.2),.22+j*.04,5.23,-s*.24);
          arch(x,y+1.33,front+side*1.03,2.53,.34,0x634d32);
        }
        if(c.id==='tide'){
          for(let j=1;j<6;j++)cluster(x+s*(2.72+j*.12),y,z+side*(1.32+j*.76),s,1.24-j*.14);
          b.lamp(x+s*2.2,y,z+side*.88);
        }
      }
    }
  }
  return {...b,box,post,orb,plank,gate,cluster,wheel,flag,p};
}

export function makePortal(g,parent,ground,c){
  const b=build(g,parent,c,false),{root,p,gate,crag,box,rng,cluster,plank,orb}=b;
  const {x,z,name}=c.portal,y=ground(x,z);
  root.name=name;
  for(let i=0;i<30;i++){
    const dx=(rng()-.5)*15,h=(6+rng()*3)*(1-Math.abs(dx)*.082);
    const f=z-3-rng()*5;
    crag(x+dx,y+h*.28,f,2.4,h*.7,2.6,p.rock);
    crag(x+dx,y+h*.83,f,2,1.22,2.15,p.cap);
  }
  gate(x,y-.16,z);
  for(const s of sides){
    for(let i=0;i<44;i++){
      const xx=x+s*(2.4+rng()*6.5),zz=z+rng()*9;
      const w=.09+rng()**3*1.06;
      crag(xx,ground(xx,zz),zz,w,w*.65,w*.85,rng()<.7?p.rock:p.cap);
    }
    if(c.id==='reed'||c.id==='ice')for(let i=0;i<6;i++){
      const u=x+s*(2.95+rng()*2),v=z+1.41*i;
      cluster(u,ground(u,v),v,s,.55+rng()*.4);
    }
  }
  for(let i=0;i<18;i++){
    const zz=z+1+i*.47,yy=ground(x,zz);
    if(c.id==='tide' && i<13){
      for(const s of sides){
        const u=x+s*(1.25+.13*i);
        const h=ground(u,zz);
        crag(u,h,zz,.51,.14,.52,0x41545a);
        orb(u,h+.22,zz,.058);
      }
    }
    if(c.id==='reed')plank(x,yy+.064,zz,2.9+rng()*.45,(rng()-.5)*.065);
    if(['tomb','forge'].includes(c.id))for(const s of sides)
      box(i%4===0?p.cap:p.rock,x+s*.87,ground(x+s*.87,zz)+.015,zz,1.66,.11,.424);
  }
  if(c.id==='tomb')for(const s of sides){
    b.flag(x+s*2.95,ground(x+s*2.95,z+5),z+5,.76);
    for(let i=0;i<8;i++){
      const u=x+s*2.05,v=z+i*.95;
      box(0x453943,u,ground(u,v)+.12,v,.45,.3,.86);
    }
  }
  return b.finish();
}

function floorMesh(g,c,p){
  const w=36,h=c.length+10;
  const geo=new T.PlaneGeometry(w,h,w*2,h*2).rotateX(-Math.PI/2);
  const pos=geo.attributes.position,colors=[];
  const col=new T.Color(),soil=new T.Color(p.soil),edge=new T.Color(p.edge);
  const water=c.id==='reed'||c.id==='tide',ice=c.id==='ice';
  for(let i=0;i<pos.count;i++){
    const d=h*.5-5-pos.getZ(i),x=pos.getX(i)+c.x-c.centre(d);
    const ripples=Math.sin(2*d+.42*x)+Math.cos(.67*d-1.23*x)+Math.sin(.8*d+1.62*x);
    const width=c.span(d);
    const bank=Math.abs(x)+.26*ripples;
    const mix=T.MathUtils.smoothstep(bank,water?1.55:width*.44,water?2.9:width);
    col.copy(soil).lerp(edge,mix);
    col.multiplyScalar((.84+.094*ripples+.058*Math.cos(7*d+11*x))*T.MathUtils.clamp((width-Math.abs(x))*.52,.09,1));
    colors.push(col.r,col.g,col.b);
    pos.setY(i,-.035+.01*ripples);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mat=g.bend(new T.MeshStandardMaterial({vertexColors:true,roughness:water?.24:ice?.32:.83}),false);
  // The existing, shared brush texture gives shale its grain. Wet ground
  // uses moving glints while the ice keeps its scored fracture lines still.
  const bend=mat.onBeforeCompile,clock={value:0};
  mat.customProgramCacheKey=()=> 'grotto-floor-'+c.id;
  mat.onBeforeCompile=sh=>{
    bend(sh);
    sh.uniforms.caveGrain={value:surface()};
    sh.uniforms.caveTime=clock;
    sh.vertexShader='varying vec2 chamber;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nchamber=position.xz;');
    sh.fragmentShader='uniform sampler2D caveGrain; uniform float caveTime; varying vec2 chamber;\n'+sh.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec4 faults=texture2D(caveGrain,chamber*.144);
      vec4 pits=texture2D(caveGrain,chamber*.482);
      diffuseColor.rgb*=.51+.59*faults.r+.32*pits.g+.14*pits.r;
      ${ice?'diffuseColor.rgb+=vec3(.16,.34,.41)*(.66*faults.b+.31*pits.a);':''}
      ${water?`
      vec2 drift=chamber*vec2(.085,.47);
      float wave=texture2D(caveGrain,drift+vec2(.009,-.051)*caveTime).r;
      float wave2=texture2D(caveGrain,drift.yx+vec2(.046,.012)*caveTime).r;
      float gleam=smoothstep(.62,.83,wave*wave2);
      diffuseColor.rgb+=vec3(.34,.73,.61)*gleam;
      `:''}
      `);
  };
  const floor=new T.Mesh(geo,mat);
  floor.userData.time=clock;
  floor.position.set(c.x,0,c.z-c.length*.5);
  return floor;
}

export function makeInterior(g,c){
  const b=build(g,g.scene,c,true);
  const {p,root,rng,box,post,orb,crag,add,plank,glow,cluster}=b;
  root.name=c.portal.name;
  const floor=floorMesh(g,c,p);root.add(floor);
  b.gate(c.centre(0),0,c.z,-1);
  b.gate(c.centre(c.length),0,c.z-c.length);
  for(let d=0;d<=c.length;d++){
    const x=c.centre(d),z=c.z-d,w=c.span(d);
    for(const s of sides){
      const u=x+s*w;
      if(c.id==='forge'){
        const h=3+rng()*2;
        post(p.rock,u+s*.94,h*.45,z,1.15,h);
        if(d%3===0)box(p.glint,u,.062,z,.26,.12,2.72,0,0,true);
      }else{
        crag(u+s*1.32,1,z,1.62,2.5+rng()*2.1,1.8,p.rock);
        crag(u+s*.52,.31,z,1.11,1.08+rng(),1.52,rng()<.3?p.cap:p.rock);
      }
      if(d>4 && d<c.length-4 && d%(c.id==='reed'?3:6)===0)
        cluster(u-s*.71,0,z,s,.52+rng()*.62);
      if(c.id==='ice'&&d%4===0){
        add('shard',p.glint,u-s*.83,.58,z,.21,1.58,.21,0,s*.32,true);
        glow(u-s*1.13,.81,z,p.glint,3.31,.68);
      }
      if(c.id==='tide'||c.id==='reed'){
        for(let j=0;j<3;j++){
          const xx=x+s*(2.67+rng()*(w-2.67));
          const zz=z+rng(),r=.09+rng()*.29;
          add('rock',p.glint,xx,.007,zz,r,.017,.045,0,0,true);
          if(j===0&&d%3===0)glow(xx,.083,zz,p.glint,1.28,.43);
        }
      }
      if(c.id==='forge'||c.id==='tomb'){
        for(let j=0;j<2;j++)box(j===1&&d%4===0?p.cap:p.rock,x+s*(.54+1.07*j),.012,z,1.04,.047,.963);
        if(c.id==='forge'&&d%4===0)box(0xe55717,x+s*2.18,.03,z,.078,.06,3.94,0,0,true);
      }
      for(let j=0;j<3;j++){
        const r=.09+rng()*.24;
        crag(u-s*rng()*1.36,0,z+rng(),r,r*.78,r*.88,p.rock);
      }
    }
    if(c.id==='ice'){
      for(const side of sides){
        const xx=x+side*(2.22+rng()*1.05);
        if(d%8<3){
          const h=.5+rng()*1.83;
          add('shard',0x88d9ed,xx,h*.37,z,.48,h,.48,0,-side*.31);
          add('shard',0x5097bd,xx+side*.21,h*.19,z+.23,.29,h*.78,.28,0,side*.3);
        }
        crag(xx,.02,z,.32,.16,.48,0x629ac2);
      }
    }
    if(c.id==='tide' && d%3===0){
      for(const side of sides){
        const xx=x+side*2.65;
        cluster(xx,0,z,side,.56+.24*Math.cos(d*.34));
        crag(xx,.1,z,.75,.32,1.3,0x517677);
        crag(xx+side*.33,.18,z-.52,.5,.18,.72,p.rock);
      }
    }
    if(c.id==='forge' && d%9===0){
      for(const side of sides){
        const xx=x+side*2.93;
        post(p.rock,xx,1.18,z,.56,2.67);
        for(const h of [.23,1.92,2.53])post(p.cap,xx,h,z,.68,.14);
        b.wheel(xx,2.15,z+.54,.59,true);
        glow(xx,2.24,z+.93,p.glint,3.22,.64);
      }
    }
    if(c.id==='reed'&& d%3===1){
      for(const side of sides){
        const xx=x+side*(1.97+rng()*.4);
        cluster(xx,0,z,side,.55+rng()*.24);
        crag(xx,.012,z,.49,.092,.67,0x515c2e);
      }
    }
    if(c.id==='reed' && w<5.25)for(const dz of [0,.48])plank(x,.047,z-dz,2.8+rng()*.57);
    if(c.id==='tomb'&&d%6===0)for(const s of sides){
      box(p.rock,x+s*2.56,.4,z,.47,.83,.55);
      orb(x+s*2.56,.98,z,.144);
    }
  }
  const fires=c.chambers.map((r,i)=>{
    const d=r.at+2,x=c.centre(d)+r.offset,z=c.z-d;
    const marker=new T.Group();
    marker.position.set(x,1.44,z);
    marker.visible=false;root.add(marker);
    if(c.id==='ice'){
      for(let k=-1;k<=1;k++){
        const h=2.24-.44*Math.abs(k);
        add('shard',k===0?0xc6f6ff:0x719bd3,x+k*.52,h*.47,z,.38,h,.38,0,-k*.25);
      }
      b.add('ring',0xefe2b0,x,1.19,z+.36,.53,.53,.53);
    }else if(c.id==='forge'){
      post(0x674134,x,.52,z,.82,1.15);
      for(const h of [.28,.97])post(p.glint,x,h,z,.94,.09);
      if(i===2)post(0xd34913,x,1.1,z,.58,.18);
      else b.wheel(x,1.44,z,.84,true);
    }else if(c.id==='tomb'){
      if(i<3)b.flag(x,0,z,.88);
      else{
        box(p.rock,x,.42,z,3.3,.86,1.38);
        box(p.cap,x,.91,z,3.52,.18,1.52);
        for(const s of sides)b.lamp(x+s*1.94,0,z);
      }
    }else{
      if(c.id==='tide'||i===0)for(const s of sides)for(let j=-3;j<=3;j++){
        const w=1.11-.079*j*j;
        box(0x6a452e,x+s*w,.4,z+j*.53,.21,.88,.69,-s*j*.29);
        if(j%2===0)post(0x9b6740,x+s*w,.76,z+j*.53,.109,1.51,-.3*s);
      }
      post(0x70513e,x,.88,z,.115,1.8);
      post(0x352e2c,x,1.58,z,.38,.31);
    }
    orb(x,1.86,z,.158);
    const seal=new T.Mesh(new T.TorusGeometry(.63,.052,5,32),g.basic(p.glint));
    seal.position.y=.75;marker.add(seal);
    glow(0,.74,0,p.glint,4.25,1,marker);
    return marker;
  });
  const light=new T.PointLight(p.glint,14,9,1.65);root.add(light);
  const result=b.finish();
  return {...result,fires,
    update(t,x,z){
      result.update(t,x,z);
      floor.userData.time.value=t;
      light.position.set(x-1.22,2.55,z-2.9);
      light.intensity=13.3+1.48*Math.sin(t*2.4);
      for(const f of fires)if(f.visible)f.rotation.y=t*.9;
    },
    dispose(){
      floor.geometry.dispose();floor.material.dispose();
      for(const f of fires)f.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
      result.dispose();
    }};
}
