import * as T from 'three';
import {readShadow} from './hearthShade.js?v=1';
import {rng} from 'sh/util';

// X records the height of the eaves or a trade-building code. Y marks the
// recessed glass, independently of the lanterns and the smith's fire.
export function markPiece(geometry, name, {panes,cladding,shingles}) {
  const tag=new Float32Array(geometry.attributes.position.count*4);
  const eave=name.startsWith('inn') ? 5.37 : name.startsWith('house') ? 3.35 :
    name==='mill' ? -1 : name==='forge' ? -2 : name.startsWith('stall') ? -3 : 0;
  for(let i=0;i<tag.length;i+=4) tag[i]=eave;
  for(const [start,end] of panes) for(let i=start;i<end;i++) tag[i*4+1]=1;
  for(const [start,end] of cladding) for(let i=start;i<end;i++) tag[i*4+1]=2;
  // The slates already overlap in 3D. Map the individual faces so wear
  // and a narrow bevel follow each cut edge, including the short end pieces.
  const pos=geometry.attributes.position;
  for(const [start,end,side] of shingles) {
    let lo=Infinity,hi=-Infinity,foot=Infinity,head=-Infinity;
    for(let i=start;i<end;i++) {
      const z=pos.getZ(i), run=pos.getY(i)-side*pos.getX(i);
      lo=Math.min(lo,z); hi=Math.max(hi,z);
      foot=Math.min(foot,run); head=Math.max(head,run);
    }
    for(let i=start;i<end;i++) {
      tag[i*4+1]=3;
      tag[i*4+2]=(pos.getZ(i)-lo)/Math.max(.001,hi-lo);
      tag[i*4+3]=(pos.getY(i)-side*pos.getX(i)-foot)/Math.max(.001,head-foot);
    }
  }
  geometry.setAttribute('hearthTag',new T.BufferAttribute(tag,4));
}

const vary=`
  varying vec4 trim;
  varying vec3 priorPosition;
  varying vec3 facadeNormal;
  varying float buildingSeed;
`;

const stain=`
  if(moorWeight>.001){
    float eave=trim.x;
    float height=houseP.y;
    vec3 ap=abs(houseP);
    float slate=smoothstep(.28,.65,n.y)*smoothstep(2.38,3.45,height);
    vec2 weatherUV=st*vec2(.23,.17)+vec2(buildingSeed,.03*height);
    vec3 worn=textureGrad(oakSheet,vec2(.51,.012)+fract(weatherUV)*.474,
                    dFdx(weatherUV)*.474,dFdy(weatherUV)*.474).rgb;
    float soot=clamp((worn.r-.235)*3.6,0.,1.);
    vec3 stone=diffuseColor.rgb;
    float bright=smoothstep(.105,.34,max(stone.r,stone.g));
    float wash=dot(stone,vec3(.34,.50,.16));
    // Cool mineral whites, smoked timber and rain-dark slate. Preserve
    // enough warmth in the red dyes to distinguish adjoining roof lines.
    stone=mix(stone,vec3(wash),.21+.21*slate);
    stone*=mix(vec3(.86,.90,.98),vec3(.51,.60,.71),bright);
    stone*=mix(vec3(1.),vec3(.66,.76,.84),slate);
    stone*=.81+.27*soot;
    // Split oak laps. Bands terminate at the actual corner timbers. Keep
    // small seams from aliasing as the camera pulls away from the house.
    if(abs(trim.y-2.)<.1){
      float t=st.x;
      float row=(height-.78)*4.11+.039*(soot-.5);
      float course=floor(row);
      float cut=fract(row);
      float hash=fract(sin(course*7.531+buildingSeed*39.7)*345.1);
      float relief=1.-smoothstep(.04,.31,fwidth(row));
      vec2 uv=vec2(t*.27+hash,course*.174+cut*.139);
      vec3 fibre=textureGrad(oakSheet,vec2(.007,.507)+fract(uv)*.486,
                   dFdx(st)*vec2(.13,.28),dFdy(st)*vec2(.13,.28)).rgb;
      float ridge=.39*smoothstep(.78,.935,cut)*(1.-smoothstep(.95,1.,cut));
      float shade=.55*(1.-smoothstep(.012,.235,cut));
      float wood=clamp(.9+2.33*(fibre.r-.32),.56,1.34)*(.80+.36*hash);
      float stain=.78+.28*soot;
      vec3 timber=mix(vec3(.145,.111,.075),vec3(.156,.154,.138),buildingSeed);
      timber*=mix(.85,1.13,vColor.g*2.);
      stone=timber*wood*stain*(1.+relief*(ridge-shade));
    }
    if(trim.y>2.9){
      vec2 tile=trim.zw;
      float nearEdge=min(tile.x,1.-tile.x);
      float relief=1.-smoothstep(.085,.31,fwidth(tile.y));
      float seam=.55*(1.-smoothstep(.0,.056,nearEdge));
      float tip=.49*(1.-smoothstep(.024,.095,tile.y));
      float lap=.42*smoothstep(.54,.83,tile.y);
      float plum=smoothstep(.022,.15,vColor.r-vColor.b);
      float moss=smoothstep(.002,.026,vColor.g-vColor.r);
      vec3 slateTint=mix(vec3(.043,.048,.059),vec3(.082,.039,.042),plum);
      slateTint=mix(slateTint,vec3(.041,.056,.048),moss);
      float tint=clamp((vColor.r+vColor.g+vColor.b)*5.33,.57,1.38);
      stone=slateTint*(.62+.38*tint)*(.69+.41*soot+.18*pigment);
      stone*=1.+relief*(tip-seam-lap);
      // Minerals in the creases. Let a little green creep down from the lap.
      float lichen=smoothstep(.80,1.14,soot*.56+grain.g*.53+tile.y*.33);
      stone=mix(stone,vec3(.066,.074,.044),lichen*.68);
    }
    float cloud=shelter(priorPosition,normalize(facadeNormal));
    float occlusion=1.;
    float ember=0.;
    if(eave>1.){
      float tall=step(4.,eave);
      vec2 ext=mix(vec2(2.225,1.95),vec2(2.55,2.30),tall);
      float roofY=eave+mix(2.56,2.94,tall)-ap.x*1.055;
      float top=mix(eave-.16,roofY,step(n.x,n.z));
      float under=(1.-smoothstep(.045,.72,top-height))*step(height,top+.04);
      float along=mix(ap.z,ap.x,step(n.x,n.z));
      float beam=min(abs(height-.76),abs(height-eave));
      beam=min(beam,mix(99.,abs(height-2.96),tall));
      float upright=mix(ap.z,abs(ap.x-.74),step(n.x,n.z));
      float join=min(beam,min(upright,abs(along-mix(ext.y,ext.x,step(n.x,n.z)))));
      float boards=(1.-smoothstep(.035,.27,join))*(1.-smoothstep(eave,eave+.23,height));
      float porch=(1.-smoothstep(.76,1.33,ap.x))*smoothstep(1.48,2.53,height)*
        step(height,2.56)*smoothstep(ext.y-.15,ext.y+.05,houseP.z);
      float vertical=1.-smoothstep(.22,.64,n.y);
      occlusion*=1.-vertical*(.54*under+.25*boards+.39*porch);
      float damp=1.-smoothstep(.09,.82+.57*soot,height);
      stone=mix(stone,stone*vec3(.38,.57,.49),damp);
      // A small warm reflection beneath the real porch lamp.
      vec3 bulb=vec3(.84,2.06,ext.y+.72);
      vec3 toLamp=bulb-houseP;
      ember=exp(-2.35*dot(toLamp,toLamp))*(1.-slate);
    } else if(eave<-.5){
      float lintel=eave< -2.5 ? 2.17 : eave< -1.5 ? 3.17 : height<3.4 ? 3.32 : 6.47;
      occlusion*=1.-.46*smoothstep(lintel-1.14,lintel,height)*step(height,lintel);
    }
    occlusion*=mix(.64,1.,smoothstep(-.12,.48,height));
    stone*=clamp(occlusion,.24,1.)*mix(vec3(1.),vec3(.54,.62,.74),cloud*(.41+.50*daylight));
    stone+=vec3(.006,.006,.006)*(.23+.77*soot)*occlusion;
    if(trim.y<.5 && eave>=0.) stone=mix(diffuseColor.rgb,stone,eave==0. ? .21 : .60);
    if(trim.y>1.5) totalEmissiveRadiance+=moorWeight*stone*vec3(.087,.085,.079)*(.45+.55*daylight);
    diffuseColor.rgb=mix(diffuseColor.rgb,stone,moorWeight);
    totalEmissiveRadiance+=moorWeight*ember*vec3(.135,.044,.006)*(1.-.6*daylight);
  }
`;

const glass=`
    if(vColor.r>.99 && moorWeight>.001) {
      bool windowPane=abs(trim.y-1.)<.1 || (abs(trim.x+1.)<.1 && houseP.y>4.55);
      vec3 lit=totalEmissiveRadiance;
      if(windowPane){
        float row=step(2.96,houseP.y);
        float room=fract(buildingSeed*8.31+.34*row+.45*step(.05,st.x)+.17*step(.65,n.x));
        float wick=.36+.64*smoothstep(.18,.57,room);
        float pane=clamp(.84+1.23*(grain.r-.32),.52,1.12);
        vec3 hearth=vec3(1.,.385,.083)*wick*pane;
        lit=hearth*mix(.97,.58,daylight)+vec3(.014,.022,.028)*daylight;
      }else{
        lit*=mix(vec3(.81,.76,.79),vec3(.50,.45,.38),daylight);
      }
      totalEmissiveRadiance=mix(totalEmissiveRadiance,lit,moorWeight*(windowPane ? .27 : .08));
      diffuseColor.rgb*=1.-moorWeight*.18;
    }
`;

export function finishTown(shader, uniforms) {
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=vary+'attribute vec4 hearthTag;\n'+shader.vertexShader.replace(
    'vec2 towardEye=',`
      mat4 houseModel=modelMatrix;
      #ifdef USE_INSTANCING
        houseModel=modelMatrix*instanceMatrix;
      #endif
      priorPosition=(houseModel*vec4(position,1.)).xyz;
      facadeNormal=mat3(houseModel)*normal;
      buildingSeed=fract(dot(houseModel[3].xz,vec2(.3171,.1729)));
      trim=hearthTag;
      vec2 towardEye=`);
  const bounce=uniforms.moorPolish ? `
    // Stop at the sill and lintel. Leave the glass and the roof alone.
    if (moorWeight>.001 && trim.x>1. && vColor.r<.99){
      float inn=step(4.,trim.x);
      vec2 edge=mix(vec2(2.225,1.95),vec2(2.55,2.30),inn);
      vec2 corner=abs(houseP.xz);
      float side=step(corner.y-edge.y,corner.x-edge.x);
      float across=mix(corner.x-.62*edge.x,corner.y-.49*edge.y,side);
      float up=abs(houseP.y-1.75-.10*side);
      up=min(up,abs(houseP.y-4.07+.05*side)+10.*(1.-inn));
      vec2 q=max(vec2(abs(across)-.28,up-.43),vec2(0.));
      float wall=mix(smoothstep(edge.y-.12,edge.y,houseP.z),1.,side);
      float spill=wall*(1.-smoothstep(.26,.56,max(corner.x-edge.x,corner.y-edge.y)))*exp(-5.*dot(q,q))*(.26+.74*smoothstep(.0,.23,length(q)));
      float sill=smoothstep(.03,.24,houseP.y)*(1.-smoothstep(.24,.81,houseP.y));
      vec3 lichen=vec3(.39,.58,.25)*(.38+grain.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*lichen,
        moorWeight*sill*smoothstep(.19,.44,grain.g)*.79);
      totalEmissiveRadiance+=vec3(.105,.036,.004)*spill*moorWeight*(1.-.89*daylight)*pigment;
    }
  ` : '';
  shader.fragmentShader=vary+readShadow+'uniform float moorWeight,daylight;\n'+shader.fragmentShader
    .replace('// Only the glass',stain+bounce+'\n // Only the glass')
    .replace('float cover=smoothstep',glass+'\n float cover=smoothstep');
}

// Leave the door and shutter swings free. Ivy follows a corner upright,
// with separate folded blades on both faces instead of a flat wall decal.
export function houseTrim(k,name,w,d,h) {
  const {B,L,T:face}=k;
  const rnd=rng(6241+name.length*323);
  const dir=name.endsWith('blue') ? -1 : 1;
  const moss=name==='housemoss';
  const c=w*.5*dir,z=d*.5;
  const stem=(p,q,s)=>L(p,q,s,.72*s,0x443a25,4);
  if(name.startsWith('inn') || moss || name==='houseblue') {
    for(let j=0;j<2;j++){
      const a=j===0?[dir,0]:[0,1];
      function point(u,y,depth){
        return [c+dir*(.145+depth)-a[0]*u,y,z+.145+depth-a[1]*u];
      }
      const length=moss?28:19;
      let last=point(.08,.16,0);
      for(let i=1;i<=length;i++) {
        const y=.16+i*(h-.52)/length;
        const u=.10+.077*Math.sin(.83*i+j);
        const next=point(u,y,0);
        stem(last,next,.019);
        last=next;
        for(let f=0;f<3;f++) {
          const v=u+(rnd()-.32)*.43, y0=y-.13*rnd(), s=.077+.083*rnd();
          const A=point(v,y0,.01),tip=point(v+s*.52,y0-1.53*s,.076);
          const l=point(v-s*.93,y0-.23*s,.032),r=point(v+s*.99,y0-.14*s,.05);
          face(A,l,tip,rnd()<.22?0x77602b:0x34412a);
          face(A,r,tip,rnd()<.3?0x525830:0x465635);
        }
      }
    }
  }
  // Small bundles of seed heads hung to dry under the protected porch.
  if(name==='inn' || name==='house') {
    const x=.65, y=2.47, f=z+.49;
    for(let j=0;j<3;j++) {
      const u=x-j*.136;
      stem([u,y+.10,f],[u,y-.13,f],.012);
      for(let i=0;i<5;i++){
        const t=[u+(rnd()-.5)*.15,y-.19-rnd()*.18,f+.12*rnd()];
        L([u,y-.08,f],t,.008,.026,i%2?0xa0793b:0x846032,4);
      }
      B(u,y-.112,f+.007,.066,.037,.055,0x692835);
    }
  }
}
