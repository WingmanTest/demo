// A single die for the Whistler's brooch, rib irons and Bidding Iron.
// Local x/y are the face of the die, +z its normal. The upper rim is chipped.
import * as T from 'three';
import {carving} from './carving15.js?v=1';
import {fitRibIrons} from './tracehound43.js';
const bone=0xffe7af, brass=0xcf8e40, iron=0x211f23;

export function stampEye(b,x,y,z,r,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const at=(u,v,d)=>[x+r*(c*u+s*d),y+r*v,z+r*(c*d-s*u)];
  b.box(iron,...at(0,0,-.06),2*r,1.24*r,.22*r,0,yaw);
  const rim=[[-.92,0],[-.36,.42],[.03,.47],[.36,.42],[.92,0],[.36,-.42],[-.36,-.42],[-.92,0]];
  for(let i=1;i<rim.length;i++)if(i!==3){
    b.rod(bone,at(...rim[i-1],.07),at(...rim[i],.07),.074*r);
  }
  b.gem(brass,...at(0,0,.09),.21*r,.37*r,.13*r,0,yaw);
  b.gem(iron,...at(0,0,.21),.069*r,.28*r,.047*r,0,yaw);
}
function detail(gfx,b,name){
  const m=new T.Mesh(b.finish(),gfx.lambert(0xffffff,{vertexColors:true}));
  m.name=name;return m;
}

// Fit to the rest pose before the animator takes ownership. No extra mixer.
export function fitWhistler(gfx,body){
  const chest=body.getObjectByName('spine_03'),head=body.getObjectByName('head');
  if(!chest||!head)return;
  body.updateMatrixWorld(true);
  const b=carving();
  body.traverse(n=>{
    if(!n.isMesh)return;
    if(/Cuirass|Pauldron|Gorget|Vambrace/.test(n.name))n.material.color.setRGB(.35,.43,.43);
    if(/Flap|Mantle|Tasset/.test(n.name))n.material.color.setRGB(.43,.47,.23);
  });
  for(let i=0;i<19;i++){
    const a=i*.27-2.43,h=.098+.026*Math.sin(i*9);
    b.stone(i%3===0?0x726350:0x453c34,.295*Math.sin(a),1.61-.034*Math.abs(a),
      -.016-.174*Math.cos(a),.105,h,.106,.25,a);
    b.gem(i%2?0x53493b:0x867862,.344*Math.sin(a),1.54,
      -.204*Math.cos(a),.063,h*1.58,.059,.38*Math.cos(a),0,.42*Math.sin(a));
  }
  for(const side of [-1,1]){
    b.rod(0x643c2a,[side*.216,1.605,.137],[side*.05,1.436,.278],.029);
    b.rod(brass,[side*.18,1.579,.184],[side*.052,1.455,.298],.008);
  }
  stampEye(b,0,1.449,.303,.099);
  chest.attach(detail(gfx,b,'Whistler mantle'));
  const w=carving();
  // Flattened brass signal whistle with a dark windway, fipple and side pins.
  w.box(brass,0,1.691,.25,.084,.041,.18,.17);
  w.box(0xb87732,0,1.678,.321,.117,.062,.088,.17);
  w.box(iron,0,1.673,.366,.081,.024,.006,.17);
  w.box(iron,0,1.707,.263,.049,.016,.036,.17);
  for(const side of [-1,1])w.gem(bone,.06*side,1.679,.324,.009,.018,.017);
  const whistle=detail(gfx,w,'Brass whistle');
  head.attach(whistle);whistle.visible=false;
  return whistle;
}

export function fitWhistlerHound(gfx,body){
  const skin=body.getObjectByProperty('isSkinnedMesh',true);
  if(!skin||!fitRibIrons(skin,'branded_tracehound',gfx))return;
  // Bind the die to the same influences as the centre of each rib plate.
  const b=carving();
  for(const side of [-1,1])stampEye(b,side*.178,.758,.092,.093,side*Math.PI/2);
  const g=b.finish(),a=skin.geometry.attributes;
  const ids=new Uint16Array(g.attributes.position.count*4);
  const weights=new Float32Array(ids.length);
  for(const side of [-1,1]){
    let nearest=0,d=Infinity;
    const p=a.position;
    for(let j=0;j<p.count;j++){
      const q=(p.getX(j)-side*.15)**2+(p.getY(j)-.758)**2+(p.getZ(j)-.092)**2;
      if(q<d){d=q;nearest=j;}
    }
    for(let i=0;i<g.attributes.position.count;i++)if(g.attributes.position.getX(i)*side>0){
      for(let k=0;k<4;k++){
        ids[4*i+k]=a.skinIndex.getComponent(nearest,k);
        weights[4*i+k]=a.skinWeight.getComponent(nearest,k);
      }
    }
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  const plate=new T.SkinnedMesh(g,gfx.lambert(0xffffff,{vertexColors:true}));
  plate.name='Dominion rib stamp';plate.frustumCulled=false;
  plate.bind(skin.skeleton,skin.bindMatrix);skin.add(plate);
}
