// Still Here creator v2: our own hair, beard and ear presets, built from a few base shapes (cap shell, lock, braid, knot).
import {THREE} from './burden_common_v2.js?v=4b';
import {Groom} from './groom_core_v2.js?v=4b';
const V=THREE.Vector3, D2R=Math.PI/180;
const sst=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const lt=(tab,x)=>{ if(x<=tab[0][0]) return tab[0][1]; for(let i=1;i<tab.length;i++){ if(x<=tab[i][0]){ const [a,va]=tab[i-1],[b,vb]=tab[i]; return va+(vb-va)*(x-a)/(b-a);} } return tab[tab.length-1][1]; };

// strand texture shared by all hair (hand-painted streaks)
let strandTex=null;
function strands(){ if(strandTex) return strandTex; const c=document.createElement('canvas'); c.width=128; c.height=256; const g=c.getContext('2d');
  g.fillStyle='#bdbdbd'; g.fillRect(0,0,128,256); let s=7; const r=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
  for(let i=0;i<260;i++){ const x=r()*128,w=0.6+r()*2.2,l=r(); g.strokeStyle='rgba('+(l>0.5?'255,255,255,':'40,40,40,')+(0.10+r()*0.22)+')'; g.lineWidth=w; g.beginPath(); g.moveTo(x,-10); g.bezierCurveTo(x+r()*6-3,80,x+r()*6-3,170,x+r()*8-4,266); g.stroke(); }
  strandTex=new THREE.CanvasTexture(c); strandTex.wrapS=strandTex.wrapT=THREE.RepeatWrapping; strandTex.colorSpace=THREE.SRGBColorSpace; strandTex.anisotropy=4; return strandTex; }
export function hairMaterial(color,o={}){ return new THREE.MeshStandardMaterial({color,vertexColors:true,map:strands(),roughness:o.rough||0.72,metalness:0,transparent:!!o.opacity,opacity:o.opacity||1,depthWrite:!o.opacity,
  polygonOffset:!!o.opacity,polygonOffsetFactor:-2,polygonOffsetUnits:-2}); }

// ---------- caps ----------
// hairline tables: [abs yaw deg, elevation deg]; hair grows where elevation > hairline
const HL={
  std:   [[0,41],[30,37],[55,24],[75,15],[105,13],[125,-6],[150,-30],[180,-40]],
  low:   [[0,43],[30,38],[55,22],[70,8],[95,-18],[125,-30],[150,-42],[180,-48]],
  long:  [[0,44],[25,40],[50,24],[68,4],[95,-24],[130,-40],[180,-50]],
  crop:  [[0,44],[30,39],[55,27],[75,17],[105,15],[125,-2],[150,-22],[180,-32]],
  longE: [[0,44],[25,40],[50,24],[66,12],[78,16],[100,15],[110,-18],[130,-40],[180,-50]],
  strip: [[0,42],[20,40],[30,30],[38,60],[150,60],[160,10],[180,-20]],
  sides: [[0,60],[25,60],[40,30],[60,20],[75,14],[105,12],[125,-6],[150,-26],[180,-36]],
};
function cap(G,o){
  const rows=o.rows||58, cols=o.cols||112;
  const pole=o.pole||[180,72]; // yaw, el of the pole (the point strands radiate from)
  const pd=new V(Math.cos(pole[1]*D2R)*Math.sin(pole[0]*D2R),Math.sin(pole[1]*D2R),Math.cos(pole[1]*D2R)*Math.cos(pole[0]*D2R)).normalize();
  const ref=Math.abs(pd.y)>0.9?new V(0,0,1):new V(0,1,0); const F=ref.clone().addScaledVector(pd,-ref.dot(pd)).normalize(), R=new V().crossVectors(pd,F);
  const thMax=(o.thMax||165)*D2R;
  const dirAt=(i,j)=>{ const th=i/rows*thMax, al=j/cols*Math.PI*2; return pd.clone().multiplyScalar(Math.cos(th)).addScaledVector(F,Math.sin(th)*Math.cos(al)).addScaledVector(R,Math.sin(th)*Math.sin(al)).normalize(); };
  const N=o.clumps||24, dep=o.depth==null?0.45:o.depth, seed=o.seed||0;
  const prof=(d,i,j)=>{ const [y,e]=Groom.yawEl(d); const ay=Math.abs(y); let hl=lt(o.hl,ay)+(o.hlOff||0);
    if(o.part&&ay<8&&e>20){ hl=Math.max(hl,90); }
    if(o.jag) hl+=o.jag[1]*Math.pow(Math.abs(Math.sin((y+seed)*D2R*o.jag[0]*0.5)),0.7)*sst(o.jagFrom==null?-90:o.jagFrom,(o.jagFrom==null?-90:o.jagFrom)+20,-Math.abs(e-hl)+60)*1;
    const ins=e-hl; if(ins<=0) return {h:-1};
    const tap=Math.pow(sst(0,o.edge||7,ins),0.6);
    const al=j/cols*Math.PI*2, th=i/rows;
    const gr=0.5+0.5*Math.cos(N*al+1.7*Math.sin(th*7+seed)+0.6*Math.sin(al*3+seed));
    let h=(typeof o.th==='function'?o.th(y,e,ins):o.th)*tap*(1-dep*Math.pow(1-gr,1.6));
    const shade=(0.5+0.5*gr)*(0.72+0.28*tap)*(o.shade||1);
    return {h:Math.max(h,0.0004),shade}; };
  const g=G.shell(rows,cols,dirAt,prof,{envelope:o.envelope==null?6:o.envelope,uRep:6,vRep:1.5,weldSeam:true});
  g.userData.capFn=(d)=>{ const p=prof(d,0,0); return p.h>0?p.h:0; };
  return g;
}

// ---------- hair presets ----------
export const HAIR={
 human:[
  {id:'burden',name:'Burden',sub:'Original curls',orig:true},
  {id:'tied',name:'Tied Back',sub:'Pulled to a tail'},
  {id:'swept',name:'Swept Back',sub:'Combed, flicked ends'},
  {id:'mane',name:'Long Mane',sub:'Loose to the shoulders'},
  {id:'crop',name:'Cropped',sub:'Soldier short'},
  {id:'shaved',name:'Shaved',sub:'Shadow of stubble'},
 ],
 eryndor:[
  {id:'nightbraids',name:'Night Braids',sub:'Long, two braids'},
  {id:'loose',name:'Long Loose',sub:'Wild to the back'},
  {id:'hightail',name:'High Tail',sub:'Bound at the crown'},
  {id:'warrior',name:'Warrior Braid',sub:'Shorn sides, one braid'},
  {id:'knot',name:'Crown Knot',sub:'Knot and temple braids'},
  {id:'shorn',name:'Shorn',sub:'Short and ragged'},
 ]};

function locksRing(G,B,capFn,list,shade){ for(const L of list){ const s=G.scalp(L.yaw,L.el,L.lift==null?-0.006:L.lift,capFn);
    const t=new V(0,-1,0).addScaledVector(s.d,-(-s.d.y)).normalize(); if(L.back) t.addScaledVector(new V(0,0,-1),L.back).normalize(); if(L.fwd) t.addScaledVector(new V(0,0,1),L.fwd).normalize();
    const pts=G.drape(s.p,t,L.len,{thick:L.thick,grav:L.grav,capFn,stiff:L.stiff,out:L.out,outK:L.outK,slide:L.slide});
    G.tube(pts,{width:L.w,thick:L.thick,tip:L.tip||0.7,braid:L.braid,lobes:L.lobes||9,tie:L.tie||0.85,flare:L.flare,root:L.root==null?0.85:L.root,shade:shade||1,md:s.md,twist:L.twist||0,vRep:3,cup:L.cup||0.6},B); } }
function maneLocks(from,to,n,el,len,w,th,o={}){ const out=[]; for(let i=0;i<n;i++){ const t=n===1?0.5:i/(n-1); const yaw=from+(to-from)*t; const jit=Math.sin(i*12.9898+(o.seed||0))*0.5;
    out.push({slide:new V(Math.sin(yaw*D2R)*0.1,-0.2,-1).normalize(),yaw,el:el+(o.elJit||3)*jit,len:len*(1+(o.lenJit==null?0.12:o.lenJit)*Math.cos(i*7.3+(o.seed||0))),w:w*(1+0.15*jit),thick:th,flare:o.flare,tip:o.tip,back:o.back,grav:o.grav,twist:(o.twist||0)*jit}); } return out; }

export function buildHair(G,race,id,mat){
  const B=G.newBuf(); let capG=null, cap2=null;
  const both=(list)=>list.concat(list.map(l=>Object.assign({},l,{yaw:-l.yaw}))).filter((l,i,a)=>!(Math.abs(l.yaw)>179&&i>=list.length));
  switch(id){
   case 'tied': capG=cap(G,{hl:HL.std,pole:[180,-4],th:(y,e)=>0.0085+0.003*sst(0,60,e),clumps:30,depth:0.5,thMax:170,jag:[30,3],seed:1});
     { const s=G.scalp(180,-4,0.002,capG.userData.capFn); const ax=s.d.clone(); G.ring(s.p.clone().addScaledVector(ax,0.006),ax,0.012,0.0045,B);
       locksRing(G,B,capG.userData.capFn,[{yaw:180,el:-6,len:0.11,w:0.03,thick:0.016,grav:0.3,lift:0.004,back:0.6,flare:0.6},{yaw:168,el:-3,len:0.09,w:0.022,thick:0.012,lift:0.004,back:0.6},{yaw:-168,el:-3,len:0.095,w:0.022,thick:0.012,lift:0.004,back:0.6}]); }
     break;
   case 'swept': capG=cap(G,{hl:HL.low,pole:[180,-30],th:(y,e,ins)=>0.010+0.007*sst(-10,50,e),clumps:22,depth:0.55,thMax:172,jag:[16,7],seed:2,edge:9});
     locksRing(G,B,capG.userData.capFn,maneLocks(130,230,7,-26,0.05,0.026,0.012,{tip:0.9,back:0.9,grav:0.12}).map(l=>Object.assign(l,{yaw:l.yaw>180?l.yaw-360:l.yaw})));
     break;
   case 'mane': capG=cap(G,{hl:HL.long,pole:[180,74],th:(y,e)=>0.010+0.004*sst(0,60,e),clumps:26,depth:0.5,jag:[22,4],seed:3});
     locksRing(G,B,capG.userData.capFn,both(maneLocks(86,178,11,-12,0.14,0.05,0.009,{flare:0.25,tip:0.8,back:0.15,seed:1,grav:0.35})));
     break;
   case 'crop': capG=cap(G,{hl:HL.crop,pole:[170,70],th:(y,e)=>0.0045+0.0035*sst(10,60,e),clumps:38,depth:0.35,jag:[40,2.5],seed:4,envelope:3}); break;
   case 'shaved': capG=cap(G,{hl:HL.crop,pole:[170,70],th:0.0011,clumps:60,depth:0.2,envelope:0,edge:4}); break;
   case 'nightbraids': capG=cap(G,{hl:HL.longE,pole:[0,55],th:(y,e)=>0.009+0.004*sst(0,60,e),clumps:28,depth:0.5,part:true,jag:[26,3],seed:5});
     locksRing(G,B,capG.userData.capFn,both(maneLocks(100,180,11,-8,0.30,0.056,0.009,{flare:0.25,tip:0.75,back:0.6,seed:2,grav:0.45})));
     locksRing(G,B,capG.userData.capFn,[{yaw:72,el:-2,len:0.17,w:0.026,thick:0.012,braid:true,lobes:10,tie:0.86,lift:0.0,grav:0.55,stiff:2,slide:new V(0.3,-0.8,-0.3).normalize()},{yaw:-72,el:-2,len:0.17,w:0.026,thick:0.012,braid:true,lobes:10,tie:0.86,lift:0.0,grav:0.55,stiff:2,slide:new V(-0.3,-0.8,-0.3).normalize()}]);
     break;
   case 'loose': capG=cap(G,{hl:HL.longE,pole:[10,60],th:(y,e)=>0.011+0.005*sst(0,60,e),clumps:24,depth:0.55,jag:[20,5],seed:6});
     locksRing(G,B,capG.userData.capFn,both(maneLocks(98,180,13,-6,0.33,0.058,0.010,{flare:0.45,tip:0.7,back:0.6,seed:3,lenJit:0.22,twist:1.2,grav:0.45})));
     break;
   case 'hightail': capG=cap(G,{hl:HL.std,pole:[180,28],th:(y,e)=>0.0075+0.002*sst(0,60,e),clumps:34,depth:0.5,thMax:172,jag:[30,2],seed:7});
     { const s=G.scalp(180,28,0.003,capG.userData.capFn); G.ring(s.p.clone().addScaledVector(s.d,0.006),s.d,0.014,0.005,B);
       const tl=[]; for(let k=0;k<6;k++){ const a=k/6*Math.PI*2; tl.push({yaw:180+Math.cos(a)*9,el:28+Math.sin(a)*7,len:0.30+0.04*Math.cos(k*2.1),w:0.03,thick:0.015,lift:0.006,back:1.2,grav:0.16,stiff:7,flare:0.35,tip:0.7}); }
       locksRing(G,B,capG.userData.capFn,tl.map(l=>Object.assign(l,{yaw:l.yaw>180?l.yaw-360:l.yaw}))); }
     break;
   case 'warrior': capG=cap(G,{hl:HL.strip,pole:[180,10],th:(y,e)=>0.012+0.004*sst(20,60,e),clumps:16,depth:0.55,thMax:172,jag:[18,4],seed:8,envelope:2});
     cap2=cap(G,{hl:HL.sides,pole:[170,70],th:0.0011,clumps:60,depth:0.2,envelope:0,edge:4});
     locksRing(G,B,capG.userData.capFn,[{yaw:180,el:14,len:0.30,w:0.032,thick:0.022,braid:true,lobes:12,tie:0.85,lift:0.002,back:0.8,grav:0.2,stiff:6}]);
     break;
   case 'knot': capG=cap(G,{hl:HL.std,pole:[180,48],th:(y,e)=>0.0075+0.002*sst(0,60,e),clumps:32,depth:0.5,thMax:172,jag:[30,2],seed:9});
     { const s=G.scalp(180,48,0.012,capG.userData.capFn); G.blob(s.p.clone().addScaledVector(s.d,0.012),new V(0.026,0.022,0.024),5,B,1,1.3);
       G.ring(s.p.clone().addScaledVector(s.d,0.001),s.d,0.019,0.0045,B);
       locksRing(G,B,capG.userData.capFn,[{yaw:100,el:14,len:0.15,w:0.016,thick:0.012,braid:true,lobes:9,tie:0.84,lift:0.001,back:0.3},{yaw:-100,el:14,len:0.15,w:0.016,thick:0.012,braid:true,lobes:9,tie:0.84,lift:0.001,back:0.3}]); }
     break;
   case 'shorn': capG=cap(G,{hl:HL.crop,pole:[150,72],th:(y,e)=>0.007+0.004*sst(0,60,e),clumps:20,depth:0.6,jag:[26,7],seed:10,envelope:3}); break;
  }
  const grp={meshes:[],dispose(){ for(const m of this.meshes) m.parent&&m.parent.remove(m); }};
  const ow={value:0.0024};
  const thin=id==='shaved';
  if(capG){ const m=G.makeMesh(capG,thin?hairMaterial(mat.color,{opacity:0.62}):mat,thin?null:ow); grp.meshes.push(...m.meshes); }
  if(cap2){ const m=G.makeMesh(cap2,hairMaterial(mat.color,{opacity:0.6}),null); grp.meshes.push(...m.meshes); }
  if(B.pos.length){ const m=G.makeMesh(G.bufGeo(B),mat,ow); grp.meshes.push(...m.meshes); }
  grp.capFn=capG?capG.userData.capFn:null; return grp;
}

// ---------- beards (human) ----------
export const BEARD=[
  {id:'clean',name:'Clean',sub:'Shaved'},
  {id:'stubble',name:'Stubble',sub:'Days on the road'},
  {id:'burden',name:'Burden',sub:'Original full beard',orig:true},
  {id:'trim',name:'Short Trim',sub:'Close, squared'},
  {id:'goatee',name:'Goatee',sub:'Chin and lip'},
  {id:'braided',name:'Long Braid',sub:'Full, braided chin'},
];
function beardShell(G,o){
  const rows=42,cols=68; const dirAt=(i,j)=>{ const e=(8-i/rows*92)*D2R, y=(-112+j/cols*224)*D2R; return new V(Math.cos(e)*Math.sin(y),Math.sin(e),Math.cos(e)*Math.cos(y)); };
  const up=[[0,-23.5],[18,-23],[30,-19],[48,-14],[66,-6],[82,6],[86,10],[90,10]];
  const lo=[[0,-80],[40,-76],[70,-62],[90,-48]];
  const prof=(d,i,j)=>{ const [y,e]=Groom.yawEl(d); const ay=Math.abs(y); if(ay>86) return {h:-1};
    const u=lt(up,ay)+(o.upOff||0), l=lt(lo,ay); let ins=Math.min(u-e,e-l);
    const mouth=Math.pow(y/13,2)+Math.pow((e+33.5)/4.2,2); const mins=(Math.sqrt(mouth)-1)*6; ins=Math.min(ins,mins);
    if(o.cov){ const c=o.cov(y,e); ins=Math.min(ins,c); }
    if(ins<=0) return {h:-1}; const tap=Math.pow(sst(0,o.edge||4,ins),0.7);
    const gr=0.5+0.5*Math.cos(y*D2R*(o.clumps||46)+2*Math.sin(e*D2R*5));
    let h=o.th*tap*(1-(o.depth==null?0.4:o.depth)*Math.pow(1-gr,1.5));
    let disp=null; if(o.long&&e<-40){ const k=sst(-40,-66,e)*sst(70,20,ay); disp=new V(0,-o.long*k,o.long*0.35*k); }
    return {h:Math.max(h,0.0004),shade:(0.55+0.45*gr)*(0.75+0.25*tap),disp}; };
  return G.shell(rows,cols,dirAt,prof,{envelope:0});
}
export function buildBeard(G,id,mat){
  const grp={meshes:[],dispose(){ for(const m of this.meshes) m.parent&&m.parent.remove(m); }}; const ow={value:0.0021};
  let g=null; const B=G.newBuf();
  if(id==='trim') g=beardShell(G,{th:0.0062,clumps:52,depth:0.35});
  if(id==='goatee') g=beardShell(G,{th:0.0078,clumps:40,cov:(y,e)=>{ const ay=Math.abs(y); const w=e<-40?20:(e<-30?17:22); return (w-ay)*0.9; },long:0.010});
  if(id==='braided'){ g=beardShell(G,{th:0.0105,clumps:34,depth:0.5,long:0.022});
    const cl=[]; for(let k=0;k<5;k++){ const y=-32+k*16; cl.push({slide:new V(0,-0.3,1).normalize(),yaw:y,el:-60+Math.abs(y)*0.25,len:0.085+0.02*Math.cos(k*1.7),w:0.026,thick:0.013,tip:0.8,lift:0.002,fwd:0.5,grav:0.2,root:0.9}); }
    locksRing(G,B,null,cl,0.95);
    locksRing(G,B,null,[{slide:new V(0,-0.3,1).normalize(),yaw:0,el:-63,len:0.15,w:0.024,thick:0.018,braid:true,lobes:9,tie:0.82,lift:0.008,fwd:0.6,grav:0.22}],1); }
  if(g){ const m=G.makeMesh(g,mat,ow); grp.meshes.push(...m.meshes); }
  if(B.pos.length){ const m=G.makeMesh(G.bufGeo(B),mat,ow); grp.meshes.push(...m.meshes); }
  return grp;
}

// ---------- Eryndor ears (slightly pointed, swept back) ----------
export function buildEars(G,mat,len=1){
  const B=G.newBuf(); const S=18,M=12;
  for(const side of [1,-1]){
    const base=new V(0.082*side,1.757,0.047), tip=new V((0.082+0.042*len)*side,1.757+0.032*len,0.047-0.058*len), mid=new V((0.095+0.010*len)*side,1.772+0.006*len,0.032-0.012*len);
    const curve=new THREE.QuadraticBezierCurve3(base,mid,tip); const nrm=new V(side,-0.1,0.35).normalize(); const b0=B.pos.length/3;
    for(let s=0;s<=S;s++){ const t=s/S; const p=curve.getPoint(t), T=curve.getTangent(t); const W=new V().crossVectors(nrm,T).normalize(); const Nn=new V().crossVectors(T,W).normalize();
      const w=0.052*Math.pow(1-t,0.62)*(0.9+0.1*Math.sin(Math.PI*Math.min(1,t*2)))+0.0008, th=0.009*(1-t)+0.0018, cup=0.22*w;
      for(let m=0;m<M;m++){ const a=m/M*Math.PI*2; const q=p.clone().addScaledVector(W,Math.cos(a)*w*0.5).addScaledVector(Nn,(Math.sin(a)*th*0.5+cup*Math.cos(a)*Math.cos(a)-cup*0.6)*(side>0?1:1));
        B.pos.push(q.x,q.y,q.z); const sh=0.8+0.2*Math.sin(a); B.col.push(sh,sh,sh); B.uv.push(m/M,t); B.si.push(G.iHead,0,0,0); B.sw.push(1,0,0,0); if(B.md) B.md.forEach(x=>x.push(0,0,0)); } }
    for(let s=0;s<S;s++) for(let m=0;m<M;m++){ const a=b0+s*M+m,b=b0+s*M+(m+1)%M,c=a+M,d=b+M; if(side>0) B.idx.push(a,c,b,b,c,d); else B.idx.push(a,b,c,b,d,c); }
  }
  const g=G.bufGeo(B); const grp={meshes:[],dispose(){ for(const m of this.meshes) m.parent&&m.parent.remove(m); }};
  const m=G.makeMesh(g,mat,{value:0.0016}); grp.meshes.push(...m.meshes); return grp;
}
