import * as T from 'three';
import {surface} from './grain16.js?v=1';

// One additional skinned material for the character's identifying garments.
// Measurements are in the playable rig's bind space. No shared meshes are edited.
export function wardrobe(gfx,rig,herbalist){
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
  const bronze=0xc79954,wool=herbalist?0x405347:0x293a45,edge=herbalist?0x99a07a:0x465461;
  const throat='spine_03',linen=0xcaba9e;
  if(herbalist){
    fabric('pelvis',[[1.18,.213,.158,0,wool],[1.05,.249,.195,0,0x474b39],[.75,.274,.204,.02,0x434536],[.24,.345,.264,0,0x333829],[.207,.35,.266,0,0x938467],[.18,.35,.266,0,0x292b24]],36);
    fabric('pelvis',[[1.14,.22,.176,.024,0x786553],[1,.255,.211,.023,0x94826b],[.56,.302,.263,.015,0x83745d],[.44,.326,.258,.016,0x93886b],[.411,.329,.259,.016,0x63523e]],14,-.63,.64);
    for(let i=0;i<4;i++){
      const x=-.124+i*.077,h=i%2?.94:.975;
      fabric('pelvis',[[h,.014,.014,.258,0xb78a56,x],[h-.024,.014,.014,.258,0x614427,x],
        [h-.038,.032,.027,.258,i%2?0x596445:0x8e4a27,x],[.85,.032,.027,.258,0x44352b,x],[.844,0,0,.258,0x37261a,x]],8);
    }
  }else{
    // Torn linen over a bitten left thigh, separate from the coat and belt.
    for(let i=0;i<4;i++){
      const y=.958-.056*i,x=.133+.004*i,bias=(i%2?1:-1)*.021;
      fabric('thigh_l',[[y,.111,.136,.029,0x786453,x,bias],[y-.008,.115,.141,.029,linen,x,bias],
        [y-.061,.114,.14,.029,i===1?0x9c6a55:0xc4ac8a,x,bias],[y-.069,.111,.136,.029,0x624638,x,bias]]);
    }
    ribbon('thigh_l',0x742722,[[.159,.928,.175,.011,0],[.164,.88,.174,.037,.003],[.154,.839,.176,.026,0],[.163,.8,.178,.006,.006]]);
    ribbon('thigh_l',0xb7a082,[[.214,.846,.142,.019,.01],[.229,.803,.159,.022,.016],[.248,.643,.147,.014,.007]]);
    fabric(throat,[[1.58,.213,.19,.018,0x682231],[1.4,.197,.193,.016,0x7e2939],[1.33,.171,.171,.015,0x501a21]],20,-.80,.8);
    for(const sign of [-1,1])for(const y of [1.474,1.425])
      ribbon(throat,bronze,[[sign*.115,y,.191,0,.009],[sign*.066,y-.028,.212,0,.009],[0,y-.055,.219,0,.009]]);
  }
  // Overlapping layers of a folded hood or a weathered runner's collar.
  const r=herbalist?1:.83;
  fabric(throat,[[1.638,.122,.115,.006,edge],[1.599,.241*r,.174,.006,wool,0,-.017,.029],
    [1.54,.34*r,.202,0,wool,0,-.035,.044],[1.48,.366*r,.211,0,wool,0,-.038,.082],
    [1.465,.368*r,.212,0,herbalist?edge:bronze,0,-.038,.082],
    [1.45,.367*r,.211,0,wool,0,-.038,.082]],30,.68,herbalist?5.94:5.78);
  fabric(throat,[[1.672,.104,.119,.004,wool],[1.66,.131,.152,0,edge,0,.012,.027],
    [1.635,.161,.165,0,wool,0,.026,.04],[1.606,.211,.18,0,wool,0,.021,.063],
    [1.586,.227,.191,.012,edge,0,.018,.076],[1.575,.232,.19,.014,wool,0,.017,.078]],32);
  // Small leaf-shaped pin at the folded corner.
  const x=herbalist?.083:-.105;
  ribbon(throat,bronze,[[x,1.562,.209,.003,0],[x,1.529,.217,.021,0],[x,1.493,.218,.002,0]]);
  ribbon(throat,wool,[[x,1.546,.219,.001,0],[x,1.529,.22,.01,0],[x,1.51,.221,.001,0]]);
  const g=new T.BufferGeometry();
  for(const [name,arr,size] of [['position',xyz,3],['color',colors,3],['skinWeight',weights,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  g.setIndex(faces);g.computeVertexNormals();
  const mat=gfx.lambert(0xffffff,{side:T.DoubleSide,vertexColors:true,flatShading:false});
  const compile=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'story43-twill';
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
  mesh.name=herbalist?'Merren · herb cutter':'Tareth · Orlain Ward';
  mesh.bind(skin,anchor.bindMatrix);mesh.frustumCulled=false;
  anchor.parent.add(mesh);
  return ()=>{mesh.removeFromParent();g.dispose();mat.dispose();};
}
