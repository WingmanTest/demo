// Southern Vessmoor. Split oak braces, split-diamond brass marks, peat-dark slate,
// old limewash, and strips of madder cloth repeated along the grain road.
import {paint} from './homestead.js?v=23';
const {sin,cos,PI,hypot,atan2}=Math;
const oak=0x644330,bark=0x39272a,wood=0x875d3c,cut=0xb28a54,iron=0x302c35,brass=0xb3894b,
 slate=0x393642,ash=0x746961,black=0x15141e,red=0x7e3035,moss=0x4e583a,flax=0xbb9767;
const stone=[0x62585a,0x555259,0x716761,0x524d51,0x696165],plank=[oak,0x74513b,0x5a3c30,0x775039],tile=[slate,0x48424a,0x403b46,0x34313c];
const sign=[-1,1],tau=2*PI;
function workshop({box:B,beam:L,tri:F,oval:O,glow:G,moving:M,ground:H}){
  function quad(a,b,c,d,col){F(a,b,c,col);F(c,d,a,col)}
  function post(x,z,top,r=.095,col=oak){const low=H(x,z)-.14;B(x,(low+top)/2,z,r*2,top-low,r*2,col)}
  function ring(x,y,z,r,t,col,n=12){
    const p=i=>[x+r*sin(i*tau/n),y,z+r*cos(i*tau/n)];
    for(let i=0;i<n;i++)L(p(i),p(i+1),t,t,col,4);
  }
  function sigil(x,y,z,r){
    B(x,y,z,r,.97*r,.04,brass,[0,0,PI/4]);B(x,y,z+.026,.79*r,.79*r,.035,red,[0,0,PI/4]);
    B(x,y,z+.05,.18*r,.82*r,.025,brass);
  }
  function lamp(x,y,z){
    B(x,y,z,.26,.42,.26,iron);
    G.box(x,y,z,.27,.29,.27,0xe5a34d);
    for(const i of sign)for(const j of sign)B(x+.12*i,y,z+.12*j,.039,.32,.039,bark);
    L([x,y+.2,z],[x,y+.36,z],.26,.04,iron,4);
  }
  function windowPane(x,y,z,w,h,dark=false){
    B(x,y,z,w+.18,h+.16,.13,bark);
    (dark?B:G.box)(x,y,z+.074,w,h,.024,dark?black:0xe1a553);
    for(const i of [-1,0,1])B(x+i*w/2,y,z+.12,.055,h+.08,.082,iron);
    B(x,y+.07,z+.11,w,.06,.074,bark);B(x,y-h/2-.08,z+.04,w+.38,.11,.33,oak);
  }
  function door(x,y,z,w,h){
    B(x,y+h/2,z,w+.26,h+.15,.19,bark);
    for(let i=0;i<6;i++)B(x+w*(i-2.5)/6,y+h/2,z+.103,w/6-.015,h,.06,plank[i%4]);
    for(const i of [.22,.79])B(x,y+i*h,z+.16,w,.093,.08,iron);
    O(x+w*.3,y+h*.46,z+.22,.066,.064,.055,brass);
    B(x,y-.13,z+.24,w+.34,.3,.69,ash);
  }
  function roof(x,y,z,w,d,rise,colors=tile,rows=7){
    const a=atan2(rise,w/2),len=hypot(rise,w/2);
    for(const s of sign){
      B(x+s*w/4,y+rise/2,z,len+.16,.18,d,bark,[0,0,-a*s]);
      for(let j=0;j<rows;j++){
        const t=(j+.5)/rows,xx=x+s*(1-t)*w/2,yy=y+t*rise+.13;
        const count=Math.max(2,Math.ceil(d/1.05));
        for(let i=0;i<count;i++)B(xx,yy,z+d*((i+.5)/count-.5),len/rows+.09,.105,d/count-.012,colors[(i+3*j+(s+1))%colors.length],[0,0,-s*(a-.064)]);
      }
      for(const end of sign)B(x+s*w/4,y+rise/2+.082,z+end*d/2,len+.24,.24,.16,bark,[0,0,-s*a]);
      B(x+s*w/2,y-.026,z,.18,.25,d+.21,oak);
    }
    B(x,y+rise+.17,z,.31,.25,d+.32,iron);
  }
  function hall(w,d,h,rise,kind){
    const barn=kind==='barn',chapel=kind==='chapel',mill=kind==='mill',small=kind==='shed';
    const col=chapel?0x817975:barn?0x6a3b30:small?0x665043:0x9f9077;
    const front=d/2;
    B(0,.03,0,w+.14,1.13,d+.14,0x504648);
    B(0,(h+.42)/2,0,w,h-.42,d,col);
    for(const side of sign){
      const z=side*front;
      F([-w/2,h,z],[w/2,h,z],[0,h+rise,z],col);
      for(const v of [.53,h-.24]){B(0,v,z,w+.18,.17,.21,bark);B(side*w/2,v,0,.18,.17,d+.18,bark)}
      for(let k=-2;k<=2;k++){
        const x=k*(w/2-.065)/2;
        B(x,(h+.4)/2,z,.146,h-.33,.176,bark);
        B(side*w/2,h/2+.18,k*d/4,.18,h-.37,.16,bark);
        if(Math.abs(k)<2)B(x,h+(1-Math.abs(k)/2)*rise/2,z,.14,(1-Math.abs(k)/2)*rise,.18,oak);
      }
      for(const j of sign){
        L([j*w*.48,h-.14,z],[j*w*.22,.55,z],.097,.097,bark,4);
        L([side*w*.5,h-.2,j*d*.49],[side*w*.5,.5,j*d*.25],.095,.095,bark,4);
      }
      for(let k=0;k<7;k++)B((k-3)*w/7,.27,z,w/7-.025,.43,.23,stone[k%5]);
      if(barn||small)for(let k=0;k<16;k++)B((k-7.5)*w/16,h*.5+.18,z,(w-.26)/16,h-.7,.036,barn?[0x773d32,0x864b38,0x63342c][k%3]:plank[k%4]);
    }
    roof(0,h-.18,0,w+.87,d+.9,rise+.26,barn?plank:tile);
    if(barn){
      door(0,.16,front,2.45,2.59);
      for(const s of sign)L([s*1.14,.39,front+.214],[0,2.65,front+.214],.069,.069,oak,4);
      windowPane(0,h+.37,front,.82,.87,true);
      for(const s of sign)B(s*.68,h+.37,front+.03,.45,1.04,.14,oak,[0,s*.2,0]);
    }else{
      door(0,.16,front,small ? .98 : 1.27,small?1.63:2.06);
      if(!small)for(const s of sign)windowPane(s*w*.34,h*.56,front,.68,chapel?1.65:.91,mill);
      if(!mill)lamp(.96,1.87,front+.29);
    }
    if(!small&&!barn&&!mill&&!chapel){
      B(-w*.31,h+.2,-.52,.65,2.88,.66,0x594642);
      B(-w*.31,h+1.57,-.52,.83,.19,.79,iron);
      windowPane(0,h+.35,front,.58,.71);
    }
    // Cut lintels and staggered stone courses across the plaster.
    if(!barn&&!small){
      for(const s of sign)for(let i=0;i<7;i++){
        const y=.78+i*.346;
        B(s*(w*.5-.126),y,front+.091,i%2 ? .43 : .29,.31,.124,stone[(i+3)%5]);
        B(s*(w*.5+.04),y,front-.105,.16,.31,i%2 ? .26 : .44,stone[(i+1)%5]);
      }
      for(const side of sign)for(const s of sign){
        const x=side*(w*.5+.112),z=s*d*.232;
        B(x,h*.61,z,.08,h*.361,.81,bark);
        (mill?B:G.box)(x+.05*side,h*.61,z,.03,h*.31,.63,mill?black:0xbe8141);
        B(x+.08*side,h*.61,z,.05,h*.354,.073,bark);
        B(x+.08*side,h*.61,z,.05,.063,.71,bark);
        B(x+.037*side,h*.422,z,.31,.12,1.01,oak);
      }
    }
    if(chapel){
      // Open belfry. A single bronze bell hangs above the split seal.
      const y=h+rise,z=front-1.05;
      B(0,y-.21,z,1.78,.63,1.58,ash);
      for(const i of sign)for(const j of sign)B(i*.59,y+.66,z+j*.54,.19,1.62,.19,bark);
      L([0,y+.24,z],[0,y+1.15,z],.38,.16,0x957045,8);
      ring(0,y+.27,z,.39,.047,brass);
      O(0,y+.17,z,.1,.13,.1,iron);
      roof(0,y+1.32,z,1.97,1.87,.98,tile,3);
      sigil(0,h-.1,front+.06,1.08);
      for(const s of sign){
        for(let i=-1;i<=1;i++) B(s*w*.51,h*.38,i*d*.37,.48,h*.93,.51,ash,[0,0,s*.108]);
        B(s*1.09,2.65,front+.16,.43,2.36,.052,red);
        sigil(s*1.09,2.35,front+.21,.22);
      }
    }
    if(mill){
      const y=h+.19,z=front+.86;
      L([0,y,z-.94],[0,y,z+.28],.35,.22,iron,9);
      for(let i=0;i<4;i++){
        const a=.51+i*PI/2,l=i===2?1.56:3.85;
        const p=(r,u)=>[sin(a)*r+cos(a)*u,y+cos(a)*r-sin(a)*u,z];
        L(p(0,0),p(l,0),.104,.065,oak,5);
        L(p(.86,.75),p(l,.75),.05,.038,wood,4);
        for(let j=0;j<8;j++){
          const r=.89+(l-.92)*j/8;
          if(i===2&&j>3)continue;
          L(p(r,0),p(r,.79),.042,.04,cut,4);
          if(i!==2&&(i!==1||j<4))quad(p(r,.06),p(r,.7),p(r+.34,.67),p(r+.34,.06),j%2?0xab956e:0x907e60);
        }
      }
      O(0,y,z+.15,.33,.33,.29,iron);
    }
  }
  function silo(){
    L([0,-.3,0],[0,4.08,0],1.29,1.24,oak,14);
    for(let i=0;i<18;i++){
      const a=i*tau/18;B(1.252*sin(a),2,1.252*cos(a),.422,4.25,.118,plank[i%4],[0,a,0]);
    }
    for(const y of [.18,1.22,3.22,4])ring(0,y,0,1.346,.064,iron,18);
    L([0,4.06,0],[0,5.39,0],1.66,.13,slate,14);
    L([0,4.05,0],[0,4.19,0],1.68,1.61,bark,14);
    O(0,5.42,0,.141,.22,.14,brass);
    for(const s of sign)L([s*.28,0,1.63],[s*.28,3.83,1.32],.048,.048,bark);
    for(let i=0;i<12;i++)B(0,.24+i*.308,1.61-i*.025,.63,.066,.092,wood);
    windowPane(0,3.38,1.246,.61,.61,true);
  }
  function well(){
    for(let i=0;i<12;i++){
      for(let j=0;j<3;j++){
        const a=(i+.5*j)*tau/12;
        B(.74*sin(a),.08+.265*j,.74*cos(a),.38,.265,.27,stone[(i+j)%5],[0,a,0]);
      }
    }
    L([0,.22,0],[0,.27,0],.68,.68,0x16232c,12);
    for(const s of sign)post(s*.72,0,2.05);
    roof(0,1.91,0,2.16,1.84,.65,tile,3);
    L([-.95,1.32,0],[.96,1.32,0],.098,.098,wood,8);
    L([.02,1.32,0],[.02,.2,0],.024,.024,cut,5);
    L([.98,1.32,0],[.98,1.02,0],.04,.04,iron);
  }
  function tent(madder){
    for(const s of sign){
      for(const end of sign)L([s*1.68,-.17,end*1.38],[0,2.14,end*1.38],.05,.041,oak);
      for(let i=0;i<6;i++){
        const z=-1.52+i*.5;
        const col=madder?[0x75403a,0x82453c]:[0x948162,0x867354];
        quad([0,2.16,z],[s*1.69,-.21,z],[s*1.69,-.21,z+.5],[0,2.16,z+.5],col[i%2]);
      }
      F([0,2.16,1.49],[s*.85,-.2,1.5],[s*1.69,-.2,1.49],madder?red:0x6e5b41);
      L([s*1.74,.07,1.5],[0,2.2,1.5],.038,.031,cut);
      for(const end of sign)L([s*1.32,.58,end*1.25],[s*1.97,H(s*1.97,end*1.5),end*1.5],.015,.015,flax);
    }
    F([-1.68,-.19,-1.51],[1.68,-.19,-1.51],[0,2.15,-1.51],0x51453b);
    L([0,2.14,1.77],[0,2.14,-1.69],.07,.055,oak);
    O(.16,.16,.47,.58,.13,.97,0x4e523e);
    lamp(.88,.39,1.59);
  }
  function crate(x,y,z,w){
    B(x,y+w*.5,z,w,w,w,oak);
    for(const s of sign){
      for(const t of sign)B(x+s*.44*w,y+.5*w,z+t*.49*w,.1*w,w,.11*w,wood);
      for(const t of [.08,.93])B(x,y+t*w,z+s*.51*w,w,.1*w,.115*w,cut);
      L([x-.44*w,y+.1*w,z+s*.56*w],[x+.44*w,y+.92*w,z+s*.56*w],.056*w,.056*w,wood,4);
    }
  }
  function fire(){
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      O(.56*sin(a),.082,.56*cos(a),.22,.127,.174,stone[i%5],[0,a,.1]);
      if(!(i%2))L([.51*sin(a),.1,.51*cos(a)],[-.17*sin(a),.4,-.17*cos(a)],.093,.068,bark);
      M.beam([.22*sin(a),.13,.22*cos(a)],[.1*sin(3*a),.76+.28*sin(a*4),.16*cos(a)],.157,.004,i%2?0xe96523:0xffb13d,5);
    }
    G.oval(0,.18,0,.44,.074,.44,0xffc455);
    for(const s of sign)L([s*.73,-.12,-.19],[s*.5,1.32,-.21],.048,.046,oak);
    B(0,1.25,-.2,1.49,.09,.09,bark);
    L([0,1.23,-.2],[0,.96,-.2],.016,.016,iron);
    O(0,.825,-.2,.276,.212,.276,iron,null,true);
  }
  function barrels(){
    for(const [x,z,s] of [[-.44,.15,1],[.36,.19,.85],[.09,-.42,.96]]){
      const y=H(x,z);
      L([x,y-.04,z],[x,y+.53*s,z],.31*s,.399*s,wood,10);
      L([x,y+.51*s,z],[x,y+1.04*s,z],.4*s,.31*s,oak,10);
      for(const v of [.14,.49,.94])L([x,y+v*s,z],[x,y+(v+.064)*s,z],(v===.49 ? .42 : .36)*s,(v===.49 ? .42 : .36)*s,iron,10);
      O(x,y+1.05*s,z,.32*s,.091,.32*s,0xb9af97);
    }
  }
  function stall(){
    for(const s of sign)post(s*1.24,0,2.19);
    B(0,.46,.29,2.58,1,.8,oak);
    B(0,.985,.29,2.81,.12,.9,wood);
    for(let j=0;j<9;j++){
      const x=(j-4)*.351,col=j%2?0x863837:0xbda57b;
      B(x,2.13,.04,.354,.118,1.91,col,[.23,0,0]);
      F([x-.175,1.99,.95],[x+.175,1.99,.95],[x,1.74,.96],col);
      O(x*.59,1.125,.29,.18,.125,.22,j%2?0xc5b494:0xa59a83);
    }
    lamp(-1.16,1.26,.42);
  }
  function watch(tall){
    const h=tall?4.9:2.16,w=tall?1.39:.66;
    for(const s of sign){
      for(const j of sign)post(s*w,j*w,h+1.95,.116,bark);
      L([s*w,.09,-w],[s*w,h,w],.11,.11,wood,4);
      L([-w,.09,s*w],[w,h,s*w],.12,.12,oak,4);
      if(tall)L([w,.11,s*w],[-w,h,s*w],.088,.088,wood,4);
      for(let j=0;j<5;j++){
        B(0,h+.15+j*.18,s*w,w*2,.165,.13,plank[j%4]);
        B(s*w,h+.15+j*.18,0,.13,.165,w*2,plank[j%4]);
      }
    }
    B(0,h,0,w*2+.5,.26,w*2+.5,bark);
    for(const s of sign) L([.26*s,.04,w+.5],[.26*s,h,w+.16],.053,.053,wood,5);
    for(let i=0;i<h/.32;i++)B(0,.16+.32*i,w+.49-.34*(i*.32)/h,.56,.068,.088,oak);
    roof(0,h+1.91,0,w*2+.96,w*2+.86,tall?1.28:.62,tile,4);
    const x=.61*w;
    B(x,h-.06,w+.31,.54,1.91,.035,red);
    sigil(x,h+.18,w+.36,.28);
    lamp(-x,h+1.21,w+.17);
  }
  function wagon(){
    B(0,.65,0,1.7,.25,3.12,bark);
    for(const s of sign){
      for(let j=0;j<4;j++)B(.829*s,.83+j*.162,0,.102,.149,3.05,plank[j]);
      for(const end of sign){
        const x=s*.99,z=end*1.02;
        const p=i=>[x,.57+.559*cos(i*tau/12),z+.559*sin(i*tau/12)];
        for(let i=0;i<12;i++){
          L(p(i),p(i+1),.082,.082,bark,5);
          if(i%2)L([x,.57,z],p(i),.034,.03,wood,4);
        }
        L([0,.57,z],[x*1.17,.57,z],.1,.072,iron);
      }
      L([s*.59,.59,1.01],[s*.49,.08,2.79],.076,.04,oak);
    }
    crate(-.26,.78,.56,.86);crate(.255,.78,-.55,.71);
    O(-.06,1.48,-.57,.67,.315,.6,0x696448,null,true);
  }
  function ruin(arch){
    for(const s of sign){
      const count=arch?7:s===1?3:5;
      for(let j=0;j<count;j++)for(let k=0;k<2;k++){
        B(s*(1.41+k*.56),.04+j*.39,0,.537,.383,(arch?1.55:.99)+.1*sin(j*3+k),stone[(j+2*k)%5],[0,s*.016,j===count-1?s*.09:0]);
      }
      if(!arch)for(let j=0;j<3;j++)B(s*.54,.02+j*.38,0,1.04,.365,1.02,stone[j+1]);
      for(let j=0;j<6;j++)O(s*(1.87+.38*sin(j)),.083,cos(j*4)*.91,.39,.34,.31,j%3?stone[j%5]:moss);
    }
    for(let i=0;i<22;i++){
      const s=i%2?1:-1;
      O(s*(1.76+.27*sin(i*33)),.1+.21*cos(i*3),.78+.37*cos(i),.25,.174,.22,i%3?stone[i%5]:moss,[.31,i,.4]);
    }
    if(arch){
      for(let j=0;j<=12;j++){
        const a=(j-6)*PI/13;
        B(1.42*sin(a),2.57+1.42*cos(a),0,.346,j===6 ? .95 : .69,1.59,stone[(j+1)%5],[0,0,-a]);
      }
      sigil(0,4,.83,.39);
      for(const s of sign){
        B(s*1.59,.11,0,1.46,.51,1.93,stone[1]);
        for(const t of sign)B(s*1.65,1.51,t*.77,.61,2.23,.16,stone[3]);
        for(let j=0;j<6;j++)B(s*1.65,.42+j*.37,.88,.51,.345,.12,stone[(j+1)%5]);
      }
      for(const s of sign)B(s*1.61,2.57,0,1.43,.21,1.79,ash);
    }
  }
  function stonework(tall){
    const m=tall?1:.64;
    for(let j=0;j<4;j++)B(0,j*.17,0,1.6*m-.17*j,.22,1.5*m-.16*j,stone[j],[0,j*.08,0]);
    B(0,1.08,0,.68*m,1.23,.58,ash);
    B(0,1.728,0,.99*m,.145,.79,stone[1]);sigil(0,1.16,.31,.43*m);
    if(tall){lamp(0,2,0);roof(0,2.35,0,1.42,1.21,.51,tile,3)}
    else{B(0,1.47,.35,1.56,.23,.084,oak,[0,0,.09]);B(-.57,1.42,.41,.26,.108,.019,flax)}
  }
  function cairn(){
    for(let i=0;i<8;i++){
      const r=.81-.083*i;
      O(.071*sin(i),.09+i*.218,0,r,.215,r*.77,stone[i%5],[.06,i,0],true);
    }
    B(.26,.872,.36,.14,.86,.025,red,[0,0,.15]);
  }
  function vista(){
    // Survey rail and sighting dial leave the centre of the overlook walkable.
    for(const x of [-1.89,0,1.89])post(x,-.7,1.02,.082);
    B(0,.88,-.7,3.97,.121,.13,wood);
    for(const s of sign){
      post(s*1.89,.53,.96,.083);
      B(s*1.89,.84,-.08,.151,.111,1.34,wood);
    }
    L([-.08,-.14,0],[-.08,.81,0],.31,.215,ash,6);
    L([-.08,.79,0],[-.08,.89,0],.46,.46,iron,10);
    ring(-.08,.89,0,.43,.031,brass);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      F([-.08-.071*cos(a),.901,.071*sin(a)],[-.08+.071*cos(a),.901,-.071*sin(a)],[-.08+.33*sin(a),.901,.33*cos(a)],i%2?wood:flax);
    }
  }
  function pile(peat){
    if(peat){
      for(const x of [-2,0,2])post(x,0,1.96,.09);
      for(let j=0;j<3;j++){
        B(0,.36+j*.58,0,4.26,.087,1.17,wood);
        for(let i=0;i<11;i++)for(const z of sign)if((j+i+z)%5!==0)
          B(.36*(i-5),.537+j*.58,.254*z,.336,.258,.46,[0x3e2b24,0x553726,0x4a3928][(i+j)%3],[0,.055*sin(i),0]);
      }
    }else for(let j=0;j<4;j++)for(let i=0;i<5-j;i++){
      const x=(i-2+j*.5)*.386,y=.18+j*.31,z=.84+.11*cos(j*5+i);
      L([x,y,-.94],[x,y,z],.202,.192,plank[i%4],7);
      L([x,y,z],[x,y,z+.015],.157,.154,cut,7);
    }
  }
  function crossing(){
    // Sediment and reeds trace the old culvert without moving the walk surface.
    for(const s of sign)for(let i=0;i<10;i++){
      const x=s*(2.31+i*.44),z=.32*sin(i*.87+s);
      for(const edge of sign){
        const v=z+edge*(1.13+.19*sin(i*13));
        O(x,H(x,v)+.035,v,.38,.149,.324,i%3?stone[i%5]:moss,[0,i,.1]);
        if(i%2)for(let j=0;j<4;j++){
          const y=H(x,v);
          L([x,y,v],[x+.15*sin(i+j),y+.44+.22*sin(j),v+.19*cos(j)],.032,.007,0x7e7442,4);
        }
      }
      const finish=(u,v)=>[u,H(u,v)+.046,v];
      quad(finish(x,z-1),finish(x+s*.47,z-1),finish(x+s*.47,z+1),finish(x,z+1),i%2?0x404a46:0x3d4946);
    }
    // Old stone causeway. Sample the existing walk surface on both banks.
    for(let i=0;i<14;i++){
      const z=(i-6.5)*.515;
      for(let j=0;j<5;j++){
        const x=(j-2)*.797,h=H(x,z);
        B(x,h-.073,z,.784,.23,.504,stone[(i*i+2*i*j+j*3)%5]);
      }
      for(const s of sign){
        const x=s*2.05,y=H(x,z),h=.45+.29*sin(i*PI/13);
        B(x,y+h*.5-.08,z,.43,h+.16,.515,stone[i%5]);B(x,y+h,z,.56,.17,.51,ash);
        if(i===1||i===12){B(x,y+.51,z,.61,1.21,.63,stone[2]);B(x,y+1.14,z,.76,.15,.76,ash);lamp(x,y+1.42,z)}
      }
    }
  }
  function crags(water){
    for(const s of sign)for(let i=0;i<5;i++){
      const x=s*(1.57+.73*sin(i)),z=.18+i*.52-2.13;
      const h=(water?6.1:3.85)-.41*i+.55*cos(i+2*s);
      O(x,h*.36,z,1.42,h*.79,1.24,stone[(i+3)%5],[.13,.6*i,.05*s],true);
      O(x,h*.96,z,1.22,.27,1.12,moss,[.17,.4*i,.17]);
    }
    for(const s of sign)for(let k=0;k<8;k++){
      const x=s*((water?2.14:1.9)+.39*sin(1.47*k+s)),y=k*(water ? .57 : .34),z=(water?1.05:.36)+.31*cos(k*2+s)-k*.097;
      O(x,y,z,.65+.16*cos(k),.76+.143*sin(k),.762,stone[k%5],[.15*sin(k),k*4,.34],true);
      if(k%2===1)O(x,y+.53,z+.2,.696,.18,.59,moss,[0,k,.1]);
      if(water)for(let j=0;j<3;j++){
        const r=.08*j*s;
        O(x-r,y+.64,z+.38,.14,.2+j*.094,.152,j===2?moss:0x444a34,[0,.5,-.45*j]);
      }
    }
    if(!water){
      O(0,2.86,.43,2.65,1.26,1.23,stone[0],[0,.21,.16],true);
      O(0,1.05,.79,1.65,1.56,.67,black,null,true);
      for(const s of sign)L([s*1.31,-.24,1.54],[s*1.11,2.24,1.54],.129,.142,oak);
      B(0,2.11,1.53,3.13,.27,.28,wood,[0,0,.044]);
      for(let i=0;i<7;i++)B((i-3)*.361,.8,1.62,.27,2.11,.12,plank[i%4],[0,0,.035*sin(i)]);
      for(const s of sign)L([s*1.16,.08,1.78],[-s*1.1,1.71,1.78],.108,.102,bark,4);
      return;
    }
    O(0,2.41,-1.36,2.21,3.97,1.55,stone[1],null,true);
    O(0,.063,1.48,2.12,.132,1.25,0x365565);
    for(let i=0;i<15;i++){
      const x=(i-7)*.119;
      const point=(u,j)=>[u*(.76+.36*j)+.081*sin(6*j),5.65-5.42*j,.4+1.35*Math.sqrt(j)+.05*cos(u*23)];
      for(let j=0;j<9;j++){
        const a=point(x,j/9),b=point(x+.119,j/9),c=point(x+.119,(j+1)/9),d=point(x,(j+1)/9);
        M.tri(a,b,c,0xffffff);M.tri(a,c,d,0xffffff);
      }
      const lip=u=>[u*.76,5.57,-.29];
      M.tri(lip(x),point(x,0),point(x+.119,0),0xffffff);
      M.tri(lip(x),point(x+.119,0),lip(x+.119),0xffffff);
      for(let j=0;j<3;j++)M.oval(x*1.28,.186+.088*sin(15*i),1.73+j*.196,.216,.135+.093*sin(i*3+j),.216,0xffffff);
    }
    for(let i=0;i<12;i++)O(1.99*cos(i*.52),.13,1.51+1.055*sin(i*.52),.44,.29,.414,stone[i%5]);
  }
  return {hall,silo,well,tent,crate,fire,barrels,stall,watch,wagon,ruin,stonework,cairn,vista,pile,crossing,crags};
}

// The roster stays in corrick_fill so maps, saves and quest targets retain their IDs.
export function corrickSite(def){
  const spec=(fn,walls=[],extra={})=>({draw:b=>fn(workshop(b)),shade:[def.w*.79,def.d*.79],walls,...extra});
  const building=(kind,h,rise)=>spec(a=>a.hall(def.w,def.d,h,rise,kind),[[0,0,def.w,def.d]]);
  switch(def.id){
    case 'farm_house':return building('home',3.1,1.96);
    case 'farm_barn':return building('barn',3.32,2.31);
    case 'farm_silo':return spec(a=>a.silo(),[[0,0,2.08,2.08]]);
    case 'farm_well':return spec(a=>a.well(),[[0,0,1.42,1.42]]);
    case 'thresh_tent':case 'mid_tent':return spec(a=>a.tent(def.id==='mid_tent'));
    case 'thresh_crates':return spec(a=>{a.crate(-.4,-.08,0,.94);a.crate(.466,-.04,.14,.71);a.crate(-.34,.86,0,.594)});
    case 'thresh_fire':case 'mid_fire':return spec(a=>a.fire(),[],{animate:(m,t)=>{m.scale.y=.94+.08*sin(12*t)+.05*sin(19*t);m.rotation.y=t*.54}});
    // The Salt-Post inn already occupies the source pin. Set the guard's gallery on the east flank.
    case 'salt_post':return spec(a=>a.watch(false),[[0,0,1.27,1.27]],{x:-312.46,z:937.65,shade:[1.74,1.62]});
    case 'salt_stall':return spec(a=>a.stall(),[[0,.29,2.57,.8]],{yaw:1.22});
    case 'salt_barrels':return spec(a=>a.barrels());
    case 'estate_cave':return spec(a=>a.crags(false),[[0,0,4.41,3.25]]);
    case 'estate_gate':return spec(a=>a.ruin(true),sign.map(s=>[s*1.69,0,1.09,1.52]),{shade:[3,1.69]});
    case 'estate_wall':return spec(a=>a.ruin(false),[[0,0,4.08,.81]]);
    case 'mid_wagon':return spec(a=>a.wagon(),[[0,0,1.74,2.99]]);
    case 'peat_racks':return spec(a=>a.pile(true),[[0,0,4.11,1.06]]);
    case 'peat_shed':return building('shed',2.21,1.19);
    case 'east_chapel':return building('chapel',3.86,2.24);
    case 'east_shrine':return spec(a=>a.stonework(true));
    case 'west_hut':return building('home',2.67,1.69);
    case 'west_woodpile':return spec(a=>a.pile(false));
    case 'east_vista':case 'sw_vista':case 'sw_ridge_vista':return spec(a=>a.vista());
    case 'nw_waterfall':return spec(a=>a.crags(true),[[0,-.72,4.73,2.29]],{flow:true});
    case 'nw_cairn':return spec(a=>a.cairn());
    case 'north_tower':return spec(a=>a.watch(true),[[0,0,2.55,2.55]]);
    case 'north_marker':return spec(a=>a.stonework(false));
    case 'north_bridge':return spec(a=>a.crossing(),sign.map(s=>[s*2.05,0,.48,7.21]));
    case 'se_mill':return building('mill',3.98,1.97);
  }
}

export function questProps(gfx){
  const grain=paint(gfx),scrap=paint(gfx);
  for(const s of sign){
    const x=s*.126,y=s===1 ? .16 : .245;
    grain.oval(x,y,0,.23,y+.076,.212,s===1?0xa37a45:0xc79e62,[.11,0,-s*.12],true);
    grain.beam([x,2*y-.025,0],[x,2*y+.13,0],.06,.118,flax,7);
    grain.beam([x,2*y+.024,0],[x,2*y+.074,0],.098,.091,bark,8);
    grain.box(x,y,.2,.067,y*1.5,.017,red,[.01,0,-s*.12]);
  }
  for(let i=0;i<5;i++){
    const a=i*.85;
    scrap.box(.064*cos(a),.065+i*.061,0,.77-.026*i,.104,.169,i%2?0x615454:0x565663,[.02,a,.07]);
    scrap.box(.064*cos(a),.12+i*.061,0,.72-.026*i,.011,.146,i%2?0x997159:0x9da1a2,[.02,a,.07]);
  }
  scrap.beam([-.09,.334,0],[.11,.334,.067],.138,.138,iron,8);
  scrap.beam([.11,.334,.067],[.13,.334,.073],.094,.093,brass,8);
  const beacon=paint(gfx);
  for(const s of sign)for(const t of sign)beacon.beam([0,t*.16,0],[s*.107,0,0],.018,.018,0xffce6d,4);
  const mark=beacon.mesh(gfx.basic(0xffda8a)),models=[grain.mesh(),scrap.mesh()];
  return id=>{
    const i=id==='farm_grain'?0:1;
    const m=models[i].clone(),diamond=mark.clone();
    diamond.position.y=i ? .81 : .99;
    m.add(diamond);
    return m;
  };
}
