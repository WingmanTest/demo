import * as T from 'three';
import {profile,shapeWeapon,grip,shaft as direction} from './weaponScale.js?v=22carry';
import {surface} from '../grain16.js?v=1';

// A shared local grain mask keeps the finish anchored to the moving skin.
export function weather(mat){
 const shader=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'-gear19';
 mat.onBeforeCompile=(sh,renderer)=>{
   shader.call(mat,sh,renderer);sh.uniforms.wear19={value:surface()};
   sh.vertexShader='varying vec3 rest19;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest19=position;');
   sh.fragmentShader='varying vec3 rest19;uniform sampler2D wear19;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 patina=texture2D(wear19,(rest19.xy+rest19.z*vec2(.62,-.38))*1.91).rgb;
     float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
     float shine=max(dot(normal,normalize(vec3(-.4,.64,.56))),0.);
     outgoingLight*=.84+.67*(patina.r-.5)+.35*(patina.g-.5)+.13*shine;
     outgoingLight+=vec3(.10,.084,.065)*pow(shine,18.)+rim*vec3(.04,.037,.034);
     #include <opaque_fragment>`);
 };
}
// Human 13 bind coordinates in mm. Each entry is built once and addressed by
// item ID. A single indexed skin handles the weapon, garments and fittings.
const coal=0x251f28,iron=0x4b515f,silver=0xabb2c3,edge=0xe2ded1,brass=0xc18a47,
  gilt=0xe8bc6e,ox=0x722e2a,hide=0x663922,umber=0x3f2723,ice=0x8bd1e7,
  amber=0xffa439,fen=0x52b0a1,bone=0xdacba4;
const {PI,sin,cos}=Math;
let library,femaleLibrary;
function build(skeleton,female=false){
 const pos=[],rgb=[],skin=[],weights=[],parts=new Map(),color=new T.Color();
 const joints=Object.fromEntries(skeleton.bones.map((b,i)=>[b.name,i]));
 let faces,joint,shape,piece;
 function begin(id,j){piece=id;parts.set(id,faces=[]);joint=j;shape=null}
 const shaft=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction);
 const v=new T.Vector3();
 function point(x,y,z,c,f=1){
   v.set(x,y,z);
   if(joint==='hammer'){
     shapeWeapon(shape,v);
     v.applyQuaternion(shaft).addScaledVector(grip,1000);
   }
   if(female&&joint!=='hammer'){
     const sign=Math.sign(x);
     if(piece==='corded_girdle'){v.x*=.90;v.z*=.90}
     if(piece==='jerkin'||piece==='sporehide_jerkin'){v.x*=.81;v.z*=.86}
     if(piece==='shoulders'||piece==='ashmane_mantle'){
       v.x=sign*232+(x-sign*249)*.68;v.z=z*.68;v.y=1534+(y-1534)*.76;
     }
     if(piece==='wrists'||piece==='twinbound_grips'||piece==='wayfarer_cinch'){
       v.x=sign*325+(x-sign*330)*.82;v.z=28+(z-28)*.86;
     }
     if(piece==='boots'||piece==='rimeglass_boots'){
       v.x=sign*133+(x-sign*133)*.90;v.y=y<550?y*.91:y;
       v.z=(z-25)*.86+25;
     }
   }
   const i=pos.length/3;
   pos.push(v.x*.001,v.y*.001,v.z*.001);
   color.setHex(c).multiplyScalar(f);
   rgb.push(color.r,color.g,color.b);
   skin.push(joints[joint],0,0,0);weights.push(255,0,0,0);
   return i;
 }
 // Sections [height, width radius, depth radius, finish, x, z, front drop].
 function form(rows,n=8,close=true,crossHeight=null){
   let prev;
   for(const [y,w,d,c,x=0,z=0,dip=0] of rows){
     const row=[];
     for(let i=0;i<n;i++){
       const a=2*PI*i/n;
       const px=x+w*sin(a),py=y-dip*Math.max(cos(a),0)**4,pz=z+d*cos(a),shade=.89+.18*cos(3*a);
       // Crosswise sections run along the native hammer's striking axis (Z).
       row.push(crossHeight===null?point(px,py,pz,c,shade):point(px,crossHeight-pz,py,c,shade));
     }
     if(prev)for(let i=0;i<n;i++){
       const k=(i+1)%n;
       faces.push(prev[i],prev[k],row[i],prev[k],row[k],row[i]);
     }
     else if(close)for(let i=2;i<n;i++)faces.push(row[0],row[i],row[i-1]);
     prev=row;
   }
   if(close)for(let i=2;i<n;i++)faces.push(prev[0],prev[i-1],prev[i]);
 }
 const band=(x,y,z,w,d,h,c,n=8)=>form([[y-h,w,d,c,x,z],[y+h,w,d,c,x,z]],n);
 function gem(x,y,z,w,h,c,d=w*.54){
   form([[y-h,.5,.5,c,x,z],[y,w,d,c,x,z],[y+h,.5,.5,c,x,z]],4);
 }
 function blade(path,c,z=0,depth=10){
   // Convex or star-shaped contours with the ridge at the mean.
   let cx=0,cy=0;
   const ring=path.map(([x,y])=>{cx+=x;cy+=y;return point(x,y,z,c)});
   for(const sign of [1,-1]){
     const p=point(cx/path.length,cy/path.length,z+sign*depth,c,1.33);
     for(let i=0;i<ring.length;i++){
       const a=ring[i],b=ring[(i+1)%ring.length];
       if(sign>0)faces.push(p,a,b);else faces.push(p,b,a);
     }
   }
 }
 function haft(id,start,end,w=20){
   begin(id,'hammer');
   band(0,(end+start)/2,0,w,w,(end-start)/2,umber);
   for(const y of [start+15,-120,116,end-18])band(0,y,0,w+8,w+8,12,brass);
   for(let i=-3;i<=3;i++)band(0,i*31,0,w+4,w+4,10,hide,6);
 }
 for(const knife of [true,false]){
   haft(knife?'grist_iron_knife':'otis_sword',-156,171);
   shape=profile(knife?'grist_iron_knife':'otis_sword');
   const h=knife?703:1110;
   form([[157,55,17,silver],[h*.64,knife?72:46,16,silver,knife?22:0],
     [h-130,knife?44:37,11,edge,knife?39:0],[h,1,1,edge,knife?78:0]],4);
   blade([[-19,178],[16,178],[knife?42:0,h-117]],iron,16,4);
   shape=null;
   for(const s of [-1,1])blade([[0,111],[s*134,135],[s*173,knife?92:205],[s*92,175],[0,191]],brass,0,33);
   gem(0,155,23,44,62,coal);gem(0,155,44,23,37,knife?fen:ox);gem(0,-162,0,42,50,brass);
 }
 for(const knife of [true,false]){
   begin(knife?'knifeCover':'swordCover','hammer');
   shape=profile(knife?'knifeCover':'swordCover');
   const h=knife?703:1110;
   form([[176,77,39,brass],[214,77,39,umber],[h*.65,knife?92:62,34,hide,knife?25:0],
     [h-102,knife?60:57,25,umber,knife?48:0],[h-66,56,26,brass,knife?51:0],[h+24,6,16,brass,knife?78:0]],8);
   band(0,245,0,82,43,14,brass);
 }
 haft('peatcutter_axe',-155,786,24);
 shape=profile('peatcutter_axe');
 blade([[-66,566],[154,499],[276,393],[322,610],[286,806],[159,749],[-66,717]],iron,0,49);
 blade([[276,393],[333,609],[286,806],[264,653]],edge,0,18);
 band(0,656,0,71,56,77,coal);band(0,688,0,74,59,16,brass);
 // Match the original shoulder hammer's head envelope without moving the grip.
 haft('cairnbreaker_maul',-218,1090,29);
 shape=profile('cairnbreaker_maul');
 const center=940;
 const blocks=[[88,121,132,coal],[144,135,145,iron],[159,168,174,brass],
   [184,168,174,brass],[190,163,168,coal],[272,163,168,iron],
   [285,166,171,brass],[299,166,171,brass],[303,161,166,silver],[340,134,139,silver]];
 form(blocks,8,true,center);
 form(blocks.map(([z,w,d,c])=>[-z,w,d,c]).reverse(),8,true,center);
 form([[-136,176,185,brass],[-112,182,193,brass],[-106,164,178,iron],
    [106,164,178,iron],[112,182,193,brass],[136,176,185,brass]],8,true,center);
 for(const side of [-1,1]){
   gem(160*side,center,0,30,113,brass,97);
   gem(179*side,center,0,20,75,ox,63);
   gem(196*side,center,0,11,40,amber,33);
 }
 for(const [id,c] of [['houndbane_pike',gilt],['mirefang_spear',fen],['barrowhand_pike',0xb199dc]]){
   haft(id,-772,753);
   gem(0,-777,0,42,94,iron);
   for(const y of [509,541,573])band(0,y,0,32,32,10,brass);
   shape=profile(id);
   form([[668,34,34,iron],[723,55,49,brass],[802,31,32,iron]],6);
   gem(0,783,20,39,103,c);
   if(id==='houndbane_pike'){
     blade([[-34,887],[0,816],[34,887],[0,1165]],edge,0,33);
     for(const s of [-1,1]){
       blade([[s*24,702],[s*118,903],[s*79,1012],[s*66,890]],silver,0,23);
       gem(s*103,795,0,13,51,c);
     }
   }else if(id==='mirefang_spear'){
     blade([[-43,834],[8,766],[81,937],[45,1068],[-46,1178],[1,981]],bone,0,39);
     for(const s of [-1,1])blade([[s*49,893],[s*111,691],[s*89,853]],c,0,20);
   }else{
     for(const s of [-1,1])for(let k=0;k<3;k++){
       const a=726+k*86;
       blade([[s*39,a],[s*127,a-90],[s*72,a+83],[s*24,a+97]],iron,0,22);
     }
     gem(0,991,0,50,216,silver);gem(0,974,22,24,126,c);
   }
 }
 begin('helm','head');
 form([[1806,110,136,coal,0,49,5],[1827,117,141,brass,0,49,8],[1851,116,143,iron,0,49,10],
   [1920,94,110,iron,0,43],[1959,53,69,silver,0,41],[1974,2,4,iron,0,36]],12,false);
 for(const s of [-1,1]){
   form([[1667,9,14,iron,s*88,93],[1747,23,63,iron,s*96,51],[1847,22,82,brass,s*95,32]],6);
   gem(s*107,1796,91,14,32,gilt);
 }
 for(const sign of [-1,1]){
   blade([[sign*9,1830],[sign*92,1872],[sign*72,1842]],brass,151,12);
   gem(sign*85,1853,127,12,24,gilt);
 }
 gem(0,1844,188,26,56,brass);gem(0,1843,203,15,33,ox);
 for(const [id,c] of [['lantern_charm',amber],['giltback_lantern',gilt]]){
   begin(id,'pelvis');
   const large=id==='giltback_lantern',x=194,z=107,w=large?65:47;
   form([[934,21,21,coal,x,z],[955,w,w,brass,x,z],[969,w,w,coal,x,z],
     [973,w-7,w-7,c,x,z],[1066,w-7,w-7,c,x,z],[1070,w,w,iron,x,z],
     [1082,w+5,w+5,brass,x,z],[1123,17,17,coal,x,z],[1141,17,17,gilt,x,z]],6);
   for(let i=0;i<6;i++)band(x+w*sin(i*PI/3),1017,z+w*cos(i*PI/3),6,6,54,coal,4);
   if(large){band(x,1013,z,w+1,w+1,7,brass,6);gem(x,932,z,31,47,brass)}
 }
 begin('corded_girdle','pelvis');
 band(0,1147,0,206,169,65,hide,12);
 for(const y of [1093,1113,1180,1204])band(0,y,0,210,175,6,brass,12);
 gem(0,1147,178,73,73,iron);gem(0,1147,205,41,42,brass);
 begin('jerkin','spine_03');
 for(const s of [-1,1])for(let k=0;k<4;k++)gem(s*(56+k*16),1364+k*44,170-k*5,9,12,brass);
 begin('sporehide_jerkin','spine_03');
 for(const s of [-1,1])for(let k=0;k<3;k++){
   const x=s*(92+k*19),y=1358+k*69,z=146-k*13;
   form([[y-73,7,6,umber,x-22*s,z],[y,71,29,0x535136,x,z],[y+53,54,26,0x81754a,x,z]],6);
   for(let i=0;i<3;i++)gem(x+(i-1)*25,y+12-i%2*20,z+24,10,14,amber,11);
 }
 gem(0,1448,199,34,75,brass);gem(0,1448,216,18,49,amber);
 for(const ashen of [true,false]){
   begin(ashen?'ashmane_mantle':'shoulders','spine_03');
   for(const s of [-1,1]){
     joint=s>0?'upperarm_l':'upperarm_r';
     const x=s*249;
     form([[1462,145,145,ashen?umber:iron,x],[1564,139,150,ashen?0x944423:0x51434a,x],
       [1622,88,110,ashen?0xb25a2c:0x877463,x-20*s],[1633,15,25,umber,x-32*s]],8);
     if(ashen)for(let i=0;i<12;i++){
       const a=i*PI/6,dx=sin(a),dz=cos(a);
       form([[1350+i%4*26,2,2,umber,x+183*dx,170*dz],
         [1508,49,44,[0x7f3620,0x9d5333,0x673622][i%3],x+135*dx,135*dz],
         [1602,12,11,0x995b39,x+95*dx,89*dz]],5);
     }else{
       band(x,1480,0,151,151,14,bone);
       band(x,1501,0,152,152,7,brass);
     }
     gem(x,1520,163,39,62,brass);gem(x,1520,181,21,40,ashen?amber:ox);
   }
 }
 for(const [id,c] of [['wrists',hide],['wayfarer_cinch',brass],['twinbound_grips',silver]]){
   begin(id,'pelvis');
   for(const s of [-1,1]){
     const x=s*330;
     joint=s>0?'lowerarm_l':'lowerarm_r';
     for(let i=0;i<3;i++)band(x,1083+i*54,49-i*16,70,80,id==='wrists'?20:9,id==='twinbound_grips'?iron:c);
     if(id==='wayfarer_cinch')gem(x,1145,116,52,66,umber);
     if(id==='twinbound_grips'){
       gem(x,1160,101,51,124,iron);gem(x,1160,121,22,82,gilt);
       joint=s>0?'hand_l':'hand_r';
       gem(s*345,987,90,37,65,iron);gem(s*358,982,104,21,40,silver);
     }
   }
 }
 for(const frost of [false,true]){
   begin(frost?'rimeglass_boots':'boots','pelvis');
   for(const s of [-1,1]){
     const x=s*133;
     joint=s>0?'calf_l':'calf_r';
     for(const y of [233,485,523])band(x,y,26,82,100,13,frost?iron:hide);
     if(!frost)continue;
     gem(x,438,117,76,182,iron,53);gem(x,455,149,37,131,ice,27);
     for(const sign of [-1,1])gem(x+sign*28,495,138,13,58,silver,26);
     joint=s>0?'thigh_l':'thigh_r';
     form([[652,52,36,iron,x,95],[741,80,42,0x485768,x,89],[820,63,32,silver,x,85]],6);
     gem(x,721,123,26,54,ice);
     joint=s>0?'foot_l':'foot_r';
     gem(s*159,104,208,41,35,ice,53);
   }
 }
 const attributes={
   position:new T.Float32BufferAttribute(pos,3),color:new T.Float32BufferAttribute(rgb,3),
   skinIndex:new T.Uint16BufferAttribute(skin,4),skinWeight:new T.Uint8BufferAttribute(weights,4,true)
 };
 const all=new T.BufferGeometry();all.attributes=attributes;
 all.setIndex([...parts.values()].flat());all.computeVertexNormals();
 return {parts,attributes:all.attributes,capacity:all.index.count};
}

export function fittings(hammer,material){
 const {parts,attributes,capacity}=library??=build(hammer.skeleton);
 const geo=new T.BufferGeometry();
 geo.userData.fitted19=true;geo.attributes={...attributes};
 geo.setIndex(new T.BufferAttribute(new Uint16Array(capacity),1).setUsage(T.DynamicDrawUsage));
 const mesh=new T.SkinnedMesh(geo,material);
 mesh.name='Fittings19';mesh.frustumCulled=false;
 mesh.position.copy(hammer.position);mesh.quaternion.copy(hammer.quaternion);mesh.scale.copy(hammer.scale);
 mesh.bind(hammer.skeleton,hammer.bindMatrix);hammer.parent.add(mesh);
 // Positions and normals are frame-specific. The active index range, ID
 // order, sheathing state, skinning and animation are unchanged.
 mesh.userData.fitFrame=frame=>{
   const source=frame?(femaleLibrary??=build(hammer.skeleton,true)).attributes:attributes;
   geo.setAttribute('position',source.position);
   geo.setAttribute('normal',source.normal);
   geo.boundingBox=geo.boundingSphere=null;
 };
 let open=0,closed=0;
 mesh.userData.sheath=state=>{const count=state?closed:open;if(geo.drawRange.count!==count)geo.setDrawRange(0,count)};
 return function apply(eq){
   let n=0;
   for(const id of [eq.weapon,eq.chest,eq.shoulders,eq.wrists,eq.feet,eq.trinket,eq.helm?'helm':'']){
     const chunk=parts.get(id);if(!chunk)continue;
     geo.index.array.set(chunk,n);n+=chunk.length;
   }
   open=n;
   const cover=eq.weapon==='otis_sword'?'swordCover':eq.weapon==='grist_iron_knife'?'knifeCover':null;
   if(cover){
     const chunk=parts.get(cover);geo.index.array.set(chunk,n);n+=chunk.length;
   }
   closed=n;mesh.visible=n>0;geo.setDrawRange(0,open);
   if(n){geo.index.clearUpdateRanges();geo.index.addUpdateRange(0,n);geo.index.needsUpdate=true}
 };
}
