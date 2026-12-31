// The Southern Road pursuit uses the existing pulled_hound rig. Form the irons
// in the same bind space, sampling the hide once, never in the animation loop.
import * as T from 'three';

function forge(hide) {
  const {position,skinIndex,skinWeight} = hide.attributes;
  const xyz=[], rgb=[], bones=[], weights=[], faces=[];
  const tint = new T.Color();
  // All points across a section share weights so the beveled edges stay together.
  function section(x,y,z) {
    let nearest=0, best=Infinity;
    for(let i=0;i<position.count;i++){
      const d=(position.getX(i)-x)**2+(position.getY(i)-y)**2+(position.getZ(i)-z)**2;
      if(d<best){best=d; nearest=i;}
    }
    return (dx,dy,dz,color,light=1)=>{
      xyz.push(x+dx,y+dy,z+dz);
      tint.setHex(color).multiplyScalar(light);
      rgb.push(tint.r,tint.g,tint.b);
      for(let k=0;k<4;k++){
        bones.push(skinIndex.getComponent(nearest,k));
        weights.push(skinWeight.getComponent(nearest,k));
      }
    };
  }
  function bridge(a,b,count){
    for(let i=0;i<count;i++){
      const j=(i+1)%count;
      faces.push(a+i,b+i,a+j,a+j,b+i,b+j);
    }
  }
  for(const side of [-1,1])for(let n=0;n<3;n++){
    const z=.020+.072*n, y=[.745,.758,.75][n], bulge=n*.009;
    // Bent ends bite under the hide. The forward irons rise over the shoulder.
    const rail=[
      [.036,.102,.023,.70],[.094,.092,.022,1],[.119,.073,.018,1.24],
      [.137,.030,.008,1],[.140,-.012,-.004,.91],
      [.126,-.066,-.018,1],[.100,-.094,-.022,1.18],[.048,-.097,-.022,.72]
    ];
    const bevel=[[1,-.66,1],[1,.66,.90],[.55,1,2.5],[-.65,1,.4],
      [-1,.64,.3],[-1,-.64,.25],[-.65,-1,.45],[.55,-1,1.65]];
    let prior;
    rail.forEach(([x,h,lean,width],i)=>{
      const v=section(side*(x+bulge),y+h,z+lean+[.004,-.003,0][n]*h/.1);
      const a=rail[Math.max(i-1,0)],b=rail[Math.min(i+1,rail.length-1)];
      const angle=Math.atan2(b[0]-a[0],a[1]-b[1]),start=xyz.length/3;
      for(const [depth,offset,shine] of bevel){
        const d=depth*.011;
        v(side*d*Math.cos(angle),d*Math.sin(angle),offset*width*.014,
          i===1||i===6?0x663c30:0x76808b,shine*(1-.09*n)*(.81+.19*Math.sin(i*17+n*3+offset)));
      }
      if(i)bridge(prior,start,8);
      prior=start;
    });
    // Dark punched collars, a flared oxidized lip and a cold peened stud.
    for(const end of [-1,1]){
      const h=end===1?.064:-.066;
      const v=section(side*((end===1?.122:.126)+bulge),y+h,z+end*(.017+[.003,-.002,0][n]));
      const settings=[[-.020,.024,0x271815],[.006,.023,0x4c2c25],[.012,.019,0x965533],
        [.015,.013,0x342421],[.019,.008,0xc3c8be]];
      for(const [d,r,c] of settings){
        const start=xyz.length/3;
        for(let i=0;i<8;i++){
          const t=i*Math.PI/4+.21+n*.3,up=Math.cos(t)*r;
          v(side*(d-end*.48*up),up+end*d*.48,r*Math.sin(t),c,1+Math.cos(t)*.42);
        }
        if(d>0)bridge(start-8,start,8);
      }
      const cap=xyz.length/3-8;
      for(let i=1;i<7;i++)faces.push(cap,cap+i,cap+i+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// Only the tagged pair receives irons. The encounter owns the returned cleanup.
// The host keeps exclusive ownership of its skeleton, hide and animation mixer.
export function fitRibIrons(skin,tag,gfx){
  if(tag!=='branded_tracehound'||!skin?.isSkinnedMesh||
     skin.children.some(m=>m.name==='Tracehound rib irons'))return null;
  const material=gfx.lambert(0xffffff,{vertexColors:true,side:T.DoubleSide,flatShading:true});
  const irons=new T.SkinnedMesh(forge(skin.geometry),material);
  irons.name='Tracehound rib irons';
  irons.frustumCulled=false;
  irons.bind(skin.skeleton,skin.bindMatrix);
  skin.add(irons);
  return ()=>{
    if(!irons.parent)return;
    irons.removeFromParent();
    irons.geometry.dispose();
    material.dispose();
  };
}
