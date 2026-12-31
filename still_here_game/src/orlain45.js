// Surface art follows the western switchbacks. No additional quest state,
// collision volumes, point lights or interaction targets.
import * as T from 'three';
import {bus} from 'sh/events';
import {sites,tracks,mouth} from './westmarch.js?v=31';
import {carving} from './carving15.js?v=1';
import {createDunwoldArt} from './coldHearth45.js';
const {sin,cos,PI,hypot}=Math;
const brass=0xc7975a,oak=0x57402f,iron=0x28252a,linen=0xe5d8ab;
function batch(gfx,b,name,lit=false){
  const mat=lit?gfx.basic(0xffdf94):gfx.lambert(0xffffff,{vertexColors:true});
  const m=new T.Mesh(b.finish(),mat);m.name=name;return m;
}
function release(group){
  group.removeFromParent();
  group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
}

// The landmarks share a dye and timber palette. Stream each set of details
// with its nearest post and retain the existing stonework and lamps.
function landmark(b,kind,at){
  if(kind==='watch'){
    b.rod(oak,at(-2.6,1,-2.12),at(-2.6,8.96,-2.12),.092);
    b.rod(brass,at(-2.6,8.88,-2.12),at(-2.6,9.42,-2.12),.14,true);
    b.rod(oak,at(-3.56,8.54,-2.12),at(-1.64,8.54,-2.12),.065);
    for(let j=-3;j<=3;j++){
      const x=-2.6+j*.213,h=3.17-.62*cos(j*.96);
      b.box(j%2?0x667340:0x515e39,...at(x,8.54-h/2,-2+.06*sin(2*j)),.235,h,.092);
      b.box(linen,...at(x,7.68-.17*Math.abs(j),-2+.06*sin(2*j)),.245,.18,.125,0,0,-.65*Math.sign(j));
    }
  }else if(kind==='fold'){
    for(let i=0;i<17;i++){
      if(i===5||i===9)continue;
      const x=-4.14+i*.48,h=1.5+.26*sin(i*25);
      b.box(i%2?0x816642:0x675137,...at(x,2.43,-1.24),.5,.197,h*1.24,.51,.03*cos(i));
      b.rod(0x9e7b51,at(x,2.97,-2.02),at(x,1.99,-.45),.05);
    }
    for(let i=0;i<8;i++)b.rod(oak,at(-4.8+i*.54,-.58,2.54),at(-4.8+i*.54,1.05+.14*sin(i*7),2.54),.063);
    for(let i=0;i<6;i++)b.rod(i%2?0x896443:0x644931,at(-4.99,.15+i*.135,2.54+.076*cos(i*PI)),at(-.95,.24+i*.135,2.54+.076*cos(i*PI)),.057);
  }else if(kind==='kiln'){
    for(let i=0;i<14;i++){
      const a=2*PI*i/14;
      b.rod(iron,at(2.76*sin(a),1.06,2.76*cos(a)),at(2.76*sin(a+.45),1.06,2.76*cos(a+.45)),.106);
      b.stone(i%3?0x2c2724:0x594c3b,...at(-1.56+.68*sin(i*4),.29,2.62+.54*cos(i*3)),.46,.49,.42,.13,i);
    }
  }
}

function marker(gfx,kind){
  const b=carving(),tall=kind!=='blaze',lamp=kind==='mine'||kind==='fold',h=tall?2.85:1.23;
  b.box(oak,0,h/2-.14,0,.18,h+.28,.19);
  b.box(0x97704a,-.07,h*.5,.092,.036,h*.98,.019);
  b.box(iron,0,h-.08,0,.217,.137,.226);
  for(let i=0;i<5;i++)b.stone(i%2?0x514845:0x716659,.22*sin(i*4),.047,.23*cos(i*4),.20,.248,.21,.33,i);
  // The paired ivory cuts face both ways. The arm points down the spur.
  for(const y of [h-.37,h-.52])b.box(linen,0,y,0,.197,.075,.214,0,0,.19);
  if(tall){
    b.box(0x735237,.36,h-.18,0,1.66,.129,.154);
    b.rod(oak,[0,h-.87,0],[.71,h-.18,0],.048);
    b.box(brass,.94,h-.18,0,.082,.164,.173);
    for(const d of [-1,1]){
      b.box(linen,1.124,h-.18+d*.106,0,.375,.069,.18,0,0,-d*.65);
      b.box(0x74814c,-.29+d*.08,h-.74,.017,.17,1.012+d*.16,.054,0,d*.14);
      b.box(linen,-.29+d*.08,h-.828,0,.194,.067,.07,0,0,d*.5);
    }
  }
  if(lamp){
    b.rod(iron,[.82,h-.19,0],[.82,h-.58,0],.024);
    for(const y of [h-.56,h-1.01])b.box(iron,.82,y,0,.416,.086,.374);
    b.gem(brass,.82,h-.514,0,.279,.154,.259);
    for(const s of [-1,1])for(const d of [-1,1])
      b.box(iron,.82+s*.155,h-.78,d*.138,.034,.457,.037);
    for(let i=0;i<3;i++)b.box(brass,0,1.07+i*.104,0,.224,.055,.229,0,0,i*.076);
  }
  const m=batch(gfx,b,'Dunwold · '+kind);
  if(lamp){
    const wick=carving();wick.box(linen,.82,h-.784,0,.274,.407,.259);
    m.add(batch(gfx,wick,'Mended lantern',true));
  }
  return m;
}
function coldBasket(gfx){
  const b=carving();
  for(let j=0;j<10;j++){
    const a=j*PI/5,pt=(r,y)=>[r*sin(a),y,r*cos(a)];
    b.rod(iron,pt(.24,.43),pt(.55,1.26),.048);
    for(const [r,y] of [[.29,.54],[.512,1.11]])
      b.rod(0x735143,pt(r,y),[r*sin(a+PI/5),y,r*cos(a+PI/5)],.049);
    b.stone(j%3?0x231f20:0x4e4540,...pt(.253,.858+.08*sin(j*9)),.208,.181,.22,0,a);
    if(!(j%2))b.rod(iron,pt(.405,-.16),pt(.235,.76),.056);
  }
  return batch(gfx,b,'Unlit basket');
}

function rollOfStones(gfx,ground,p){
  const b=carving();
  const y=(x,z)=>ground(p.x+x,p.z+z)-p.y;
  // The 1.1× speaking-stones asset has a raised plinth. Seat the marker
  // on its front lip, inside inspect range, and start ruts beyond the apron.
  const base=1.19;
  for(let j=0;j<6;j++){
    const r=.826-.101*j;
    b.stone([0x655d54,0x8c8374,0x4d4e47][j%3],-1.62+.07*sin(4*j),base+.141+j*.228,
      3.54,r,.211-j*.011,r*.81,.08,j*.74,.044);
  }
  b.box(0x3c4141,-1.62,base+1.451,3.54,.447,.94,.272,0,0,-.105);
  for(let j=0;j<5;j++)b.box(linen,-1.62+.083*j-.122,base+1.5,3.683,.028,.237-.03*j,.02,0,0,-.105);
  b.box(linen,-1.59,base+1.498,3.702,.383,.027,.021,0,0,.55);
  // One sunken cart wheel. The empty quarter faces the fresh ruts.
  const cx=-1.52,cz=5.785,cy=y(cx,cz)+.325;
  const hub=[cx,cy,cz],rim=a=>[cx+.62*cos(a),cy+.575*sin(a),cz+.239*sin(a)];
  for(let j=2;j<20;j++){
    const a=j*PI/12;
    b.rod(j%3?oak:iron,rim(a),rim(a+PI/12),.065);
    if(j%3===0)b.rod(oak,hub,rim(a),.036);
  }
  b.stone(iron,...hub,.127,.127,.139);
  const rut=t=>[-.77+t*8.46,6.37+.43*sin(t*PI*1.6)-1.28*t*t];
  for(const d of [-1,1]){
    let last;
    for(let i=0;i<=42;i++){
      const [x,z]=rut(i/42),w=z+d*.723,here=[x,y(x,w)+.004,w];
      if(last)b.rod(0x372923,last,here,.055);
      last=here;
    }
  }
  for(let i=0;i<12;i++){
    const [x,z]=rut((i+.5)/12),w=z+.138*(i%2?1:-1);
    b.stone(0x2c2925,x,y(x,w)+.013,w,.189,.027,.082,0,-.24+i*.059);
  }
  return batch(gfx,b,'Ithval · Roll of Stones');
}

function trail(){
  const pts=tracks[0].pts,out=[];
  let gap=0;
  for(let i=0;i<pts.length;i++){
    const [x,z]=pts[i];
    if(x===mouth.x&&z===mouth.z+7)break;
    if(i)gap+=hypot(x-pts[i-1][0],z-pts[i-1][1]);
    const site=sites.find(s=>s.x===x&&s.z+7===z);
    if(i&&gap<52&&!site)continue;
    const [u,v]=pts[Math.min(i+2,pts.length-1)],a=Math.atan2(z-v,u-x);
    if(site&&gap<24)out.pop();
    out.push({x:x+2.54*sin(a),z:z+2.54*cos(a),a,site,kind:site?.form||(i?'blaze':'fork')});
    gap=0;
  }
  out.push({x:mouth.x-2.66,z:mouth.z+4.25,a:0,kind:'mine'},
    {x:mouth.x+2.58,z:mouth.z+3.24,a:0,kind:'basket'});
  const kiln=sites.find(s=>s.id==='kest');
  out.push({x:kiln.x+2.74,z:kiln.z+5,a:PI,site:kiln,kind:'kiln'});
  return out;
}

export function createOrlainArt(gfx,west,controller,player){
  const cave=createDunwoldArt(gfx,west,controller),posts=trail();
  const handle=controller.actors.ithvalCairn,ground=west.ground;
  let stones=null,burst=null,lastX=Infinity,lastZ=Infinity,age=0,clock=0,originY=0;
  function breakIron(e){
    if(!['cue_z1_voss_bidding_iron_stagger','cue_z1_voss_bidding_iron_shatter'].includes(e.cueId)
        ||![e.x,e.y,e.z].every(Number.isFinite)||west.active||hypot(e.x-player.x,e.z-player.z)>48)return;
    if(!burst){
      const b=carving();
      for(let i=0;i<19;i++)b.gem(i%3?0x453b31:brass,.54*sin(i*4),.15*cos(i*3),.54*cos(i*4),.054,.176,.082,i,i*7);
      burst=batch(gfx,b,'Broken staples');west.root.add(burst);
    }
    burst.position.set(e.x,e.y,e.z);burst.visible=true;originY=e.y;age=0;
  }
  bus.on('quest:cue',breakIron);
  function update(time){
    cave.update(time);
    if(burst?.visible){
      age+=Math.max(0,time-clock);
      burst.visible=age<.72&&!west.active;
      burst.rotation.y=age*2;
      burst.scale.set(1+age*2,Math.max(0,1-age/.72),1+age*2);
      burst.position.y=originY+Math.max(0,1.08+2*age-5*age*age);
    }
    clock=time;
    if(west.active||hypot(player.x-lastX,player.z-lastZ)<3)return;
    lastX=player.x;lastZ=player.z;
    for(const p of posts){
      const d=hypot(lastX-p.x,lastZ-p.z);
      if(!p.mesh&&d<76){
        p.mesh=p.kind==='basket'?coldBasket(gfx):marker(gfx,p.kind);
        p.mesh.position.set(p.x,ground(p.x,p.z),p.z);p.mesh.rotation.y=p.a;
        if(p.site){
          const b=carving(),{x,z}=p.site;
          landmark(b,p.kind,(u,v,w)=>[u,v,w]);
          const trim=batch(gfx,b,p.site.name+' · trim');
          trim.rotation.y=-p.a;
          trim.position.set(x,ground(x,z),z).sub(p.mesh.position).applyAxisAngle(new T.Vector3(0,1,0),-p.a);
          p.mesh.add(trim);
        }
        west.root.add(p.mesh);
      }else if(p.mesh&&d>94){release(p.mesh);p.mesh=null;}
    }
    const {x,z}=handle.group.position,d=hypot(lastX-x,lastZ-z);
    if(!stones&&d<65){
      stones=rollOfStones(gfx,ground,handle.group.position);handle.setVisual(stones);
    }else if(stones&&d>84){
      handle.setVisual(null);release(stones);stones=null;
    }
  }
  return {update,dispose(){
    bus.off('quest:cue',breakIron);
    cave.dispose();
    for(const p of posts)if(p.mesh)release(p.mesh);
    if(stones){handle.setVisual(null);release(stones);}
    if(burst)release(burst);
  }};
}
