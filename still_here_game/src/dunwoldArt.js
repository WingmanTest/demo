import * as T from 'three';
import {deep,centre,span,chambers} from './westmarch.js?v=31';

// A shared mottled mineral grain and a handful of instanced meshes per site.
// Use local seeds so visiting a ruin never consumes the combat RNG.
let grain, halo;
function textures(){
  if(grain)return;
  const n=128,a=new Uint8Array(n*n*4),b=new Uint8Array(a.length);
  let seed=1452;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i*Math.PI/64,y=j*Math.PI/64,k=(i+j*n)*4;
    const fleck=(seed=seed*16807%2147483647)/2147483647;
    const vein=Math.sin(y*9+2*Math.sin(3*x)+Math.sin(x*5+y*7));
    const v=196+19*Math.cos(x+y*2)+13*Math.cos(2*y-5*x)+12*vein+14*fleck;
    a.set([v,v,v,255],k);
    const r=Math.hypot(i-63.5,j-63.5)/64;
    b.set([255,255,255,255*Math.max(0,1-r)**3],k);
  }
  grain=new T.DataTexture(a,n,n);grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;
  halo=new T.DataTexture(b,n,n);halo.magFilter=T.LinearFilter;
  grain.needsUpdate=halo.needsUpdate=true;
}
export function batch(g,parent,seed){
  textures();
  const root=new T.Group();parent.add(root);
  const rng=()=> (seed=seed*16807%2147483647)/2147483647;
  const rock=new T.DodecahedronGeometry(1,0);
  const pos=rock.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const k=1+.13*Math.sin(5*x+3*y+7*z);
    pos.setXYZ(i,x*k+y*.22,y*k,z*k);
  }
  rock.computeVertexNormals();
  const shapes={rock,ring:new T.TorusGeometry(1,.115,6,32),block:new T.BoxGeometry(),stake:new T.CylinderGeometry(.85,1,1,8),shard:new T.ConeGeometry(1,1,5)};
  const stone=g.bend(new T.MeshStandardMaterial({map:grain,roughness:.9,flatShading:true}),true);
  const bend=stone.onBeforeCompile;
  stone.customProgramCacheKey=()=> 'dunwold-stone';
  stone.onBeforeCompile=sh=>{
    bend(sh);
    sh.vertexShader='varying vec3 quarry;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nquarry=(instanceMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader='varying vec3 quarry;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 fault=quarry.xy*vec2(.65,1.9)+quarry.zz*vec2(.49,.23);
      float grit=texture2D(map,fault*.9).r;
      float seam=texture2D(map,fault*.26+grit*.22).r;
      diffuseColor.rgb*=.57+.73*grit+.64*(seam-.65);
      diffuseColor.rgb*=mix(vec3(.61,.57,.56),vec3(1.),smoothstep(.0,1.1,quarry.y));
    `);
  };
  const bright=g.basic(0xffffff);
  const bins=new Map(),tmp=new T.Object3D(),glows=[];
  function add(kind,tint,x,y,z,w,h,d,ry=0,rz=0,light=false){
    const id=kind+(light?'lit':'');
    if(!bins.has(id))bins.set(id,{kind,light,rows:[]});
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,ry,rz,'YXZ');tmp.updateMatrix();
    bins.get(id).rows.push([tmp.matrix.clone(),new T.Color(tint)]);
  }
  const crag=(x,y,z,w,h,d,col,lean=0)=>add('rock',col,x,y,z,w,h,d,rng()*6.28,lean);
  function glow(x,y,z,col,size,opacity,group=root){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:halo,color:col,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity}));
    sprite.position.set(x,y,z);sprite.scale.setScalar(size);
    group.add(sprite);glows.push([sprite,opacity]);
  }
  function lamp(x,y,z){
    add('stake',0x644637,x,y+.84,z,.085,1.9,.085);
    add('stake',0x312732,x,y+1.65,z,.19,.25,.19);
    add('rock',0xffc35a,x,y+1.92,z,.14,.39,.14,0,-.12,true);
    add('rock',0xfff5bb,x,y+1.88,z,.105,.23,.155,0,.13,true);
    glow(x,y+1.95,z,0xff8c35,3.8,.84);
  }
  function finish(){
    for(const {kind,light,rows} of bins.values()){
      const mesh=new T.InstancedMesh(shapes[kind],light?bright:stone,rows.length);
      rows.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      root.add(mesh);
    }
    bins.clear();
    return {root,update(t,x,z){
      glows.forEach(([s,opacity],i)=>{
        const p=s.getWorldPosition(tmp.position);
        // Billboard centres need the same curvature as the fixtures.
        s.position.y=(s.userData.level??=s.position.y)-g.bendDrop(p.x,p.z);
        s.visible=Math.abs(p.z-z)<24 && Math.abs(p.x-x)<24;
        s.material.opacity=opacity*(.94+.06*Math.sin(9*t+i*6));
      });
    },dispose(){
      root.removeFromParent();root.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.isSprite)m.material.dispose();});
      Object.values(shapes).forEach(s=>s.dispose());stone.dispose();bright.dispose();
    }};
  }
  return {root,rng,crag,add,lamp,glow,finish};
}

const slate=[0x646161,0x746f62,0x494b51,0x555853,0x737365,0x595858];
function arch(b,x,y,z,sign=1){
  const {add,crag,lamp}=b;
  const dark=sign>0?0x06090b:0x99b7c5;
  add('rock',dark,x,y+.36,z,3.18,3.95,.46,0,0,true);
  for(const s of [-1,1]){
    add('block',0x5a3925,x+s*2.13,y+1.48,z+sign*.65,.45,3.7,.46,0,-s*.06);
    add('block',0x7c5135,x+s*1.64,y+2.77,z+sign*.78,.28,1.68,.33,0,-s*.82);
    for(const h of [.45,2.95])add('block',0x332e2e,x+s*(2.04+h*.06),y+h,z+sign*.65,.48,.19,.49);
    lamp(x+s*2.47,y,z+sign*1.62);
    for(let i=0;i<4;i++)crag(x+s*(3.4+i*.69),y+.5,z+sign*.4,1.38,1.6+i*.48,1.74,slate[i]);
  }
  add('block',0x60412c,x,y+3.38,z+sign*.68,5.35,.42,.56,0,.022);
  crag(x,y+4.47,z-.51,4.3,1.02,2.4,0x505257);
}

export function makeSite(g,parent,ground,s){
  const b=batch(g,parent,-s.x+s.z*31),{root,rng,crag,add,lamp}=b;
  root.name=s.name;
  const {x,z}=s,y=ground(x,z);
  const stone=()=>slate[Math.floor(rng()*slate.length)];
  if(s.form==='mine'){
    for(let i=0;i<36;i++){
      const dx=rng()*15-7.5,dz=-2-rng()*6;
      const h=(1-Math.abs(dx)/10)*(4+rng()*5);
      crag(x+dx,y+h*.32,z+dz-1.1,1.9+rng()*1.8,h*.78,2.1,stone());
    }
    arch(b,x,y-.15,z+.12);
    for(let i=0;i<10;i++){
      const f=z+1.2+i*.9;
      add('block',0x473730,x,ground(x,f)+.044,f,2.14+rng()*.45,.14,.25,rng()*.13-.065);
      for(const sign of [-1,1]){
        if(i>7 && sign===1)continue;
        const a=x+sign*.83;
        add('block',0x453b32,a,ground(a,f)+.124,f,.088,.1,.94);
        add('stake',0x18161a,a,ground(a,f)+.19,f,.065,.062,.065);
      }
    }
  } else if(s.form==='watch'||s.form==='kiln'){
    const tower=s.form==='watch',r=tower?3.45:2.25;
    for(let j=0;j<(tower?14:6);j++)for(let i=0;i<16;i++){
      const a=(i+j%2*.5)*Math.PI/8;
      if((Math.cos(a)>.82 && j<6)||j>(tower?7:4)-Math.cos(a)*5+rng()*2)continue;
      const dx=x+Math.sin(a)*r,dz=z+Math.cos(a)*r;
      add('block',stone(),dx,y+j*.54-.25,dz,r*.39,.53,.85,a);
    }
    lamp(x+1.2,y,z+r+.6);
  } else if(s.form==='fold'){
    for(let i=0;i<26;i++)for(let h=0;h<2+rng()*2;h++){
      const a=x+(i<16?i*.78-6:(i<21?-6:5.7)),f=z+(i<16?-3:(i%5)*.86-1.6);
      crag(a,ground(a,f)+h*.36,f,.71,.38,.46,stone());
    }
    for(let i=0;i<4;i++)add('block',0x5c3c2b,x-4+i*2.5,y+1.3,z-2,.28,3+rng(),.28,0,rng()*.47-.24);
    add('block',0x63432d,x-.2,y+2.81,z-2,8.8,.3,.4,0,.08);
    lamp(x-3,y,z+2);
  } else {
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9,dx=x+Math.cos(a)*5,dz=z+Math.sin(a)*5,h=ground(dx,dz);
      if(s.form==='cairn'){
        for(let j=0;j<5;j++)crag(dx,h+j*.45,dz,1.46-j*.23,.44,1.14-j*.16,stone());
      } else crag(dx,h+1,dz,.87,2.3+rng()*2,.84,stone(),rng()*.33-.14);
    }
    lamp(x,y,z);
  }
  for(let i=0;i<94;i++){
    const a=rng()*6.28,r=3+rng()*8,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r,w=.08+rng()**3*.66;
    if(Math.abs(u-x)>2)crag(u,ground(u,v),v,w,w*.71,w*.86,stone());
  }
  return b.finish();
}

export function makeDeep(g){
  const b=batch(g,g.scene,706),{root,rng,crag,add,lamp,glow}=b;
  root.name='Dunwold Deep';
  const floor=new T.PlaneGeometry(38,104,76,208).rotateX(-Math.PI/2);
  const p=floor.attributes.position,colors=[],uv=floor.attributes.uv;
  for(let i=0;i<p.count;i++){
    const d=45-p.getZ(i),x=deep.x+p.getX(i)-centre(d);
    const k=span(d)-Math.abs(x),a=.5+.5*Math.cos(.87*x+.47*d+Math.sin(d)*.4);
    const tone=new T.Color(0x484246).lerp(new T.Color(0x988375),a*.4+rng()*.38)
      .multiplyScalar(T.MathUtils.clamp(k*.33,.13,1));
    if(Math.abs(x)<1.3)tone.multiplyScalar(1.16);
    colors.push(tone.r,tone.g,tone.b);
    uv.setXY(i,p.getX(i)/4,p.getZ(i)/4);
    p.setY(i,-.025-.03*rng());
  }
  floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));floor.computeVertexNormals();
  const path=new T.Mesh(floor,g.bend(new T.MeshStandardMaterial({map:grain,vertexColors:true,roughness:.74}),false));
  path.position.set(deep.x,0,deep.z-45);root.add(path);
  for(let d=-3;d<=deep.length+3;d+=1.25)for(const side of [-1,1]){
    const x=centre(d)+side*span(d),z=deep.z-d;
    const h=2.4+rng()*3.8;
    crag(x+side*1.65,h*.33,z,1.92,h*.77,2.12,0x475262);
    crag(x+side*.82,.36,z,1.21,.69+rng()*1.55,1.6,0x526270);
    for(let j=0;j<5;j++){
      const w=.08+.43*rng();
      crag(x-side*rng()*1.47,.02,z+rng(),w,w*.82,w*.94,slate[j]);
    }
    if(rng()<.26){
      for(let i=0;i<6;i++){
        const h=.35+1.45*rng();
        add('shard',i%2?0x67bec6:0x478aa5,x+side*(rng()-.88),h*.42,z+rng(),.09+h*.08,h,.17,0,rng()-.5,true);
      }
      glow(x-side*.86,.8,z+.5,0x51c6fb,3.3,.58);
    }
  }
  for(let d=4;d<90;d+=.83){
    const z=deep.z-d,x=centre(d);
    if(span(d)<5.7){
      add('block',0x694c37,x,.025,z,2.24+rng()*.4,.105,.25,rng()*.16-.08);
      for(const s of [-1,1])add('block',0x574c46,x+s*.83,.09,z,.08,.09,.94,-.245*Math.cos(d*.142));
    }
    if(rng()<.6)crag(x+4*rng()-2,-.05,z,.52,.12,.34,0x847872);
  }
  for(const d of [10,34,62,69]){
    const x=centre(d),z=deep.z-d;
    for(const s of [-1,1]){
      add('block',0x60412b,x+s*2.76,1.83,z,.39,3.94,.44,0,-s*.06);
      add('block',0x483734,x+s*2.76,2.57,z,.46,.27,.51);
      add('block',0x845839,x+s*2.43,3.22,z,.22,1.51,.3,0,-s*.82);
      lamp(x+s*2.3,0,z+.6);
    }
  }
  for(const d of [0,90]){
    const x=centre(d),z=deep.z-d;
    arch(b,x,0,z,d===0?-1:1);
    glow(x,1.7,z+(d===0?-1:1),0xffdd97,5,.83);
  }
  const fires=chambers.map((c,i)=>{
    const x=c.x+(i===1?-2:2),z=c.z-3.2;
    add('stake',0x675854,x,.23,z,.78,.46,.78);
    add('stake',0x544644,x,.64,z,.46,.55,.46);
    add('stake',0xb38249,x,1,z,.74,.22,.74);
    add('stake',0x3e302a,x,1.15,z,.67,.17,.67);
    add('stake',0xffb64a,x,1.26,z,.46,.08,.46,0,0,true);
    const fire=new T.Group();root.add(fire);fire.position.set(x,1.28,z);
    for(let j=0;j<8;j++){
      const f=new T.Mesh(new T.ConeGeometry(.23,.6+rng(),5),g.basic(j%2?0xff922d:0xffe47d));
      f.position.set(rng()*.6-.3,.28,rng()*.55-.27);fire.add(f);
    }
    glow(0,.42,0,0xff9b22,5,1,fire);
    fire.visible=false;
    return fire;
  });
  const result=b.finish();
  const key=new T.PointLight(0xff923f,12,8,1.67);root.add(key);
  return {...result,fires,dispose(){
    path.geometry.dispose();path.material.dispose();
    fires.forEach(f=>f.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}}));
    result.dispose();
  },update(t,x,z){
    result.update(t,x,z);
    const d=deep.z-z;
    const near=fires.find(f=>f.visible && Math.abs(f.position.z-z)<7);
    if(near)key.position.copy(near.position);
    else key.position.set(centre(d)-1.9,2.9,z-2.5);
    key.intensity=14+Math.sin(8*t)*.7;
    fires.forEach((f,i)=>{f.scale.y=1+.16*Math.sin(t*11+i);});
  }};
}
