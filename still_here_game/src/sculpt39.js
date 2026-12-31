// Build a single shared, painted surface per articulated joint. Coordinates
// in metres, +Z forward. Pigment, normals and patina use the world shader.
import * as T from 'three';
import {coat} from './finish22.js';
const {sin,cos,PI}=Math;
export function sculpture(material){
  const root=new T.Group(),parts=[];
  function joint(parent,name,x=0,y=0,z=0){
    const n=new T.Group();n.name=name;n.position.set(x,y,z);(parent||root).add(n);
    const pos=[],clr=[],idx=[],glints=[];
    function skin(color,m,rings){
      const base=pos.length/3,c=new T.Color(color);
      for(let i=0;i<rings.length;i++)for(let j=0;j<m;j++){
        const p=rings[i](2*PI*j/m);
        const shade=.88+.12*cos(j*2*PI/m)+.045*sin(18*p.x+22*p.z+36*p.y);
        pos.push(...p.toArray());clr.push(c.r*shade,c.g*shade,c.b*shade);
        if([0xffca58,0xff6327,0x85ffff,0xc3ff67,0xff78ab].includes(color))glints.push(pos.length/3-1);
        if(i){
          const a=base+(i-1)*m+j,b=base+(i-1)*m+(j+1)%m;
          idx.push(a,b,a+m,b,b+m,a+m);
        }
      }
    }
    n.oval=(color,x,y,z,w,h,d,rx=0,ry=0,rz=0,m=12)=>{
      const Q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),o=new T.Vector3(x,y,z);
      const rows=[],count=Math.ceil(m*.65);
      for(let i=0;i<=count;i++){
        const a=PI*(i/count-.5);
        rows.push(b=>new T.Vector3(w*cos(a)*cos(b),h*sin(a),-d*cos(a)*sin(b)).applyQuaternion(Q).add(o));
      }
      skin(color,m,rows);
    };
    // Tapered curved cross-sections with an optional elliptical second radius.
    n.pipe=(color,points,m=9)=>{
      const nodes=points.map(p=>new T.Vector3(...p)),rings=[];
      let normal;
      for(let i=0;i<nodes.length;i++){
        const t=nodes[Math.min(i+1,nodes.length-1)].clone().sub(nodes[Math.max(0,i-1)]).normalize();
        if(!normal)normal=Math.abs(t.x)<.86?new T.Vector3(1,0,0):new T.Vector3(0,0,1);
        const b=new T.Vector3().crossVectors(t,normal).normalize();
        normal=new T.Vector3().crossVectors(b,t).normalize();
        const r=points[i][3],v=normal.clone().multiplyScalar(r),u=b.multiplyScalar(points[i][4]??r);
        rings.push(a=>nodes[i].clone().addScaledVector(v,cos(a)).addScaledVector(u,sin(a)));
      }
      skin(color,m,[()=>nodes[0],...rings,()=>nodes.at(-1)]);
    };
    n.tip=(color,a,b,r,m=7)=>n.pipe(color,[[...a,r],[...b,.002]],m);
    parts.push(()=>{
      if(!pos.length)return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(clr,3));g.setIndex(idx);
      g.computeVertexNormals();coat(g,[.1,.76,0,0]);
      const f=g.attributes._surface;
      for(const i of glints)f.array[4*i+2]=240;
      const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;n.add(mesh);
    });
    return n;
  }
  return {joint,finish(){parts.forEach(f=>f());return root;}};
}
const shadow=0x292029,bone=0xe5c995;
export function beast({joint},bear){
  const coat=bear?0x624337:0x654336,ruff=bear?0x3a2b2b:0x39292b;
  const body=joint(null,'body',0,bear?.93:.69);
  body.pipe(coat,[[0,0,-.98,.08],[0,-.02,-.83,.33,.32],[0,-.07,-.56,.45,.47],[0,-.11,-.04,.41,.44],[0,.02,.36,.5,.55],[0,.03,.57,.45,.52],[0,.02,.8,.27,.34],[0,0,.94,.09]],16);
  body.oval(ruff,0,.14,.43,.48,.49,.48,.3);
  for(let i=0;i<14;i++){
    const z=.65-i*.098;
    body.tip(ruff,[0,.35,z],[0,.6+.14*cos(i*.23),z-.26],.105);
  }
  const head=joint(body,'head',0,.08,.76);
  head.oval(coat,0,0,.22,.365,.38,.41,.28);
  head.pipe(bear?0xa67d59:0x775441,[[0,0,.24,.28],[0,-.09,.43,.248,.215],[0,-.16,.64,.154,.133],[0,-.19,bear?.69:.83,.144,.11]]);
  head.oval(shadow,0,-.168,bear?.68:.84,.137,bear?.083:.12,.073);
  head.oval(ruff,0,-.29,.5,.167,.084,.21,.19);
  for(const s of [-1,1]){
    head.oval(shadow,s*.197,.059,.52,.088,.058,.06,0,s*.4,-s*.18,8);
    head.oval(0xffca58,s*.209,.06,.56,.036,.026,.035,0,0,0,8);
    head.oval(coat,s*.196,.131,.499,.134,.048,.079,0,0,s*.33,8);
    if(bear){
      head.oval(ruff,s*.24,.276,.14,.117,.137,.084);
      head.oval(0x936657,s*.24,.29,.18,.07,.078,.055);
      for(let i=0;i<5;i++)head.tip(ruff,[s*.25,.1-i*.057,.19],[s*.42,-.05-i*.073,.06],.091);
    }else{
      head.tip(ruff,[s*.18,.22,.19],[s*.41,.5,.1],.14);
      head.pipe(bone,[[s*.1,-.26,.52,.063],[s*.23,-.25,.65,.075],[s*.3,-.12,.71,.052],[s*.31,.08,.74,.003]]);
    }
    for(const f of [-1,1]){
      const x=.29*s,z=f*.54,H=bear?.93:.69;
      const leg=joint(body,'leg'+s+':'+f,x,-.08,z);
      leg.oval(coat,0,-.088,0,.193,.368,.237,-f*.12);
      const knee=joint(leg,'knee'+s+':'+f,0,-H*.42,-.044*f);
      knee.pipe(ruff,[[0,.11,0,.143],[0,-.06,-.03,.131],[0,.18-H*.58,.01,.088]]);
      knee.oval(shadow,0,.15-H*.58,.08,.123,.093,.171);
      if(bear)for(let t=-1;t<=1;t++)knee.tip(bone,[t*.061,-.38,.196],[t*.06,-.43,.304],.029);
    }
  }
  if(!bear)body.scale.set(.82,.82,.8);
}
export function bird({joint},heron){
  const ink=heron?0x2b4841:0x202034,blue=heron?0x7d9971:0x444966,
    gold=heron?0xc3ff67:0xffca58,white=heron?0xd8c89e:0x77798c;
  const b=joint(null,'body',0,heron?1.34:1.78);
  b.oval(ink,0,0,0,.272,.292,.545,-.18);
  b.oval(blue,0,.081,.085,.265,.234,.431,-.3);
  for(let i=-3;i<=3;i++)b.oval(ink,i*.061,.018,-.601,.083,.042,.414,.14,-i*.076,0,8);
  const neck=joint(b,'neck',0,.14,.27);
  if(heron)neck.pipe(white,[[0,0,0,.18],[0,.19,.16,.149],[0,.41,-.07,.126],[0,.62,-.07,.094],[0,.73,.19,.1]]);
  const head=joint(neck,'head',0,heron?.74:.13,heron?.22:.108);
  head.oval(ink,0,0,0,.201,.209,.241);
  head.pipe(heron?bone:0x5a5051,[[0,-.035,.139,.109,.088],[0,-.03,.265,.084,.085],[0,-.053,.38,.055,.063],[0,heron?-.071:-.146,heron?.89:.466,.004]]);
  for(const s of [-1,1]){
    head.oval(gold,s*.146,.047,.14,.041,.032,.043,0,0,0,8);
    head.tip(blue,[s*.08,.125,0],[s*.189,.24,-.285],.089);
    const arm=joint(b,'wing'+s,s*.145,.07,.09),hand=joint(arm,'pinion'+s,s*.538,.04,0);
    arm.oval(ink,s*.29,0,-.035,.392,.081,.321,0,0,0,10);
    for(let i=0;i<7;i++){
      const z=.143-.071*i;
      arm.oval(i%2?blue:ink,s*.309,.052,z-.13,.29,.042,.07,.05,s*.42,0,8);
      hand.pipe(i%2?ink:blue,[[0,.014,z,.023,.098],[s*.31,.019,z-i*.013,.038,.089],[s*(.57-i*.038),0,z-.095-i*.019,.027,.061],[s*(.75-i*.057),-.056,z-.16-i*.027,.004]],8);
      if(heron)hand.oval(gold,s*.27,.051,z-.013*i,.064,.017,.019,0,s*.38,0,7);
    }
    const leg=joint(b,'shin'+s,s*.108,-.14,-.082),l=heron?.94:.27;
    leg.pipe(heron?bone:shadow,[[0,0,0,.041],[0,-l*.47,-.084,.036],[0,-l,.023,.025]]);
    for(let t=-1;t<=1;t++)leg.tip(bone,[0,-l,0],[t*.074,-l-.049,.138],.023);
    if(heron){
      for(let i=0;i<5;i++){
        b.pipe(i%2?0xa89b59:0x51745a,[[s*.14,0,-.19,.04],[s*(.28+i*.05),.29,-.29,.033],[s*(.23+i*.101),.82-i*.1,-.51,.013]]);
        b.oval(gold,s*(.23+i*.101),.82-i*.1,-.51,.033,.073,.033);
      }
    }
  }
  if(heron)b.scale.setScalar(1.25);
}
// The kiln keeper and the last standard bearer share no creature meshes.
export function sentinel({joint},ash){
  const metal=ash?0x393249:0x553e36,trim=ash?0xc99b66:0xc17342,
    light=ash?0xff78ab:0xff6327,dark=ash?0x231b32:0x292028;
  const b=joint(null,'body',0,1.23);
  b.pipe(metal,[[0,-.42,0,.38,.31],[0,-.27,0,.45,.33],[0,.08,0,.35,.31],[0,.438,0,.68,.41],[0,.72,0,.69,.36],[0,.87,0,.29,.24]],12);
  if(!ash){
    // Scorched hide over the mail. The skirt and furnace grille travel with
    // the torso, so they cost no extra materials or animated parts.
    b.pipe(0x462924,[[0,-.75,.39,.53,.085],[0,-.32,.36,.46,.095],
      [0,.06,.33,.35,.076],[0,.48,.399,.40,.068],[0,.67,.36,.29,.055]],12);
    b.pipe(0x261f22,[[0,-.13,0,.46,.46],[0,.025,0,.43,.437]],12);
    for(const s of [-1,1]){
      b.pipe(0x8d5634,[[s*.26,.4,.43,.048],[s*.34,.71,.362,.056],[s*.39,.84,.14,.056]]);
      b.oval(0xe8ae59,s*.3,.571,.426,.061,.074,.029);
      b.pipe(0x985234,[[s*.465,-.735,.412,.025],[s*.335,-.22,.41,.023],[s*.29,-.01,.335,.02]]);
      for(let j=0;j<3;j++)b.oval(trim,s*(.165+.073*j),-.31,.45,.018,.018,.018,0,0,0,6);
    }
    b.oval(trim,0,-.05,.446,.124,.086,.033);
    b.oval(dark,0,.361,.446,.318,.269,.088);
    for(let j=-2;j<=2;j++){
      const h=.18-.021*j*j;
      b.oval(light,.092*j,.361,.528-.005*j*j,.033,h,.027,0,0,0,8);
      b.oval(0xffca58,.092*j,.354,.549-.005*j*j,.017,h*.49,.014,0,0,0,6);
    }
  }
  const head=joint(b,'head',0,.894,.073);
  head.oval(metal,0,.076,.036,.307,.348,.324);
  head.pipe(trim,[[0,.087,0,.31,.348],[0,.139,0,.326,.351],[0,.189,0,.312,.334]]);
  head.oval(dark,0,.006,.292,.248,.136,.108);
  for(const s of [-1,1]){
    head.oval(light,s*.101,.036,.398,.074,.027,.019,0,0,s*.16,8);
    if(!ash)head.pipe(trim,[[s*.216,.106,.019,.147],[s*.45,.234,.054,.124],[s*.56,.455,.16,.078],[s*.413,.66,.26,0]]);
    else for(let j=0;j<3;j++)head.tip(trim,[s*(.08+j*.083),.26,.14],[s*(.14+j*.127),.73-.063*j,.045],.089);
    b.oval(metal,s*.644,.624,0,.36,.281,.438,0,0,s*.23);
    b.oval(trim,s*.667,.567,0,.39,.129,.452,0,0,s*.23);
    const arm=joint(b,'arm'+s,s*.719,.546,0);
    arm.pipe(dark,[[0,0,0,.213],[s*.131,-.386,.129,.18],[s*.131,-.478,.183,.19]]);
    const hand=joint(arm,'hand'+s,s*.131,-.43,.17);
    hand.pipe(metal,[[0,0,0,.232],[0,-.132,.04,.296],[0,-.468,.147,.183]]);
    hand.oval(trim,0,-.416,.134,.224,.085,.219);
    hand.oval(dark,0,-.535,.19,.17,.19,.183);
    if(!ash){
      const foot=joint(b,'foot'+s,s*.34,-.298,0);
      foot.pipe(metal,[[0,0,0,.22],[0,-.4,0,.264],[0,-.77,.052,.26]]);
      foot.oval(dark,0,-.788,.129,.279,.15,.374);
      for(let j=0;j<3;j++)hand.oval(light,0,-.088-.072*j,.316,.155,.023,.023);
    }else{
      const cloth=joint(b,'flag'+s,s*.63,.661,-.208);
      for(let j=0;j<5;j++)cloth.pipe(j%2?0x732547:0x90384f,[
        [s*j*.07,0,0,.093,.054],[s*j*.116,-.64,-.309,.098,.038],[s*j*.17,-1.81+j*.14,-.54,.008]
      ]);
    }
    for(let j=0;j<3;j++)b.pipe(trim,[[0,.188+j*.11,.38,.031],[s*.326,.27+j*.11,.353,.044],[s*.555,.473+j*.105,.2,.018]]);
    if(s===-1){
      hand.pipe(trim,[[0,-.56,-.32,.052],[0,-.56,ash?.52:1.15,.052]]);
      if(ash){
        hand.pipe(0xcdd1dc,[[0,-.56,.39,.163,.055],[0,-.56,1.52,.081,.037],[0,-.56,1.93,.002]],4);
        hand.pipe(light,[[0,-.505,.49,.021],[0,-.52,1.48,.01]]);
        hand.pipe(trim,[[-.38,-.56,.5,.031],[0,-.56,.4,.11],[.38,-.56,.5,.031]]);
      }else{
        // Flared coal scoop, rolled sides and a worn cutting edge.
        hand.pipe(dark,[[0,-.56,.84,.082,.068],[0,-.626,1.12,.279,.081],
          [0,-.68,1.51,.356,.048],[0,-.66,1.73,.38,.026]],12);
        for(const d of [-1,1])hand.pipe(metal,[[d*.06,-.54,.9,.05,.09],
          [d*.24,-.53,1.14,.048,.143],[d*.327,-.571,1.5,.043,.126],[d*.35,-.66,1.725,.024,.031]]);
        hand.pipe(0xc29570,[[-.36,-.66,1.73,.028],[.36,-.66,1.73,.028]]);
        for(let j=0;j<8;j++)hand.oval(j%3?0x372c2c:light,.138*Math.sin(j*4),-.554,
          1.11+.059*j,.10,.076,.092,0,0,j,5);
      }
    }
  }
  if(ash){
    b.oval(trim,0,.449,.396,.203,.231,.074);
    b.oval(light,0,.449,.446,.134,.159,.06);
    for(let j=0;j<11;j++){
      const a=2*PI*j/11;
      b.pipe(j%2?metal:dark,[[.285*sin(a),-.25,.28*cos(a),.128],[.42*sin(a),-.67,.42*cos(a),.161],[.59*sin(a),-1.07+.12*sin(j*3),.54*cos(a),.01]]);
    }
    b.scale.set(.87,1,.9);
  }
}
export function winter({joint}){
  const b=joint(null,'body',0,1.96),ice=0x91c9e5,dark=0x2d4564;
  const h=joint(b,'head');
  h.oval(dark,0,0,0,.437,.36,.505);
  h.oval(0x537798,0,-.095,.38,.316,.222,.379);
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const a=j*.26;
      h.tip(ice,[s*.27,.1,.18-j*.095],[s*(.45+a*.47),1.02-.145*j,-.67],.125,5);
      h.tip(bone,[s*.22,-.12,.29+j*.08],[s*.21,-.276-.05*(j%2),.34+j*.08],.046);
    }
    h.oval(0x85ffff,s*.237,.066,.432,.092,.041,.074,0,0,s*.3);
    h.oval(ice,s*.242,.135,.431,.163,.044,.103,0,0,s*.37);
  }
  let prev=b;
  for(let i=0;i<12;i++){
    const r=.35-i*.023,t=joint(prev,'link'+i,0,i<6?-.27:-.03,i<6?-.073:-.26);
    t.oval(i%2?dark:0x40608a,0,-.089,0,r,r+.055,r);
    t.oval(ice,0,-.049,.024,r+.023,.095,r+.025);
    for(const s of [-1,1])t.tip(0x85ffff,[s*r*.76,0,0],[s*2*r,.27,-.14],r*.28,5);
    prev=t;
  }
}
export function depths({joint},crab){
  const metal=crab?0x843e2d:0x2f5763,trim=crab?0xd19054:0x6c9996,light=crab?0xff6327:0x85ffff;
  const b=joint(null,'body',0,crab?.89:1.04);
  b.oval(metal,0,0,0,.87,crab?.54:.86,.79);
  const h=joint(b,'head',0,.05,.51);
  h.oval(metal,0,0,.042,.6,.426,.42);
  for(const s of [-1,1]){
    h.oval(shadow,s*.272,.013,.39,.183,.151,.108);
    h.oval(light,s*.272,.018,.463,.096,.084,.081);
    for(let i=0;i<4;i++){
      const u=i/3,a=s*(.448+u*2.21);
      const leg=joint(b,'limb'+s+':'+i,sin(a)*.562,-.081,cos(a)*.551);
      leg.rotation.y=a;
      if(crab){
        leg.pipe(metal,[[0,0,0,.197],[0,.24,.46,.158],[0,.203,.69,.094]],7);
        const claw=joint(leg,'claw'+s+':'+i,0,.203,.67);
        claw.pipe(trim,[[0,0,0,.128],[0,-.23,.177,.112],[0,-1.037,.357,.004]],7);
        if(!i){
          claw.oval(metal,0,-.29,.38,.29,.35,.422);
          for(const d of [-1,1])claw.pipe(trim,[[d*.114,-.3,.52,.139],[d*.24,-.24,.76,.125],[d*.111,-.19,1.026,.008]]);
        }
      }else{
        let prev=leg;
        for(let j=0;j<3;j++){
          const jointName='curl'+s+':'+i+':'+j,r=.227-.046*j;
          const arm=joint(prev,jointName,0,j?-.267:0,j?.396:0);
          arm.pipe(metal,[[0,0,0,r],[0,-.195,.18,r-.014],[0,-.267,.41,j===2?.018:r-.03]]);
          arm.oval(j===1?light:trim,0,-.097,.246,r*.71,.054,.081);
          prev=arm;
        }
      }
      b.tip(trim,[s*.53,.33,.37-i*.19],[s*(.92+i*.04),.64,-i*.19],.137);
    }
    if(crab){
      b.pipe(0x312c34,[[s*.359,.24,-.184,.193],[s*.42,.931,-.37,.212]],8);
      b.oval(light,s*.42,.926,-.37,.174,.045,.177);
    }else b.pipe(trim,[[s*.29,.42,0,.167],[s*.54,.86,-.129,.093],[s*.367,1.22,-.11,.004]]);
  }
  for(let i=0;i<5;i++)h.oval(light,(i-2)*.111,-.155,.403,.022,.078,.046);
}
