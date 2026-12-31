import * as T from 'three';
import {surface} from './grain16.js?v=1';

// One additional skinned material for the character's identifying garments.
// Measurements are in the playable rig's bind space. No shared meshes are edited.
export function tailor(gfx,rig,wool,edge,id){
  const anchor=rig.getObjectByName('Ranger_Body'),skin=anchor.skeleton;
  const palette=new Map(skin.bones.map((b,i)=>[b.name,i]));
  const xyz=[],colors=[],bones=[],weights=[],faces=[];
  const col=new T.Color();
  function vertex(bone,x,y,z,dye,shade=1){
    const idx=palette.get(bone);
    if(idx===undefined)throw Error('Unsupported story skeleton '+bone);
    xyz.push(x,y,z);
    col.setHex(dye).multiplyScalar(shade);
    colors.push(col.r,col.g,col.b);bones.push(idx,0,0,0);weights.push(1,0,0,0);
    return xyz.length/3-1;
  }
  function fabric(bone,rows,n=24,start=-Math.PI,end=Math.PI){
    let prev;
    for(const [y,w,d,z,color,x=0,bias=0,fall=0] of rows){
      const row=[];
      for(let i=0;i<=n;i++){
        const a=start+(end-start)*i/n,c=Math.cos(a),s=Math.sin(a);
        const fold=Math.cos(a*11+.7*y),r=1+.025*fold;
        row.push(vertex(bone,x+w*s*r,y+bias*s-fall*Math.max(c,0)**3,z+d*c*r,color,.92+.16*fold));
        if(prev&&i)faces.push(prev[i-1],row[i-1],row[i],prev[i-1],row[i],prev[i]);
      }
      prev=row;
    }
  }
  function ribbon(bone,dye,points){
    let prev;
    for(const [x,y,z,w,h] of points){
      const i=vertex(bone,x-w,y-h,z,dye,.78);
      vertex(bone,x+w,y+h,z,dye,1.13);
      if(prev!=null)faces.push(prev,i,i+1,prev,i+1,prev+1);
      prev=i;
    }
  }
  const throat='spine_03', leather=0x4b332b;
  const scout=id==='kivo'||id==='hesterGallow'||id==='hessa'||id==='tovin', high=id==='maren'||id==='dessa';
  const hem=scout?.68:high?.295:.46;
  const apron=id==='maren'?0x8c7765:id==='brynna'?0x5d4131:leather;
  const fabricTone=id==='hessa'?0x453c38:wool;
  fabric('pelvis',[[1.18,.221,.17,0,fabricTone],[1.04,.263,.212,.004,fabricTone],[.78,.306,.25,0,fabricTone],
    [hem+.061,.328,.267,.014,fabricTone,0,.025],[hem+.043,.329,.268,.014,edge,0,.025],
    [hem,.33,.269,.014,leather,0,.025]],32);
  if(!scout){
    fabric('pelvis',[[1.11,.249,.21,.03,leather],[1.02,.276,.223,.031,apron],
      [hem+.21,.338,.274,.024,apron],[hem+.192,.339,.275,.024,edge],[hem+.152,.34,.276,.024,apron]],13,-.72,.61);
    for(let i=0;i<3;i++){
      const x=-.129+i*.038;
      ribbon('pelvis',edge,[[x,1.058,.236,.009,0],[x-.012,.98,.262,.009,0]]);
    }
  }
  // A high folded collar, with the neck opening tucked into the rig.
  const tail=id==='nelyra'?.11:id==='hessa'?.14:.065;
  const w=id==='tovin'?.387:id==='hessa'?.344:.324;
  const mantle=id==='maren'?0x917e62:id==='brynna'?0x473832:id==='hessa'?0x50302b:wool;
  fabric(throat,[[1.66,.09,.106,0,wool],[1.692,.133,.134,.009,edge],
    [1.678,.202,.173,.003,mantle,0,-.005,.014],[1.652,.251,.184,.001,mantle,0,-.009,.018],
    [1.58,w*.91,.2,0,mantle,0,-.016,.034],[1.501,w,.20,0,mantle,0,-.02,tail],
    [1.486,w+.002,.202,0,edge,0,-.02,tail],[1.463,w+.005,.208,0,mantle,0,-.02,tail]],32,id==="maren"?1.12:.7,5.74);
  fabric(throat,[[1.64,.078,.094,.002,wool],[1.698,.124,.121,.006,wool],
    [1.677,.156,.163,.014,wool,0,-.011,.048],[1.677,.171,.167,.014,edge,0,-.01,.064],
    [1.657,.199,.187,.017,wool,0,-.025,.094],[1.632,.211,.19,.019,wool,0,-.037,.117],
    [1.624,.221,.196,.019,edge,0,-.037,.118],[1.604,.227,.198,.019,wool,0,-.036,.118]],30);
  if(id==='maren'||id==='brynna'){
    fabric(throat,[[1.49,.21,.211,.001,apron],[1.422,.217,.216,0,apron],[1.298,.197,.202,0,apron],
      [1.235,.217,.21,0,apron],[1.213,.218,.21,0,edge]],10,-.61,.61);
    for(const sign of [-1,1])ribbon(throat,apron,[[.146*sign,1.584,.18,.018,0],[.11*sign,1.465,.198,.016,0]]);
  } else if(scout){
    ribbon(throat,leather,[[-.17,1.553,.172,.026,.021],[-.057,1.423,.228,.027,.021],[.075,1.301,.205,.027,.021],[.162,1.197,.157,.027,.021]]);
  } else for(let i=0;i<3;i++){
    const h=1.475-.049*i;
    ribbon(throat,edge,[[-.096,h,.184,.003,.006],[0,h-.035,.204,.002,.006],[.105,h+.021,.181,.004,.006]]);
  }
  ribbon(throat,edge,[[.099,1.579,.213,.002,0],[.099,1.529,.226,.031,0],[.099,1.488,.23,.002,0]]);
  ribbon(throat,leather,[[.099,1.553,.22,.002,0],[.099,1.529,.231,.014,0],[.099,1.508,.234,.002,0]]);
  if(id==='nelyra'){
    // Fit linen directly to the forearm's bind axis, away from articulated fingers.
    const bone='lowerarm_r';
    const bind=n=>new T.Vector3().setFromMatrixPosition(skin.boneInverses[palette.get(n)].clone().invert());
    const elbow=bind(bone),wrist=bind('hand_r');
    const axis=elbow.clone().sub(wrist).normalize(),right=axis.clone().cross(new T.Vector3(0,1,0)).normalize();
    const up=axis.clone().cross(right).normalize();
    const local=anchor.bindMatrix.clone().invert();
    for(let k=0;k<5;k++) {
      for(let j=0;j<=12;j++){
        const ang=j*Math.PI/6, d=.066+.002*k;
        const center=wrist.clone().lerp(elbow,.04+k*.079+.031*Math.sin(ang+k)).addScaledVector(right,d*Math.cos(ang)).addScaledVector(up,d*Math.sin(ang));
        const pt=center.clone().applyMatrix4(local),pt2=center.addScaledVector(axis,.035).applyMatrix4(local);
        const i=vertex(bone,pt.x,pt.y,pt.z,0x84705d);
        vertex(bone,pt2.x,pt2.y,pt2.z,0xe9d3ae);
        if(j)faces.push(i-2,i-1,i,i-1,i+1,i);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,arr,size] of [['position',xyz,3],['color',colors,3],['skinWeight',weights,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  g.setIndex(faces);g.computeVertexNormals();
  const mat=gfx.lambert(0xffffff,{side:T.DoubleSide,vertexColors:true,flatShading:false});
  const compile=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'bellorn44-twill';
  mat.onBeforeCompile=shader=>{
    compile(shader);
    shader.uniforms.weave43={value:surface()};
    shader.vertexShader='varying vec3 yarn43;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nyarn43=position;');
    shader.fragmentShader='uniform sampler2D weave43; varying vec3 yarn43;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st43=yarn43.xy+yarn43.z*vec2(.62,-.33);
      vec2 threads=texture2D(weave43,st43*2.75).rg;
      diffuseColor.rgb*=.52+threads.r*.75+threads.g*.44;
    `);
  };
  const mesh=new T.SkinnedMesh(g,mat);
  mesh.name=id+' · work clothes';
  mesh.bind(skin,anchor.bindMatrix);mesh.frustumCulled=false;
  anchor.parent.add(mesh);
  return ()=>{mesh.removeFromParent();g.dispose();mat.dispose();};
}
