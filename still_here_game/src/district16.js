import * as T from 'three';
import {paint} from './homestead.js?v=23';
import {showers} from './rain16.js?v=1';

// Kept on the existing barrel lids and counter. No additional occupied ground.
function post({box:B,oval:O,beam:L,tri:F}) {
  const wax=0x8d2630, flax=0xc7a878;
  function parcel(x,y,z,w,h,d,c) {
    B(x,y+h/2,z,w,h,d,c);
    B(x-.027,y+h/2,z,.016,h+.006,d+.008,flax);
    B(x,y+h/2,z+.03,w+.006,h+.009,.016,flax);
    O(x-.027,y+h+.01,z+.03,.036,.016,.038,wax,null,true);
    for(const s of [-1,1])L([x-.026,y+h+.008,z+.03],[x+.07*s,y+h+.008,z+.096],.006,.003,flax);
  }
  parcel(-.36,1.035,.01,.458,.21,.304,0x876041);
  parcel(-.34,1.245,0,.303,.09,.217,0xbaa27a);
  parcel(.368,.85,-.16,.325,.185,.262,0x81543b);
  for(const [x,y,z] of [[.12,.637,.48],[.39,1.04,-.135]]) {
    B(x,y,z,.193,.011,.133,0xd7c18d);
    F([x-.095,y+.007,z-.062],[x+.095,y+.007,z-.062],[x,y+.007,z+.016],0xb19666);
    O(x,y+.009,z+.013,.021,.007,.021,wax);
  }
  // A slate of pinned scraps alongside the inn's door.
  for(const x of [-.83,.12])B(x,1.04,-.467,.073,2.26,.095,0x423031);
  for(let i=0;i<5;i++) B(-.355,1.435+i*.144,-.415,1.19,.139,.052,i%2?0x593826:0x674836);
  B(-.355,2.12,-.39,1.272,.098,.211,0x38262a,[.21,0,0]);
  for(const [x,y,w,h,a] of [[-.716,1.788,.265,.387,.08],[-.374,1.826,.337,.29,-.12],[-.053,1.752,.219,.363,.059],[-.461,1.553,.204,.202,.09]]) {
    B(x,y,-.38,w,h,.011,0xb59a6b,[0,0,a]);
    O(x-a*h*.41,y+h*.41,-.37,.015,.013,.015,0x332920);
    for(let i=0;i<4;i++)B(x,y+h*(.23-i*.106),-.371,w*(i===3?.36:.68),i?.01:.021,.004,0x654438,[0,0,a]);
    O(x+w*.27,y-h*.291,-.364,.031,.036,.012,wax);
  }
}

function linens({tri:F,beam:L,box:B}) {
  // Indigo and madder swatches draped over the existing produce counter.
  for(const [x,w,drop,c,trim] of [[-.91,.58,.57,0x383a53,0x937656],[-.28,.57,.76,0x693240,0xc4a679],[.86,.65,.503,0x365052,0xa28560]]) {
    const v=(u,t)=>[x+w*(u-.5),1.015-t*drop+.017*Math.sin(17*u)*t,.874+.046*Math.sin(18*u)+.052*t];
    for(let j=0;j<16;j++){
      const u=j/16,q=(j+1)/16;
      for(const [a,b,col] of [[0,.78,c],[.78,.804,trim],[.804,.85,c],[.85,.921,trim],[.921,1,c]]){
        F(v(u,a),v(u,b),v(q,b),col);F(v(q,b),v(q,a),v(u,a),col);
      }
      const end=v(u,1);
      if(j%2)L(end,[end[0],end[1]-.064,end[2]],.009,.006,trim,4);
    }
    B(x,1.005,.816,w,.036,.216,c);
    L([x-w/2,1.058,.825],[x+w/2,1.058,.825],.066,.066,c,10);
  }
}

export function district(parish) {
  const {world}=parish, {gfx}=world, p=gfx.BU.uPlayer.value;
  const pieces=[];
  function place(x,z,yaw,build,mat) {
    const brush=paint(gfx);
    build(brush);
    const mesh=brush.mesh(mat);
    mesh.position.set(x,parish.ground(x,z),z);
    mesh.rotation.y=yaw;
    mesh.visible=false;
    world.root.add(mesh);
    const box=new T.Box3().setFromObject(mesh).expandByScalar(.1);
    pieces.push({mesh,box,x,z});
  }
  const cloth=gfx.lambertFade(0xffffff,{side:T.DoubleSide,vertexColors:true});
  const base=cloth.onBeforeCompile;
  cloth.customProgramCacheKey=()=> 'corrick-swatch';
  cloth.onBeforeCompile=sh=>{
    base(sh);sh.uniforms.tick16=parish.time;
    sh.vertexShader='uniform float tick16;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float tip=1.-smoothstep(.12,1.0,position.y);
      transformed.z+=tip*(.052+.042*sin(tick16*2.7+position.x*3.7+position.y*3.));
    `);
  };
  place(-650.18,1173.66,-.13,post,parish.town);
  place(-658.04,1154.8,1.2,linens,cloth);
  const rain=showers(parish);
  return (t,dt,active)=>{
    for(const {mesh,box,x,z} of pieces)
      mesh.visible=active && (p.x-x)**2+(p.y-z)**2<18**2 && (world.sight?.visible(box)??true);
    rain(t,active);
  };
}
