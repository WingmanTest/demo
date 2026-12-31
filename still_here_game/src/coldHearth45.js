// Presentation for the original Dunwold room. No quest, collision or save writes.
import * as T from 'three';
import {mergeGeometries} from '../vendor/three/addons/utils/BufferGeometryUtils.js';

function solids(g,parent,emissive=false) {
  const parts=[];
  function add(shape,tint,x,y,z,angle=0,tilt=0){
    const part=shape.index ? shape.toNonIndexed() : shape;
    part.rotateZ(tilt).rotateY(angle).translate(x,y,z);
    part.computeVertexNormals();
    part.deleteAttribute('uv');
    const color=new T.Color(tint),n=part.attributes.position.count;
    const attr=new T.BufferAttribute(new Float32Array(3*n),3);
    for(let i=0;i<n;i++)attr.setXYZ(i,color.r,color.g,color.b);
    part.setAttribute('color',attr);
    parts.push(part);
  }
  const block=(c,x,y,z,w,h,d,a=0,r=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,a,r);
  return {add,block,finish(){
    const mat=emissive?g.basic(0xffffff):g.bend(new T.MeshStandardMaterial({roughness:.81,metalness:.15}),false);
    mat.vertexColors=true;
    const mesh=new T.Mesh(mergeGeometries(parts),mat);
    parent.add(mesh);
    return mesh;
  }};
}

function firebasket(g,group,rng) {
  const iron=solids(g,group),flame=solids(g,group,true);
  for(const [y,r,h,c] of [[.14,.83,.13,0x373137],[.47,.72,.08,0x171923],[.76,.5,.12,0x312328],
    [.95,.77,.09,0x221f26],[1.12,.85,.13,0x452e24],[1.18,.88,.05,0xc58548],[1.27,.79,.16,0x20191c]]){
    iron.add(new T.CylinderGeometry(r,r*.96,h,12),c,0,y,0);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a);
    iron.block(0x221c21,x*.75,1.18,z*.75,.11,i%2?.58:.86,.12,a);
    iron.block(0x846044,x*.75,i%2?1.46:1.60,z*.75,.115,.095,.13,a);
    iron.block(0xad8154,x*.865,1.1,z*.865,.091,.091,.063,a,Math.PI/4);
    if(i%2===0){
      iron.block(0x302427,x*.54,.66,z*.54,.14,.85,.16,a);
      iron.add(new T.ConeGeometry(.101,.26,4),0x35272b,x*.75,1.76,z*.75,a);
    }
  }
  for(let i=0;i<70;i++){
    const a=i*2.4,r=.62*Math.sqrt(i/70),x=r*Math.cos(a),z=r*Math.sin(a);
    const h=.055+.12*rng();
    iron.add(new T.OctahedronGeometry(h),0x282128,x,1.34,z,a);
    flame.add(new T.OctahedronGeometry(h*.85),i%4?0xf36d1d:0xffcb54,x,1.405,z,a);
  }
  // Offset tapered sections let each tongue lean back towards the updraft.
  for(let i=0;i<19;i++){
    const a=i*2.4,r=.51*Math.sqrt(i/19),x=r*Math.cos(a),z=r*Math.sin(a);
    const h=1.37-r*1.5+rng()*.48;
    const shape=new T.ConeGeometry(.13+rng()*.11,h,6,6);
    const p=shape.attributes.position;
    for(let j=0;j<p.count;j++){
      const t=p.getY(j)/h+.5;
      p.setX(j,p.getX(j)+t*(.2*Math.sin(8*t+a)+.13-x*.5));
      p.setZ(j,p.getZ(j)+t*(.14*Math.cos(6*t+a)-z*.4));
    }
    flame.add(shape,[0xff9b18,0xffd544,0xff8120,0xffef9d][i%4],x,1.41+h*.45,z);
  }
  for(let i=0;i<60;i++){
    const s=.004+rng()*.013;
    flame.block(i%3?0xff9b18:0xffe196,(rng()-.4)*1.74,1.58+rng()*2.1,rng()*1.4-.7,s,s*2,s,0,rng()-.5);
  }
  iron.finish();
  const tongue=flame.finish();
  tongue.geometry.translate(0,-1.4,0);
  tongue.position.y=1.4;
  return tongue;
}

// Paint a single relief decal when the study mounts. World units keep the
// tread and groove widths consistent when the portrait viewport changes.
function spoor(g,group,rng){
  const canvas=document.createElement('canvas'),px=128;
  canvas.width=4*px;canvas.height=12*px;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(px,0,0,px,3.8*px,6*px);
  ctx.lineCap=ctx.lineJoin='round';
  const path=t=>-2.12+.37*Math.sin(t*.64)-.24*t+.044*Math.sin(2.1*t);

  // Both cuts wander together. Round continuous strokes give the snow a
  // raised outer lip, a shaded wall and a soft trough along its centre.
  function stroke(line,width,color,dx=0,dz=0){
    ctx.save();
    ctx.translate(dx,dz);
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.stroke(line);
    ctx.restore();
  }
  for(const side of [-1,1]){
    const line=new Path2D();
    for(let i=0;i<=220;i++){
      const t=-5.5+i*.05;
      const x=path(t)+side*(.185+.041*Math.sin(1.67*t+side))+.014*Math.sin(3.2*t+side);
      if(i===0)line.moveTo(x,-t);
      else line.lineTo(x,-t);
    }
    const w=side===1 ? .132 : .162;
    ctx.save();
    // Change the pressure of each drag independently along the run.
    const pressure=ctx.createLinearGradient(0,-5.5,0,5.5);
    for(let i=0;i<=18;i++){
      const a=.68+.17*Math.cos(i*1.58+side)+.11*Math.sin(i*3.3);
      pressure.addColorStop(i/18,'rgba(38,39,49,'+a+')');
    }
    stroke(line,w+.19,'rgba(43,47,55,.10)');
    stroke(line,w+.12,'rgba(161,177,191,.17)');
    stroke(line,w+.075,'rgba(216,223,226,.24)',-.024,-.006);
    stroke(line,w+.038,'rgba(226,234,239,.30)',-.021);
    stroke(line,w+.026,'rgba(53,53,61,.44)');
    stroke(line,w,pressure);
    stroke(line,w-.046,'rgba(60,63,73,.47)',-.016);
    stroke(line,w-.085,'rgba(131,139,147,.26)',-.032);
    ctx.restore();
  }

  // Heel, instep and toe form one impression. Mirror the cut of the arch
  // with each stride and rotate each sole onto the local trail tangent.
  const boot=new Path2D();
  boot.moveTo(-.084,.146);
  boot.bezierCurveTo(-.085,.091,-.061,.061,-.092,-.016);
  boot.bezierCurveTo(-.13,-.117,-.098,-.224,-.018,-.228);
  boot.bezierCurveTo(.078,-.235,.128,-.168,.102,-.062);
  boot.bezierCurveTo(.086,.001,.039,.026,.066,.094);
  boot.bezierCurveTo(.099,.173,.068,.212,-.009,.208);
  boot.bezierCurveTo(-.07,.206,-.084,.194,-.084,.146);
  boot.closePath();
  for(let i=0;i<16;i++){
    const t=-5.2+i*.67+.15*rng(),side=i%2?1:-1;
    const x=path(t)+.785+side*.118+.052*rng()-.127*Math.exp(-((t-1)**2)/1.5);
    const a=Math.atan2(path(t+.15)-path(t-.15),.3)+side*.13+.17*(rng()-.5);
    ctx.save();
    ctx.translate(x,-t);
    ctx.rotate(a);
    ctx.scale(-side,1);
    ctx.globalAlpha=.92+.075*Math.cos(i*2.5);
    stroke(boot,.099,'rgba(37,44,55,.13)');
    stroke(boot,.061,'rgba(191,204,213,.2)');
    stroke(boot,.036,'rgba(223,227,233,.42)',side*.016,-.012);
    stroke(boot,.018,'rgba(50,52,61,.56)');
    ctx.fillStyle='rgba(35,38,48,.90)';
    ctx.fill(boot);
    ctx.clip(boot);
    ctx.translate(side*.023,-.026);
    ctx.fillStyle='rgba(91,94,105,.68)';
    ctx.fill(boot);
    ctx.translate(-side*.023,.026);
    const tread=new Path2D();
    for(const v of [-.14,-.086,-.032,.126]){
      tread.moveTo(-.07,v);
      tread.quadraticCurveTo(0,v+.032,.066,v);
    }
    stroke(tread,.017,'rgba(27,31,42,.39)');
    ctx.restore();
  }

  // Fade both ends into undisturbed ground.
  const fade=ctx.createLinearGradient(0,-6,0,6);
  for(const [at,alpha] of [[0,0],[.04,0],[.14,1],[.86,1],[.96,0],[1,0]])
    fade.addColorStop(at,'rgba(0,0,0,'+alpha+')');
  ctx.globalCompositeOperation='destination-in';
  ctx.fillStyle=fade;
  ctx.fillRect(-3.8,-6,4,12);
  // Feather the snow at the contact edge by about a centimetre.
  const soft=document.createElement('canvas');
  soft.width=canvas.width;soft.height=canvas.height;
  const blend=soft.getContext('2d');
  blend.globalCompositeOperation='lighter';
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    blend.globalAlpha=(i===0?2:1)*(j===0?2:1)/16;
    blend.drawImage(canvas,1.35*i,1.35*j);
  }
  const map=new T.CanvasTexture(soft);
  map.colorSpace=T.SRGBColorSpace;
  const mat=g.bend(new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:1}),false);
  const mesh=new T.Mesh(new T.PlaneGeometry(4,12,4,24).rotateX(-Math.PI/2),mat);
  mesh.position.set(-1.8,-.018,0);
  group.add(mesh);
  return mesh;
}

export function mountColdHearth(g,room) {
  let seed=45;
  const rng=()=> (seed=seed*16807%2147483647)/2147483647;
  const root=new T.Group();
  root.name='Dunwold · Cold Hearth';
  const baskets=room.fires.map(f=>{
    const group=new T.Group(); root.add(group);
    group.position.copy(f.position);group.position.y=0;
    return firebasket(g,group,rng);
  });
  // Soft contact under the steel foot. A single shared texture for all three.
  const pixels=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=Math.hypot(x-31.5,y-31.5)/32;
    pixels.set([8,4,3,230*(1-T.MathUtils.smoothstep(r,.29,1))],(64*y+x)*4);
  }
  const shade=new T.DataTexture(pixels,64,64);
  shade.magFilter=T.LinearFilter;
  shade.needsUpdate=true;
  for(const b of baskets){
    const mat=g.bend(new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),false);
    const shadow=new T.Mesh(new T.PlaneGeometry(3.8,3.8).rotateX(-Math.PI/2),mat);
    shadow.position.y=-.019;b.parent.add(shadow);
  }
  const marks=spoor(g,baskets[2].parent,rng);
  // Reuse the existing room light and halo. Hide only the original cone meshes.
  const cones=room.fires.flatMap(f=>f.children.filter(c=>c.isMesh));
  const visibility=cones.map(c=>c.visible);
  room.root.add(root);
  cones.forEach(c=>c.visible=false);
  function sync(proofVisible){
    baskets.forEach((b,i)=>{b.visible=room.fires[i].visible;});
    marks.visible=proofVisible===true;
  }
  sync(false);
  function update(t){
    baskets.forEach((b,i)=>{
      if(!b.visible)return;
      b.scale.y=1+.08*Math.sin(t*9+i)+.043*Math.sin(t*15+2*i);
      b.rotation.z=.043*Math.sin(t*5+i);
    });
  }
  return {root,marks,baskets,sync,update,dispose(){
    marks.material.map.dispose();
    shade.dispose();
    cones.forEach((c,i)=>c.visible=visibility[i]);
    root.removeFromParent();
    root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});
  }};
}

// WesternReach keeps a hidden room on surface travel. Keep its art for
// re-entry and release it only when the room changes or the controller ends.
export function createDunwoldArt(gfx,west,controller){
  let room=null,art=null;
  function dispose(){
    art?.dispose();
    room=null;
    art=null;
  }
  function update(time){
    if(room && room!==west.room)dispose();
    if(west.active?.id!=='dunwold' || !west.room)return;
    if(!art){
      room=west.room;
      art=mountColdHearth(gfx,room);
    }
    // The game controls ignition. Lighting alone never supplies the clue.
    art.sync(controller.actors.dragMarks.getState().available);
    art.update(time);
  }
  return {update,dispose};
}
