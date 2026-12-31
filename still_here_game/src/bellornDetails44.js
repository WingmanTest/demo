import * as T from 'three';
import {batches,release} from './bellornBatch44.js';

const soot=0x2e2630, iron=0x474149, gilt=0xb58b51, pewter=0xa8aaac, claret=0x832938, oak=0x674535;
const mounts=new WeakMap();
const hoop=(r,t,n=18)=>new T.TorusGeometry(r,t,5,n);
const pi=Math.PI;
function barber(batch){
  batch('Brass cradle and folded linen',(box,band,add)=>{
    for(const s of [-1,1]){
      box(oak,.46+s*.218,.193,-.07,.034,.365,.047);
      box(gilt,.46+s*.218,.368,-.07,.048,.063,.053);
      band(gilt,.46+s*.218,.032,-.07,.048,.068,.05);
    }
    box(oak,.46,.021,-.07,.52,.042,.12);
    box(0xc5b392,-.49,.023,0,.46,.046,.34,-.12);
    for(const x of [-.66,-.63,-.346])box(0x514752,x,.047,.017,.012,.006,.33,-.12);
    band(soot,-.1,.026,-.098,.074,.055,.05);
    band(0xab874f,-.1,.059,-.098,.077,.077,.017);
    band(0xd2bca0,-.1,.114,-.098,.048,.055,.092);
    band(soot,-.1,.17,-.098,.005,.006,.029);
  });
  const mirror=batch('Vigil glass',(box,band,add)=>{
    for(const [r,t,z,c] of [[.196,.022,0,oak],[.188,.013,.019,gilt],[.174,.007,.024,soot],[.207,.006,.012,gilt]]){
      add(hoop(r,t,32).scale(1,1.32,1),c,0,0,z);
    }
    const oval=new T.CylinderGeometry(.18,.18,.019,32).rotateX(pi/2).scale(1,1.32,1);
    add(oval,0x6f868b,0,0,.011);
    for(const s of [-1,1]){
      box(gilt,0,s*.273,.02,.056,.056,.031,0,pi/4);
      box(0x4a5858,0,s*.273,.039,.032,.032,.01,0,pi/4);
      for(let j=0;j<4;j++){
        const a=.28+j*.2;
        box(gilt,s*.201*Math.sin(a),.264*Math.cos(a),.03,.014,.016,.012,0,pi/4);
      }
    }
    for(const [x,y,l,w] of [[-.04,.014,.356,.012],[-.063,.047,.264,.004],[.068,.001,.246,.004]]){
      box(0x9eb3b5,x,y,.022,w,l,.002,0,-.52);
    }
  });
  mirror.position.set(.46,.364,-.07);
  const comb=batch('Fine silver comb',(box)=>{
    box(pewter,-.49,.062,0,.29,.03,.036,-.14);
    for(let i=0;i<14;i++){
      box(pewter,-.633+i*.02,.056,.064+(i-6)*.0028,.009,.012,.115,-.14);
    }
  });
  return (f,{turnGlass=0})=>{
    comb.visible=!!f.flag_z1_vigil_glass_done;
    mirror.rotation.y=-.28-.94*T.MathUtils.clamp(turnGlass,0,1);
  };
}
function chapel(batch){
  // Size this insert to the existing window. The chapel stays at its world coordinates.
  batch('Chapel ironwork',(box,band,add)=>{
    for(const s of [-1,1]){
      box(0x452e2a,s*.397,.39,0,.086,.79,.12);
      box(gilt,s*.397,.79,0,.099,.04,.136);
      box(iron,s*.223,.992,0,.106,.563,.096,0,s*.76);
    }
    box(oak,0,.014,0,.994,.079,.25);
    for(let i=-2;i<=2;i++)box(soot,i*.143,.43,-.042,.026,.93-Math.abs(i)*.14,.027);
    add(hoop(.115,.021,12),gilt,0,.864,0);
    box(gilt,0,.867,0,.088,.088,.022,0,pi/4);
    for(const s of [-1,1]){
      for(const y of [.079,.702])box(iron,s*.396,y,.069,.095,.046,.021);
      for(const y of [.079,.702])box(gilt,s*.396,y,.085,.018,.018,.015,0,pi/4);
    }
  });
  const shutter=batch('Shutter',(box)=>{
    for(let i=0;i<5;i++)box(i%2?oak:0x52352c,.066+.139*i,.42,.048,.137,.72,.058);
    for(const y of [.165,.671])box(iron,.335,y,.086,.66,.049,.029);
    box(iron,.341,.423,.083,.047,.741,.026,0,.838);
  });
  shutter.position.set(-.346,0,.027);
  const notice=batch('Posted roster',(box,band)=>{
    box(0xd1b486,.023,.435,.138,.383,.465,.014);
    for(let i=0;i<11;i++) box(0x574338,-.006,.59-i*.029,.147,.204+.069*Math.sin(i*4),.005,.002);
    box(claret,.131,.267,.153,.049,.049,.012,0,.785);
    for(const s of [-1,1])box(iron,.023+s*.159,.639,.15,.018,.018,.018);
  });
  return f=>{
    notice.visible=!!f.flag_z1_sexton_exposed;
    shutter.rotation.y=f.flag_z1_sexton_lookout&&!notice.visible?-.85:0;
  };
}
function dryShed(batch){
  batch('Flood line and barred sill',(box,band,add)=>{
    for(let x=-4;x<=4;x++){
      const h=.93+.085*Math.sin(x*2.38);
      box(x%2?oak:0x50372f,x*.154,h/2,-.328,.15,h,.081);
      box(0x423e33,x*.154,.124,-.285,.149,.249+.028*Math.cos(x),.009);
    }
    for(const y of [.18,.681]){
      box(iron,0,y,-.25,1.426,.073,.047);
      for(const s of [-1,1])for(const x of [.124,.5,.632])
        box(0x895239,s*x,y,-.216,.033,.035,.026,0,.78);
    }
    box(0x554c49,0,-.051,0,1.48,.102,.776);
    box(0x393332,0,-.15,-.006,1.408,.115,.696);
    for(let i=0;i<26;i++){
      const x=Math.sin(i*2.5)*.61;
      box(i%3===0?0x796538:0x40412c,x,.007,.16+.17*Math.cos(i*4.65),.024,.014,.118,2.17*i);
    }
    add(hoop(.132,.026),iron,.32,.434,-.162);
    for(let i=0;i<4;i++)box(iron,.32,.434,-.162,.023,.249,.019,0,i*pi/4);
    box(0x925038,.32,.434,-.117,.078,.078,.078,0,.785);
    for(let i=0;i<7;i++)add(hoop(.03,.008,9).scale(1,1.43,1),i%3?iron:0x85553a,-.491,.654-.061*i,-.157,i%2?.93:0);
  });
  const letters=batch('Three unopened letters',(box,band)=>{
    for(let k=0;k<3;k++){
      const x=(k-1)*.08-.056,y=k*.023+.015,z=.062-k*.037;
      const yaw=(1-k)*.23;
      box(0x957759,x,y-.007,z,.36,.014,.217,yaw);
      box(k===2?0xe2c69b:0xbba07c,x,y+.001,z,.362,.008,.216,yaw);
      box(0x72302b,x,y+.006,z,.026,.004,.22,yaw);
      band(claret,x,y+.015,z,.035,.036,.012);
      band(0xb66842,x,y+.024,z,.018,.019,.005);
    }
  });
  return f=>{letters.visible=!(f.flag_z1_edda_letters_found||f.flag_z1_edda_letter_read||
    f.flag_z1_edda_letters_kept||f.flag_z1_edda_letters_burned);};
}
function brazier(batch){
  batch('Slag and iron basket',(box,band,add)=>{
    band(iron,0,.132,0,.096,.246,.264);
    band(0x774331,0,.286,0,.143,.145,.051);
    band(soot,0,.412,0,.315,.108,.209);
    band(iron,0,.537,0,.324,.33,.065);
    for(let i=0;i<12;i++){
      const a=i*pi/6;
      box(0x935436,.313*Math.sin(a),.537,.313*Math.cos(a),.035,.028,.035,a,.785);
    }
    for(let i=0;i<18;i++){
      const a=i*2.4,r=.05*Math.sqrt(i);
      add(new T.BoxGeometry(.095,.052,.093),soot,r*Math.sin(a),.582,r*Math.cos(a),a,.24*Math.sin(a));
    }
  });
  batch('Banked coals',(box,band)=>{
    band(0xf57530,0,.578,0,.267,.261,.023);
    for(let i=0;i<21;i++){
      const a=i*2.4,r=.047*Math.sqrt(i);
      box(i%2?0xd34615:0xff9f33,r*Math.sin(a),.61,r*Math.cos(a),.051,.008,.009,a,.29*Math.sin(i));
    }
  },true);
  const ash=batch('Charred folds',(box)=>{
    for(let j=0;j<6;j++)box(j%2?0x827263:0x978977,-.087+j*.029,.632,.012,.042,.01,.126-.02*Math.sin(j),-.23,Math.sin(j)*.39);
  });
  return f=>{ash.visible=!!f.flag_z1_edda_letters_burned;};
}
function wire(batch){
  batch('Broken wire spool',(box,band,add)=>{
    band(oak,0,.092,0,.128,.128,.184);
    for(const y of [.023,.174])band(0x885d41,0,y,0,.181,.181,.038);
    for(let i=0;i<7;i++)band(i%2?pewter:iron,0,.049+i*.016,0,.133,.133,.014);
    band(soot,0,.196,0,.041,.041,.01);
  });
  const strand=batch('Taut wire',box=>box(pewter,.51,.066,0,.784,.011,.011,0,-.091));
  return f=>{strand.visible=!!f.flag_z1_wire_track_found};
}
const stations={barber,chapel,dryShed,brazier,wire};
// Only attach to supplied visual anchors. No world lookups, save writes or event listeners.
export function mountDetail44(kind,anchor,gfx) {
  if(!anchor?.isObject3D||!Object.hasOwn(stations,kind))return null;
  const old=mounts.get(anchor);
  if(old)return old.kind===kind?old:null;
  const root=new T.Group();
  root.name='Bellorn · '+kind;
  const set=stations[kind](batches(root,gfx));
  function apply(flags={},pose={}){set(flags,pose)}
  const view={kind,root,apply,dispose(){
    if(mounts.get(anchor)!==view)return;
    mounts.delete(anchor);release(root);
  }};
  apply();anchor.add(root);mounts.set(anchor,view);
  return view;
}
