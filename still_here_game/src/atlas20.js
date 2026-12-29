import { tracks } from './westmarch.js?v=31';
// Terrain is sampled once per cached map sheet at world coordinates.
// The same zone, trail and height functions drive the streamed world.
import {ZONES,zoneAt,insideWorld,WORLD_BOUNDS,EDGE_INSET,SEALED_PASSES} from 'sh/openworld_data';
import {baseTerrainY} from 'sh/openworld';
import {lanes} from './streets18.js?v=1';
import {street,verge,reserved} from './lanes11.js?v=1';
import {trail,halfWidth} from './land10.js?v=10grass';
import {layout} from './parish11.js?v=16';
import {BLOCKS} from 'sh/corrick_fill';
import {getZoneTemplate} from 'sh/zone_templates';

const pigments={
 Z1:[138,132,82], Z2:[76,122,103], Z3:[151,91,62], Z4:[129,122,104],
 Z5:[138,159,167], Z6:[142,163,172], Z7:[173,144,98], Z8:[84,133,127],
 Z9:[107,134,115], Z10:[143,104,75], Z11:[108,150,166], Z12:[93,126,150]
};
const buildings=layout.filter(([key])=>/^(mill|house|inn|stall|forge|shop|smith)/.test(key))
 .concat(BLOCKS.filter(b=>/house|barn|stall|tent|gate|post/.test(b.id)).map(b=>[b.id,b.x,b.z]))
 .sort((a,b)=>a[2]-b[2]);
const south=getZoneTemplate('Z1');
const falls=south?.camps.find(c=>c.id==='mini_nw_falls');
const millrun=south?.extraBosses.find(b=>b.config.id==='ow_boss_darragh_pell')?.spot;

const {floor,abs,min,max,sin,cos,PI}=Math;
function hash(x,y){
 let h=Math.imul(x,1500450271)^Math.imul(y,1911520717);
 h=Math.imul(h^(h>>>16),2246822507);
 return ((h^(h>>>13))>>>0)/4294967296;
}
function noise(x,y){
 const i=floor(x),j=floor(y),u=x-i,v=y-j;
 const a=u*u*(3-2*u),b=v*v*(3-2*v);
 return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;
}
const clamp=n=>min(1,max(0,n));
export function regionAt(x,z){
 return insideWorld(x,z)?zoneAt(x,z):null;
}

// Preserve the exact trail centre, including its bends around obstacles.
export function mapRoads(){
 const roads=[];
 for(const q of ZONES){
   const route=[],branch=[];
   for(let z=q.cz-q.hd;z<=q.cz+q.hd;z+=2){
     const [dx,fade]=trail(q.spawn[0],z,q),x=q.spawn[0]-dx;
     if(fade>.01 && regionAt(x,z)===q)route.push([x,z]);
   }
   for(let x=q.cx-q.hw;x<=q.cx+q.hw;x+=2){
     const bend=street(x,q);
     if(bend && bend[2]===0 && regionAt(x,bend[0])===q)branch.push([x,bend[0]]);
   }
   for(const pts of [route,branch])if(pts.length)roads.push({zone:q,width:halfWidth(q),pts});
 }
 return roads.concat(tracks);
}
let paths;
function relief(g,w,h,x0,z0,mpp){
 const small=document.createElement('canvas');
 const W=small.width=Math.ceil(w*.54),H=small.height=Math.ceil(h*.54);
 const ctx=small.getContext('2d'),img=ctx.createImageData(W,H),data=img.data;
 const above=new Array(W);
 const dx=mpp*w/W,dz=mpp*h/H;
 // Sample elevations on a coarser mesh than ink and region borders.
 const pitch=5,cols=Math.ceil(W/pitch)+1;
 const shade=new Float32Array(cols*(Math.ceil(H/pitch)+1));
 for(let j=0;j<=Math.ceil(H/pitch);j++)for(let i=0;i<cols;i++)
   shade[j*cols+i]=baseTerrainY(x0+i*pitch*dx,z0+j*pitch*dz);
 for(let j=0;j<H;j++){
   const y=z0+(j+.5)*dz,v=j/pitch;
   let left;
   for(let i=0;i<W;i++){
     const x=x0+(i+.5)*dx,q=regionAt(x,y),k=(j*W+i)*4;
     const edge=q&&((left&&left!==q)||(above[i]&&above[i]!==q));
     above[i]=left=q;
     const grain=(hash(x*71,y*71)-.5)*19;
     if(!q){
       data[k]=14+grain*.32;data[k+1]=22+grain*.32;data[k+2]=29+grain*.32;
     }else{
       const u=i/pitch,b=floor(v)*cols+floor(u);
       const slope=((shade[b+1]-shade[b])*(1-v%1)+(shade[b+cols+1]-shade[b+cols])*(v%1)+
         (shade[b+cols]-shade[b])*(1-u%1)+(shade[b+cols+1]-shade[b+1])*(u%1));
       const hill=clamp(.5+slope/(1.3+dx*1.4));
       const n=.64*noise(x/96,y/96)+.36*noise(x/19,y/19);
       const gain=.53+.46*n+.38*hill;
       const rgb=pigments[q.id]||[130,125,105];
       for(let c=0;c<3;c++)data[k+c]=edge?[68,52,40][c]:rgb[c]*gain+grain;
     }
     data[k+3]=255;
   }
 }
 ctx.putImageData(img,0,0);g.drawImage(small,0,0,w,h);
}

function landscape(g,w,h,x0,z0,mpp,zoom,towns,areas){
 relief(g,w,h,x0,z0,mpp);
 g.lineJoin=g.lineCap='round';
 const X=x=>(x-x0)/mpp,Y=z=>(z-z0)/mpp;
 function poly(fill,edge,weight,...pts){
   g.beginPath();g.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
   if(fill){g.closePath();g.fillStyle=fill;g.fill()}
   if(edge){g.strokeStyle=edge;g.lineWidth=weight;g.stroke()}
 }
 const ink='#251d1b',line=(c,s,...pts)=>poly(null,c,s,...pts);
 function oval(x,y,a,b,color){
   g.beginPath();g.ellipse(x,y,a,b,0,0,PI*2);g.fillStyle=color;g.fill()
 }
 function at(x,z,size,draw){
   const u=X(x),v=Y(z);
   if(u<-size*2||u>w+size*2||v<-size*2||v>h+size*2)return;
   g.save();g.translate(u,v);g.scale(size,size);draw();g.restore();
 }
 function pine(snow){
   oval(.14,0,.44,.096,'#19191468');
   line('#392820',.087,0,0,0,-.53);
   poly('#172622','#1c2119',.037,-.39,-.1,-.18,-.41,-.29,-.37,-.12,-.65,-.19,-.61,0,-1.19,.2,-.62,.13,-.66,.32,-.35,.21,-.39,.4,-.09,0,-.2);
   poly(snow?'#c2d0c6':'#72784b',null,0,-.31,-.16,-.13,-.43,-.24,-.4,-.07,-.68,-.14,-.68,0,-1.12,.05,-.69,-.05,-.56,.02,-.55,-.13,-.28,-.04,-.34);
 }
 function snag(snow){
   oval(.09,0,.37,.064,'#20191b6b');
   line('#302220',.116,0,0,-.06,-.42,.09,-.74,.01,-1.02);
   line('#302220',.064,-.04,-.41,-.31,-.62,-.36,-.92);
   line('#302220',.067,.04,-.58,.32,-.7,.45,-.97);
   line('#302220',.051,-.32,-.68,-.56,-.76,-.58,-.92);
   line('#302220',.05,.31,-.7,.44,-.64,.6,-.76);
   line(snow?'#f5fbff':'#cb9862',.031,-.037,-.05,-.1,-.42,.04,-.73);
 }
 function mountain(snow,seed){
   const peak=seed*.4-.25;
   oval(.15,0,1.07,.12,'#291e1d39');
   poly(snow?'#cbd6cb':'#b4a27c','#302924',.026,-1.08,.04,-.8,-.23,-.67,-.28,-.36,-.69,-.28,-.71,peak,-1.13,.3,-.62,.4,-.65,.64,-.34,.76,-.28,1.02,.03,.24,-.06,0,.05,-.42,-.08);
   poly(snow?'#506571':'#514e43',null,0,peak,-1.13,.3,-.62,.4,-.65,.64,-.34,.76,-.28,1.02,.03,.42,-.15,.52,-.04,.03,-.15,.09,-.39,-.09,-.47);
   poly('#fff1cfb3',null,0,peak,-1.09,-.01,-.83,-.16,-.87,-.34,-.58,-.27,-.69,-.4,-.54,-.27,-.73);
   for(let k=0;k<7;k++){
     const px=.04+.088*k,py=-.72+.081*k;
     line('#27232894',.016,px,py,px+.32*(1-k/11),py+.31*(1-k/9));
     line('#46352a85',.015,-.28-k*.063,-.59+k*.076,-.55-k*.06,-.24+k*.047);
   }
 }
 function cottage(blue=false){
   oval(.16,.03,.92,.15,'#26191473');
   poly('#d9b47a',ink,.055,-.63,0,-.59,-.48,-.3,-.81,.49,-.56,.52,0);
   poly('#72513c',ink,.035,-.05,-.43,.51,-.44,.51,-.03,-.05,-.03);
   poly(blue?'#425766':'#853f2a',ink,.055,-.77,-.4,-.38,-.93,.24,-.91,.68,-.39,-.05,-.4,-.35,-.78,-.62,-.39);
   line('#f5c17e',.04,-.68,-.43,-.36,-.9,.24,-.88);
   line(ink,.052,-.34,-.07,-.34,-.51);
   for(const x of [.04,.33]){line(ink,.15,x,-.31,x,-.21);line('#ffc465',.075,x,-.3,x,-.23)}
   line(ink,.085,.3,-.81,.3,-1.03);
 }
 function keep(ice){
   oval(.05,.03,.89,.15,'#25192088');
   for(const [x,z,s] of [[-.41,0,.65],[.35,-.02,.77],[0,.09,1]]){
     g.save();g.translate(x,z);g.scale(s,s);
     poly('#c7af84',ink,.055,-.32,0,-.26,-.87,.26,-.87,.32,0);
     poly('#67584d',null,0,.01,-.89,.23,-.89,.29,0,.01,0);
     poly(ice?'#45777c':'#663337',ink,.046,-.37,-.8,0,-1.51,.36,-.8);
     line('#f6d092',.043,-.32,-.84,-.01,-1.43);
     line(ink,.1,-.07,-.64,-.07,-.5);line(ink,.18,-.04,-.19,-.04,-.02);g.restore()
   }
 }
 function mill(){
   poly('#dcb77f',ink,.047,-.35,0,-.23,-1.06,.22,-1.06,.35,0);
   poly('#764034',ink,.05,-.36,-.93,0,-1.35,.36,-.93);
   line(ink,.14,0,-.24,0,0);g.save();g.translate(0,-.86);g.rotate(.59);
   for(let i=0;i<4;i++){g.rotate(PI/2);line(ink,.054,0,0,0,-.93);poly('#e9d09a',ink,.042,.01,-.26,.19,-.27,.19,-.89,0,-.93)}
   oval(0,0,.09,.09,ink);g.restore()
 }
 const bx=X(WORLD_BOUNDS.minX+EDGE_INSET),bz=Y(WORLD_BOUNDS.minZ+EDGE_INSET);
 const bw=(WORLD_BOUNDS.maxX-WORLD_BOUNDS.minX-2*EDGE_INSET)/mpp;
 const bh=(WORLD_BOUNDS.maxZ-WORLD_BOUNDS.minZ-2*EDGE_INSET)/mpp;
 g.save();g.beginPath();g.rect(bx,bz,bw,bh);g.clip();
 // Forest and field marks are cartographic symbols, not collision geometry.
 const step=[10,30,72,196][zoom],icons=[];
 const farm=ZONES.find(q=>q.id==='Z1')?.pois.find(p=>p.name==='Southfields');
 for(let j=floor(z0/step)-2;j<=(z0+mpp*h)/step+4;j++)for(let i=floor(x0/step)-2;i<=(x0+mpp*w)/step+2;i++){
   const seed=hash(i,j),x=(i+seed)*step,y=(j+hash(j,i))*step;
   const q=regionAt(x,y);
   if(!q)continue;
   const snow=/^Z(5|6|11|12)$/.test(q.id),forest=noise(x/(step*4),y/(step*4));
   const p=q.passCorridor;
   if(p&&y>=min(p.zEnd,p.zStart)&&y<=max(p.zEnd,p.zStart)&&abs(x-p.x)<p.halfWidth+70)continue;
   if(zoom<2){
     const [gap,fade]=trail(x,y,q);
     if((fade&&abs(gap)<halfWidth(q)+3)||verge(x,y,q)<4||reserved(x,y,1))continue;
   }
   if(farm&&abs(x-farm.x)<98&&abs(y-farm.z)<76){
     at(x,y,.64*step/mpp,()=>{
       poly('#c5a0539c','#56472c94',.04,-.9,-.13,.04,-.56,.9,-.12,0,.38);
       for(let k=0;k<4;k++)line('#f5dc8cbb',.05,-.72+k*.21,-.05+k*.1,.04+k*.2,-.44+k*.1);
     });continue
   }
   // Mark relative high ground, avoiding false ridgelines on the low moor.
   const high=zoom>0 && q.hillAmp>=5 && seed>.61 &&
     baseTerrainY(x,y)>q.baseElev+(q.id==='Z1'?.65:.32)*q.hillAmp;
   if(high){
     icons.push([x,y,(.45+seed*.75)*step/mpp,()=>mountain(snow,seed)]);
   }else if((forest>.53||seed>.9)&&q.trees.length&&(!snow||seed>.71)){
     const species=q.trees[floor(hash(i+4,j+1)*q.trees.length)];
     const tree=species.includes('dead')?snag:pine;
     icons.push([x,y,step/mpp*(.44+seed*.61),()=>tree(snow)]);
   }else if(seed>.4){
     at(x,y,4,()=>{line('#4437209f',.18,-1,0,-.45,.24,-.53,-.5);line('#eacc914f',.23,-.42,.3,.29,-.4)})
   }
 }
 // The three pass roads have walls on both sides and an open centre.
 for(const q of ZONES){
   const p=q.passCorridor;if(!p)continue;
   const lo=min(p.zStart,p.zEnd),hi=max(p.zStart,p.zEnd);
   const size=min(22,11+14/mpp),stride=max(22,size*1.2*mpp);
   for(const side of [-1,1]){
     const x=p.x+side*(p.halfWidth+5.5);
     line('#463832',min(8,9/mpp),X(x),Y(lo),X(x),Y(hi));
     for(let z=lo+stride*.6;z<=hi;z+=stride){
       const a=p.x+side*max(p.halfWidth+16,size*mpp*1.12);
       icons.push([a,z,size,()=>mountain(q.id==='Z11',hash(x,z))]);
     }
   }
 }
 icons.sort((a,b)=>a[1]-b[1]);for(const entry of icons)at(...entry);
 paths??=mapRoads();
 for(const {width,pts} of paths){
   const path=[];
   for(let i=0;i<pts.length;i+=max(1,floor(mpp))){
     const [x,z]=pts[i];path.push(X(x),Y(z));
   }
   const [x,z]=pts[pts.length-1];path.push(X(x),Y(z));
   const sw=max(1.25,2*width/mpp);
   line('#513b29',sw+1.4,...path);line('#e0bb7c',sw,...path);
 }
 if(zoom===0){
   for(const [width,...pts] of lanes){
     const path=pts.flatMap(([x,z])=>[X(x),Y(z)]);
     line('#4c382a',width/mpp*2+1,...path);line('#d1ad76',width/mpp*2,...path);
   }
   for(const [name,x,z] of buildings){
     if(name==='mill')at(x,z,12,mill);
     else at(x,z,name.startsWith('inn')?12:8,()=>cottage(name.includes('blue')))
   }
 }
 const size=[26,19,13,7][zoom];
 if(zoom<3){
   // An engraved ribbon of falls beside the northern cliffs.
   if(falls)at(falls.x,falls.z,size*1.6,()=>{
     mountain(false,.13);
     poly('#578687','#303635',.035,-.18,-.56,.19,-.56,.14,-.12,.39,.21,.47,.55,.13,.78,-.11,.7,.16,.47,-.22,.1);
     line('#e0e7ce',.055,-.1,-.53,-.13,.08,.21,.42,.09,.67);
     line('#b9d8cf',.04,.05,-.52,.04,-.03,.27,.23);
     oval(.1,.1,.33,.07,'#d4e0ca');
   });
 }
 if(zoom<3){
   for(const a of areas){
     if(a.type==='sealed'||(zoom===0&&a.name==='Southfields'))continue;
     if(/hall|gate|crown|fort|watch|bellward|cathedral|seat|forges/i.test(a.name))at(a.x,a.z,size,()=>keep(/crown|cathedral/i.test(a.name)));
     else if(/Southfields|Tovin|Merren|kiln|court/i.test(a.name))at(a.x,a.z,size,()=>cottage());
     else if(/stone|circle|Ithval|rest/i.test(a.name))at(a.x,a.z,size,()=>{for(let i=0;i<7;i++){const k=i*PI*2/7;line(ink,.18,.66*cos(k),.33*sin(k),.66*cos(k),.33*sin(k)-.4);line('#b5b19c',.1,.66*cos(k)-.02,.33*sin(k)-.06,.66*cos(k)-.02,.33*sin(k)-.42)}});
   }
   if(millrun)at(millrun.x,millrun.z,size*1.37,mill);
 }
 for(const t of towns){
   if(zoom===0&&t.poi==='Bellorn')continue;
   const ice=/Vereu|Arroch/.test(t.name);
   at(t.x,t.z,size*1.42,()=>{
     for(const [x,y] of [[-.67,-.2],[.62,-.27],[-.5,.15],[.53,.11]]){
       g.save();g.translate(x,y);g.scale(.69,.69);cottage(ice);g.restore()
     }
     keep(ice)
   });
 }
 for(const p of SEALED_PASSES){
   g.beginPath();g.arc(X(p.x),Y(p.z),p.radius/mpp,0,PI*2);
   g.fillStyle='#501413a9';g.fill();g.strokeStyle='#d59b7b';g.lineWidth=1;g.stroke();
 }
 g.restore();g.strokeStyle='#dab981';g.lineWidth=1.6;g.strokeRect(bx,bz,bw,bh);
}

export function atlas(towns,areas){
 let sheet,ox,oz,scale,pixel,spanX,spanY;
 const pad=48;
 return {
   clear(){if(sheet){sheet.width=sheet.height=1;sheet=null}},
   draw(g,w,h,x,z,mpp,zoom,d){
     const ratio=min(d,1.6);
     if(!sheet||scale!==mpp||pixel!==ratio||w!==spanX||h!==spanY||abs(ox-x)>pad*mpp||abs(oz-z)>pad*mpp){
       sheet??=document.createElement('canvas');ox=x;oz=z;scale=mpp;pixel=ratio;spanX=w;spanY=h;
       const W=w+2*pad,H=h+2*pad;
       sheet.width=Math.ceil(W*ratio);sheet.height=Math.ceil(H*ratio);
       const ctx=sheet.getContext('2d');ctx.scale(ratio,ratio);
       landscape(ctx,W,H,x-W*mpp/2,z-H*mpp/2,mpp,zoom,towns,areas);
     }
     g.drawImage(sheet,(ox-x)/mpp-pad,(oz-z)/mpp-pad,w+2*pad,h+2*pad);
   }
 }
}
