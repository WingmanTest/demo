// Hand-placed traces along the Vessmoor routes. Each site is one static mesh.
// No pickups, prompts, triggers, colliders or changes to the shared RNG.
import * as T from 'three';
import { loadWorldTextureUniform } from 'sh/world_tex';
import {paint} from './homestead.js?v=23';
import {rng} from 'sh/util';

const {sin,cos,PI}=Math, tau=PI*2;
const oak=0x533523, grain=0x89603e, pale=0xb58b5a, ink=0x251e1c, iron=0x373438,
      bronze=0xaa773d, red=0x842f36, flax=0xb89d74, cord=0x937452, fire=0xff8415;
const shale=[0x484446,0x58544e,0x726c62,0x474a41,0x595651];
const sites=[
  ['spill',-649.10,1574.65,cart],
  ['cutting',-647.6,1523.25,woodlot],
  ['wayside',-651.87,1383.3,wayside],
  ['repair',-658.4,1271.8,repair],
  ['wash',-642.08,1195.91,washing],
  ['harvest',-418.6,1289.35,harvest],
  ['watch',-882.54,1326.64,watch],
  ['vigil',-980,966.5,vigil],
  ['customs',-319.36,947.18,scale],
  ['peat',-579.48,786.80,peat],
  ['salvage',-860.06,830.6,manor],
  ['turnback',-460,686.02,turnback]
];

function tools(gfx,height,x0,z0,id) {
  const p=paint(gfx),{beam:L,box:B,oval:O,tri:T}=p;
  const y0=height(x0,z0), Y=(x,z)=>height(x+x0,z+z0)-y0;
  const R=rng(721+id*401), pick=a=>a[Math.floor(R()*a.length)];
  const shade=[],wind=[];
  const touch=(x,z,w,d,a=0,light=0,h)=>shade.push([x+x0,z+z0,w,d,a,light,h]);
  const pole=(a,b,r,c=oak,n=6)=>L(a,b,r,r,c,n);
  const stake=(x,z,h,w=.13,lean=.04)=>{
    const y=Y(x,z);
    B(x,y+h*.45,z,w,h*1.12,w,oak,[0,0,lean]);
    B(x-h*.5*lean,y+h,z,w*1.06,.032,w*1.06,grain,[0,0,lean]);
    for(let i=0;i<2;i++)B(x-h*.37*lean,y+h-.14-i*.047,z,w+.028,.035,w+.028,i?cord:ink);
    touch(x,z,w*2.4,w*2.4,0,0,h);
    return [x-h*.44*lean,y+h-.13,z];
  };
  function ribbon(at,w,h,col,tilt=0) {
    const first=p.count(),[x,y,z]=at;
    for(let j=0;j<3;j++){
      const a=u=>[x+(u-.5)*w,y,z+.015*sin(u*7)];
      const b=u=>[x+(u-.5)*w+tilt*.53,y-h*.48,z+.07+.045*cos(u*7)];
      const c=u=>[x+(u-.5)*w+tilt,y-h*(.88+.14*cos(u*11)),z+.072*sin(u*6+.6)];
      const u=j/3,v=u+1/3;
      T(a(u),b(u),a(v),col); T(a(v),b(u),b(v),col);
      T(b(u),c(u),b(v),col); T(b(v),c(u),c(v),col);
    }
    wind.push([first,p.count(),y]);
  }
  function rope(a,b,sag,num=0,colors=[red,0x654249,flax,0x436259]){
    const point=t=>a.map((q,i)=>q+(b[i]-q)*t-(i===1?sag*4*t*(1-t):0));
    for(let i=0;i<9;i++)pole(point(i/9),point((i+1)/9),.018,cord,4);
    for(let i=0;i<num;i++){
      const q=point((i+.55)/(num+.03));
      ribbon(q,.106+.103*R(),.23+.38*R(),pick(colors),.12);
      B(...q,.16,.036,.067,0x42291a);
    }
    return point;
  }
  function candle(x,z,h=.31,base=Y(x,z)){
    pole([x,base,z],[x,base+h,z],.062,0xd8b886,8);
    O(x,base+h+.073,z,.038,.086,.04,fire);
    touch(x,z,.72,.72,0,.60);
  }
  function lamp(x,y,z,s=1){
    B(x,y,z,.248*s,.365*s,.248*s,fire);
    for(const i of [-1,1]){
      B(x,y+i*.2*s,z,.356*s,.074*s,.356*s,iron);
      for(const j of [-1,1])B(x+i*.125*s,y,z+j*.125*s,.04*s,.412*s,.04*s,ink);
    }
    L([x,y+.226*s,z],[x,y+.354*s,z],.225*s,.064*s,bronze,4);
    touch(x,z,1.51*s,1.51*s,0,.91);
  }
  function cairn(x,z,s,n=5){
    let y=Y(x,z)-.04;
    for(let i=0;i<n;i++){
      const w=s*(1-i/(n+1));
      O(x+(R()-.5)*.14,y+w*.24,z,w*.73,w*.34,w*.61,pick(shale),[R()*.18,R()*3,R()*.23]);
      y+=.49*w;
    }
    touch(x,z,s,s*.83);
    return y;
  }
  function grass(x,z,s,c=0x788048) {
    const y=Y(x,z);
    for(let i=0;i<11;i++){
      const a=i*2.4,dx=cos(a),dz=sin(a),r=s*(.25+R()*.63);
      T([x+dx*.06,y-.04,z+dz*.06],[x+dx*.18-dz*.056,y+s*.47,z+dz*.18+dx*.056],
        [x+dx*r,y+s*(.6+R()*.62),z+dz*r],i%2?c:0x50532d);
    }
  }
  return {p,B,L,O,T,Y,R,pick,touch,pole,stake,ribbon,rope,candle,lamp,cairn,grass,shade,wind};
}

// The axle has split. One hoop still leans against the bed, the other
// lies on its side and the load has rolled toward the stones.
function cart(k) {
  const {B,L,O,Y,pole,R,pick,touch,ribbon,grass}=k;
  const tilt=-.24,s=sin(tilt),c=cos(tilt);
  const pt=(x,y,z)=>[x*c-y*s,.55+x*s+y*c,z];
  const plank=(x,y,z,w,h,d,col)=>B(...pt(x,y,z),w,h,d,col,[0,0,tilt]);
  for(let i=-3;i<=3;i++)plank(i*.22,0,0,.209,.12,2.11,i%2?grain:oak);
  for(const a of [-1,1]){
    plank(a*.51,-.10,-.91,.126,.13,3.61,oak);
    for(let j=0;j<3;j++){
      plank(a*.76,.16+j*.20,0,.084,.168,2.21,j===1?grain:oak);
      if(j<2)plank(0,.16+j*.20,-1.02,1.5,.176,.106,grain);
    }
    for(const z of [-1,.91]){
      plank(a*.817,.29,z,.091,.91,.11,ink);
      plank(a*.817,.64,z,.127,.072,.15,bronze);
    }
  }
  const wheel=(x,y,z,flat)=>{
    function end(a,r,depth=0){
      const u=r*cos(a),v=r*sin(a);
      return flat ? [x+u,y+depth,z+v] : [x+depth+u*.13,y+v,z+u];
    }
    for(let i=0;i<14;i++){
      const a=tau*i/14,b=tau*(i+1)/14;
      pole(end(a,.635),end(b,.635),.067,grain);
      pole(end(a,.696),end(b,.696),.027,iron);
      if(i%2===0)pole(end(a,0),end(a,.60),.037,oak,5);
    }
    pole(end(0,0,-.114),end(0,0,.155),.131,iron,10);
    O(...end(0,0,flat ? .163 : -.153),.08,.08,.08,bronze);
  };
  wheel(-.98,Y(-.98,.18)+.664,.18,false);
  wheel(-.49,Y(-.49,1.93)+.093,1.93,true);
  pole([-.91,.69,.2],[1.25,.172,.2],.097,ink);
  for(let j=0;j<3;j++){
    const x=(j-1)*.42;
    O(...pt(x,.27,-.44),.31,.32,.42,j===1?0x9a7855:0x796044,null,true);
    pole(pt(x,.49,-.44),pt(x+.04,.65,-.44),.072,cord);
  }
  ribbon(pt(.28,.32,1.04),.66,.62,red,.057);
  for(let j=0;j<29;j++){
    const x=R()*1.17-.69-(j>15 ? .74 : 0),z=1.04+R()*2.06;
    O(x,Y(x,z)+.075,z,.097,.089,.098,pick([0x923724,0xb15a27,0x973520,0xc28c32]));
  }
  for(let i=0;i<5;i++)grass(1.11+R()*.48,R()*2-1,.36+R()*.35);
  touch(0,0,1.72,1.82); touch(-.49,1.93,1,1); touch(-1,.18,.54,.97);
}

function woodlot(k){
  const {Y,L,pole,R,grass,touch,B,O}=k;
  for(let i=0;i<4;i++){
    const x=-1.18+i*.413,z=-.48+.33*R(),y=Y(x,z)+.162;
    const a=[x,y-.04,z-1.22], b=[x+.40,y,z+.91];
    L(a,b,.202,.19,0x433026,9);
    pole(b,[b[0]+.012,y,z+.956],.155,pale,9);
    pole(b,[b[0]+.021,y,z+.961],.093,grain,8);
  }
  const x=.99,z=.37,y=Y(x,z);
  L([x,y-.12,z],[x,y+.74,z],.49,.38,0x46332b,10);
  pole([x,y+.73,z],[x,y+.76,z],.35,pale,10);
  pole([x,y+.76,z],[x,y+.775,z],.23,grain,10);
  B(x-.09,y+.84,z,.39,.215,.113,iron,[0,.18,-.16]);
  pole([x-.15,y+.86,z],[x+.52,y+1.46,z+.13],.048,0x936239);
  for(let i=0;i<28;i++){
    const a=x+R()*2-1,b=z+R()*1.57;
    B(a,Y(a,b)+.026,b,.046,.04,.136,pale,[.09,R()*6,.11]);
  }
  grass(-1.24,.53,.75);grass(1.38,-.18,.57);
  touch(-.41,0,1.27,1.77);touch(x,z,.73,.68);
}

function repair(k){
  const {Y,stake,pole,B,touch,lamp,grass}=k;
  for(const x of [-1.83,0,1.73])stake(x,-.31,1.29,.16,x*.048);
  for(const y of [.45,.97]){
    pole([-1.9,Y(-1.9,-.31)+y,-.19],[.04,y,-.19],.076,oak,5);
    pole([-.08,y,-.19],[1.76,Y(1.76,-.31)+y,-.19],.079,grain,5);
  }
  pole([-.03,.36,-.079],[1.71,1.07,-.079],.085,pale,5);
  for(let i=0;i<3;i++){
    const z=.42+i*.203;
    B(.35,Y(.35,z)+.081,z,1.96,.135,.18,i===2?grain:pale,[0,-.134,.02]);
  }
  lamp(-1.08,Y(-1.08,.49)+.25,.49);
  touch(0,-.13,2.41,.67);touch(.35,.62,1.54,.5);
  grass(-1.72,.26,.61);grass(1.64,-.126,.65);
}

function vigil(k){
  const {R,Y,stake,rope,cairn,candle,grass,O,pick,pole,lamp}=k;
  for(const s of [-1,1]){
    const a=stake(1.35*s,-.32,s<0?2.46:2.13,.17,s*.07);
    const b=stake(3.44*s,.35,1.54,.13,-.17*s);
    rope(a,b,.32,7,[red,red,bronze,0x945044,flax]);
    pole(a,[a[0],a[1]-.24,a[2]+.22],.025,iron);
    lamp(a[0],a[1]-.53,a[2]+.22,.92);
    const top=cairn(1.74*s,.08,.70,6);
    candle(1.74*s,.08,.31,top);
    cairn(2.76*s,.74,.6,4);
    for(let i=0;i<10;i++){
      const x=s*(1.13+R()*1.48),z=.61+R()*.69;
      candle(x,z,.12+R()*.46);
    }
    for(let i=0;i<7;i++)grass((1.22+R()*2.45)*s,1.49+R()*.69,.16+R()*.21);
    for(let i=0;i<46;i++){
      const x=s*(.18+R()*2.42),z=1.14+R()*2.2;
      O(x,Y(x,z)+.038,z,.067,.029,.048,pick([red,red,0xa63c33,0xd1b779]),[0,R()*6,.2]);
    }
  }
}

function harvest(k){
  const {Y,R,stake,ribbon,pole,grass,O,touch,pick,L}=k;
  const honey=0xc09a54;
  for(const s of [-1,1]){
    const a=stake(1.28*s,.11,s===1?1.58:1.04,.16,s*.18);
    const b=stake(3.63*s,-.64,1.35,.17,-s*.1);
    for(let i=0;i<2;i++){
      const y=.42+i*.54;
      const start=[b[0],Y(3.63*s,-.64)+y,b[2]+.12];
      const end=[a[0],Y(1.28*s,.11)+(s===1?y:.12+i*.36),a[2]+.13];
      pole(start,end,.087,grain,5);
      if(i===1)pole(end,[.59*s,Y(.59,.55)+.043,.55],.064,oak,5);
    }
    if(s===1){ribbon(a,.42,.86,red,.14);ribbon([a[0]+.13,a[1],.18],.16,.69,0xa44738,.23)}
    for(let row=0;row<4;row++){
      for(let j=0;j<11;j++){
        const x=(1.02+row*.83+R()*.34)*s,z=-4.3+j*.57+R()*.2;
        if(z>0&&s===-1)continue;
        const y=Y(x,z),h=.59+R()*.44;
        grass(x,z,h*.68,0x918044);
        for(let n=0;n<5;n++){
          const dx=R()*.43-.2,dz=R()*.44-.22;
          const top=[x+dx*1.37+.14,y+h+.21*R(),z+dz];
          pole([x+dx*.84,y-.05,z+dz],top,.015,0x97804a,3);
          O(...top,.053,.19,.048,pick([honey,0xab843e,0xcaac6c]),[0,.1,-.18+dx]);
        }
      }
    }
    touch(s*2.45,-1.48,1.54,2.87);
  }
  for(let j=0;j<2;j++){
    const x=-1.42-j*.62,z=1.23-.4*j,y=Y(x,z);
    L([x,y,z],[x,y+.53,z],.41,.16,0x957042,10);
    L([x,y+.52,z],[x+.14,y+1.01,z],.16,.31,honey,10);
    for(let i=0;i<14;i++){
      const a=tau*i/14;
      pole([x+.15*cos(a),y+.48,z+.15*sin(a)],[x+.14+.32*cos(a),y+.95+R()*.38,z+.32*sin(a)],.043,i%2?honey:pale,4);
    }
    pole([x,y+.43,z],[x,y+.6,z],.208,oak,10);
    touch(x,z,.64,.57);
  }
  for(let i=0;i<36;i++){
    const x=R()*2-1,z=R()*2.87-.88;
    const u=x+R()*.8-.47,v=z+.17+R()*.53;
    pole([x,Y(x,z)+.024,z],[u,Y(u,v)+.021,v],.016,pick([grain,0x96743c,0x806036]),3);
  }
}

function manor(k){
  const {Y,B,pole,R,L,O,pick,touch,grass,ribbon}=k;
  for(const s of [-1,1]){
    const x=s*2.23, y=Y(x,0), h=s===1?2.93:1.9;
    B(x,y+.18,0,1.14,.46,1.14,shale[0]);
    for(let j=0;j<(s===1?7:4);j++){
      for(const t of [-1,1]){
        const o=j%2===0;
        B(x+(o?t*.219:0),y+.59+j*.347,o?0:t*.219,o?.429:.87,.333,o?.87:.429,pick(shale),[0,.038*R(),.026*R()]);
      }
      for(let n=0;n<4;n++)O(x+R()*.8-.4,y+.42+j*.347,.43,.17,.064,.061,pick([0x485435,0x354127,0x646138]));
    }
    B(x,y+h,0,1.08,.19,1.08,shale[1],[0,.07,s<0?-.08:0]);
    for(let i=0;i<15;i++){
      const u=x+R()*1.62-.81,v=R()*1.26+.35;
      O(u,Y(u,v)+.126,v,.19+R()*.21,.19,.32,pick(shale),[.2,R()*6,.24],true);
    }
    for(let i=0;i<6;i++)grass(x+R()*1.44-.72,1.36+R()*.42,.45,0x687140);
    touch(x,.33,1.31,1.69);
    if(s===1){
      const a=[x,y+h+.55,0];
      pole([x,y+h,0],a,.058,iron);
      pole([x-.89,a[1],.57],[x+.82,a[1],.57],.062,bronze);
      pole(a,[x,a[1],.57],.05,iron);
      ribbon([x,a[1],.57],1.12,1.98,0x79283a,.06);
      for(const q of [-1,1])for(const j of [-1,1])
        pole([x,y+h-.28+q*.45,.732],[x+j*.31,y+h-.28,.732],.028,bronze,5);
      for(let i=0;i<2;i++)B(x-.459,y+1.02+i*1.04,.05,.08,.14,.19,ink);
    }
  }
  // The left leaf hangs by a single hinge. Pig iron remains where the brass is missing.
  const edge=(u,h)=>[-1.78+.54*u,Y(-1.78,0)+.22+h-u*.093,.76*u];
  for(const h of [.22,1.5,1.74])pole(edge(0,h),edge(1.92,h),.063,iron,5);
  for(let i=0;i<7;i++){
    const u=i*.305, h=2.27-.56*sin(i*.49);
    pole(edge(u,0),edge(u,h),.042,ink);
    if(i!==3){
      L(edge(u,h),edge(u,h+.26),.118,.006,i%2?0x594031:bronze,4);
      O(...edge(u,1.51),.073,.08,.09,bronze);
    }
    if(i%2===1){
      for(const a of [-1,1])for(const b of [-1,1])
        pole(edge(u,.87+a*.51),edge(u+b*.30,.87),.025,0x603a29);
    }
  }
  touch(-1.33,.96,.53,1.48,-.57);
}

function wayside(k){
  const {stake,pole,B,ribbon,T,lamp,grass,cairn}=k;
  const [x,y,z]=stake(.12,0,2.78,.2,-.12);
  for(const s of [-1,1]){
    const h=y-.53+s*.256;
    B(x+.28*s,h,.15,1.66,.31,.13,s>0?grain:oak);
    T([x+s*1.1,h-.24,.21],[x+s*1.1,h+.23,.21],[x+s*1.53,h,.21],s>0?grain:oak);
    B(x,h,.23,.065,.067,.044,bronze);
  }
  pole([x-.81,y,0],[x+.33,y,0],.076);
  pole([x-.72,y,0],[x-.72,y-.88,0],.027,iron);
  lamp(x-.72,y-1.21,0,1.1);
  ribbon([x,y-.87,.18],.15,.81,red,.18);
  cairn(.38,.22,.51,4);grass(-.4,.17,.57);
}

function washing(k){
  const {stake,rope,ribbon,Y,B,pole,grass,touch}=k;
  const a=stake(-1.94,0,2.43,.14,-.04),b=stake(1.61,.63,2.25,.14,.09);
  const line=rope(a,b,.31);
  for(const [t,w,h,col] of [[.17,.67,1.1,0xab9474],[.44,.74,.72,0x53414d],[.69,.57,1.04,0x717869],[.89,.31,.69,red]]){
    ribbon(line(t),w,h,col,.07);
    for(const s of [-1,1])B(...line(t+s*w*.09),.057,.13,.067,grain);
  }
  const x=1.04,z=1.33,y=Y(x,z);
  for(let i=0;i<15;i++){
    const a=tau*i/15;
    B(x+.47*sin(a),y+.279,z+.47*cos(a),.191,.6,.06,i%2?grain:oak,[0,a,0]);
  }
  for(const h of [.1,.45])pole([x,y+h,z],[x,y+h+.063,z],.514,iron,15);
  pole([x,y+.49,z],[x,y+.51,z],.43,0x526368,15);
  ribbon([x,y+.568,z+.49],.37,.4,flax);touch(x,z,.81,.79);
  grass(1.68,.51,.51);grass(-1.94,.23,.44);
}

function watch(k){
  const {Y,L,B,pole,O,lamp,touch,grass}=k;
  for(let i=0;i<3;i++){
    const x=.73*cos(i*tau/3),z=.73*sin(i*tau/3);
    pole([x,Y(x,z)-.1,z],[0,1.57,0],.068,grain);
    touch(x,z,.24,.26);
  }
  pole([0,1.45,0],[0,1.74,0],.15,bronze,8);
  const end=t=>[.67*t,1.77+t*.22,-.73*t];
  L(end(-.82),end(1.29),.119,.263,0x403932,12);
  for(const [t,r] of [[-.87,.14],[-.48,.17],[.45,.228],[1.18,.28]])
    pole(end(t),end(t+.119),r,bronze,12);
  pole(end(-.88),end(-.87),.096,0x6e9093,10);
  const x=-.03,z=1.73,y=Y(x,z);
  B(x,y+.082,z,1.76,.176,.96,0x5a5847,[0,-.1,0]);
  B(x+.34,y+.188,z+.036,1.18,.04,1.01,0x6b3335,[0,-.1,0]);
  pole([-.74,y+.33,z-.59],[-.82,y+.33,z+.44],.23,0x8d7559,10);
  for(const s of [-1,1])pole([-.78,y+.33,z+s*.32],[-.78,y+.33,z+.074+s*.32],.25,oak,10);
  lamp(.38,Y(.38,1.01)+.21,1.01,.84);
  grass(-.76,.49,.37);touch(0,0,.9,.94);touch(x,z,1.42,.94);
}

function peat(k){
  const {Y,R,B,pole,grass,touch,O}=k;
  for(let i=0;i<7;i++){
    const z=-2.6+i*.72, x=-.26+sin(i*.78)*.19;
    B(x,Y(x,z)+.048,z,1.67,.146,.63,i%2?0x594335:0x694f37,[0,(R()-.5)*.18,.02]);
    touch(x,z,1.14,.67);
  }
  for(let i=0;i<4;i++)for(let j=0;j<4-i*.57;j++)for(let d=0;d<2;d++){
    const x=1.99+(j-1.63+i*.32)*.58, z=.51*d-.14;
    B(x,Y(2,0)+.1+.252*i,z,.559,.24,.48,i%2?0x48352b:0x372d28,[.03,.112*R(),.03]);
  }
  pole([1.08,.28,.74],[1.69,1.94,.52],.052,grain);
  B(1.04,.22,.77,.336,.53,.08,iron,[-.14,0,-.35]);
  pole([1.49,2.01,.52],[1.89,1.87,.52],.064,oak);
  touch(2,0,1.67,1.1);
  for(let j=0;j<19;j++){
    const x=-1.35-R()*2.27,z=-2+R()*3.88,y=Y(x,z);
    grass(x,z,.74+R()*.39);
    const q=[x+.21*R(),y+1+R()*.62,z+.06];
    pole([x,y,z],q,.019,0x81824b,4);O(...q,.067,.26,.073,0x914e2e);
  }
}

function scale(k){
  const {Y,B,pole,L,rope,stake,lamp,touch}=k;
  B(1,.78,0,2.31,.14,1.03,grain);
  for(const s of [-1,1])for(const n of [-1,1]){
    const x=1+s*.99,z=.39*n;
    pole([x,Y(x,z)-.08,z],[x,.73,z],.086,oak);
  }
  pole([1,.85,0],[1,2.36,0],.068,bronze);
  L([1,.85,0],[1,1.11,0],.24,.09,iron,8);
  pole([.07,2.42,0],[1.93,1.91,0],.043,bronze);
  for(const s of [-1,1]){
    const x=1+s*.814,y=1.42-.223*s;
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      pole([x,y+.74,0],[x+.32*cos(a),y,.32*sin(a)],.014,bronze,4);
    }
    L([x,y-.125,0],[x,y,0],.136,.35,bronze,10);
    pole([x,y,0],[x,y+.018,0],.31,0x714122,10);
    if(s>0)L([x,y+.017,0],[x,y+.23,0],.16,.106,iron,7);
  }
  const a=stake(2.52,0,1.88),b=stake(2.91,2.27,1.04);
  rope(a,b,.23,4);
  lamp(.35,1.015,.32,.67);
  touch(1,0,1.78,1.23);
}

function turnback(k){
  const {Y,R,cairn,pole,ribbon,grass,pick,O}=k;
  for(const s of [-1,1]){
    const x=s*2.16;
    cairn(x,0,.98,s===1?5:7);
    cairn(x+.57,.57,.54,4);
    for(let i=0;i<(s>0?2:4);i++){
      const u=x+(i-1.5)*.39,z=-.22+R()*.22,h=Y(u,z)+1.96+R()*1.42;
      const tip=[u+(i-1.53)*.21,h,z];
      pole([u,Y(u,z),z],tip,.059,i%2?grain:oak);
      O(...tip,.09,.16,.09,bronze);
      for(let j=0;j<3;j++){
        const at=[tip[0]-(i-1.53)*.018*j,h-.16-j*.19,z+.032];
        ribbon(at,.158,.37+R()*.51,pick([flax,red,0x69695e,0xa0553b]),.42+R()*.51);
      }
    }
    for(let j=0;j<6;j++)grass(x+R()*1.66-.83,1.17+R()*.43,.57);
  }
}

// Geometry is reused on a return trip. Meshes belong to a single streamed chunk.
export function traces(world,ground,size){
  const cache=new Map(), gfx=world.gfx;
  const mat=gfx.lambertFade(0xffffff,{vertexColors:true,side:T.DoubleSide});
  const base=mat.onBeforeCompile;
  const patina=loadWorldTextureUniform('./assets/grove08/wood.jpg',{flipY:false,anisotropy:2});
  mat.onBeforeCompile=function(sh,renderer){
    base.call(this,sh,renderer);
    sh.uniforms.storyTime=world.parish.time;
    if(gfx.hearth.moorPolish){
      Object.assign(sh.uniforms,gfx.hearth);
      const vary='varying vec3 traceLight;\n';
      sh.vertexShader=vary+'uniform float daylight;uniform sampler2D shadeMap;uniform vec2 shadeCentre;\n'+sh.vertexShader.replace(
        'bw=modelMatrix*bw;',`bw=modelMatrix*bw;
        vec3 local=texture2D(shadeMap,.5+(bw.xz-shadeCentre)/48.).rgb;
        float w=1.-smoothstep(13.,18.,length(bw.xz-uPlayer));
        traceLight=w*vec3(local.r,local.g*(1.-.65*daylight),local.b);
        `);
      sh.fragmentShader=vary+sh.fragmentShader.replace('#include <opaque_fragment>',`
        if(vColor.r<.99){
          float edge=1.-smoothstep(.03,.6,storyPos.y);
          outgoingLight*=1.-.28*traceLight.r-.42*edge*traceLight.b;
          outgoingLight+=vec3(.46,.15,.02)*traceLight.g*(.05+diffuseColor.rgb)*
                         (1.-smoothstep(.32,1.97,storyPos.y));
        }
        #include <opaque_fragment>`);
    }
    sh.uniforms.patina=patina;
    sh.vertexShader='uniform float storyTime;attribute float flutter;varying vec3 storyPos;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      storyPos=position;
      transformed.x+=flutter*.062*sin(storyTime*1.86+position.x*2.7+position.y);
      transformed.z+=flutter*.043*cos(storyTime*2.17+position.x*5.0);
    `);
    sh.fragmentShader='uniform sampler2D patina;uniform float storyTime;varying vec3 storyPos;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float wave=sin(dot(storyPos,vec3(27.,16.,36.)));
      vec2 st=vec2(storyPos.x+.53*storyPos.z,storyPos.y-.67*storyPos.z)*.52;
      float wear=textureGrad(patina,vec2(.51,.012)+fract(st)*.474,dFdx(st)*.474,dFdy(st)*.474).r;
      float grit=clamp(.91+(wear-.34)*3.1,.48,1.38);
      diffuseColor.rgb*=grit*(.95+.06*wave+.038*sin(storyPos.y*72.+wave));
      diffuseColor.rgb*=mix(.59,1.,smoothstep(-.04,.48,storyPos.y));
      if(vColor.r>.99) totalEmissiveRadiance+=vec3(3.35,1.09,.17)*(.88+.086*sin(storyTime*8.+storyPos.x*12.));
    `);
  };
  mat.customProgramCacheKey=()=>'vessmoor-traces-1';
  return (ch,zone)=>{
    if(zone.id!=='Z1')return;
    sites.forEach(([name,x,z,build],id)=>{
      if(Math.round(x/size)!==ch.cx || Math.round(z/size)!==ch.cz)return;
      if(!cache.has(id)){
        const k=tools(gfx,ground,x,z,id);
        build(k);
        const geo=k.p.mesh(mat).geometry,pos=geo.attributes.position;
        const f=new Float32Array(pos.count);
        for(const [a,b,y] of k.wind)for(let i=a;i<b;i++)f[i]=Math.max(0,y-pos.getY(i));
        geo.setAttribute('flutter',new T.BufferAttribute(f,1));
        cache.set(id,{geo,shade:k.shade});
      }
      const {geo,shade}=cache.get(id);
      const mesh=new T.Mesh(geo,mat);
      mesh.name='trace_'+name;
      mesh.frustumCulled=false;
      mesh.position.set(x,ground(x,z),z);
      ch.group.add(mesh);
      world.sight?.track(mesh,ch.key);
      (ch.traces??=[]).push(...shade);
    });
  };
}
