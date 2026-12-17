// Still Here creator v2: our own procedural groom (hair, beards, ears), modelled at runtime against Burden's head.
// Shells are raycast onto the real head mesh, take the head's skin weights and morph deltas, so they cannot float off.
// Long locks / braids are draped in the creator's A (bind) pose (gravity + collision against head, gear and hammer), then un-skinned.
import {THREE,addOutline} from './burden_common_v2.js?v=4b';
const V=THREE.Vector3, D2R=Math.PI/180;
const sst=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
function lerpTable(tab,x){ if(x<=tab[0][0]) return tab[0][1]; for(let i=1;i<tab.length;i++){ if(x<=tab[i][0]){ const [a,va]=tab[i-1],[b,vb]=tab[i]; return va+(vb-va)*(x-a)/(b-a);} } return tab[tab.length-1][1]; }
function hash(n){ const s=Math.sin(n*127.1+311.7)*43758.5453; return s-Math.floor(s); }

export class Groom{
  constructor(b){
    this.b=b; const head=b.meshes.Head; this.head=head; const g=head.geometry;
    const flat=a=>{ const o=new Float32Array(a.count*3); for(let i=0;i<a.count;i++){ o[i*3]=a.getX(i); o[i*3+1]=a.getY(i); o[i*3+2]=a.getZ(i); } return o; };
    this.P=flat(g.attributes.position); this.I=g.index.array; this.SI=g.attributes.skinIndex; this.SW=g.attributes.skinWeight;
    this.morph=(g.morphAttributes.position||[]).map(m=>({array:flat(m),itemSize:3})); this.C=new V(0,1.78,0.055);
    const bones=head.skeleton.bones; const bi=n=>bones.findIndex(x=>x.name===n);
    this.iHead=bi('head'); this.iSpine=bi('spine_03'); this.iNeck=bi('neck_01');
    this._welded(); this._tris(); this.cache={}; this.capCache={};
  }
  _welded(){ // smooth normals across UV seams
    const P=this.P,I=this.I,n=P.length/3,N=new Float32Array(n*3),key=new Map(),grp=new Int32Array(n);
    for(let i=0;i<n;i++){ const k=Math.round(P[i*3]*2e4)+','+Math.round(P[i*3+1]*2e4)+','+Math.round(P[i*3+2]*2e4); if(!key.has(k)) key.set(k,key.size); grp[i]=key.get(k); }
    const acc=new Float32Array(key.size*3); const a=new V(),b=new V(),c=new V();
    for(let t=0;t<I.length;t+=3){ a.fromArray(P,I[t]*3); b.fromArray(P,I[t+1]*3); c.fromArray(P,I[t+2]*3); const f=b.sub(a).cross(c.sub(a)); for(let k=0;k<3;k++){ const gi=grp[I[t+k]]*3; acc[gi]+=f.x; acc[gi+1]+=f.y; acc[gi+2]+=f.z; } }
    for(let i=0;i<n;i++){ const gi=grp[i]*3; const v=new V(acc[gi],acc[gi+1],acc[gi+2]).normalize(); N[i*3]=v.x; N[i*3+1]=v.y; N[i*3+2]=v.z; }
    this.N=N;
  }
  _tris(){ const P=this.P,I=this.I,C=this.C,T=I.length/3; this.cd=new Float32Array(T*3); this.ct=new Float32Array(T);
    const v=new V(),cen=new V();
    for(let t=0;t<T;t++){ cen.set(0,0,0); for(let k=0;k<3;k++){ v.fromArray(P,I[t*3+k]*3); cen.add(v);} cen.multiplyScalar(1/3).sub(C).normalize();
      let mc=1; for(let k=0;k<3;k++){ v.fromArray(P,I[t*3+k]*3).sub(C).normalize(); mc=Math.min(mc,v.dot(cen)); }
      this.cd[t*3]=cen.x; this.cd[t*3+1]=cen.y; this.cd[t*3+2]=cen.z; this.ct[t]=Math.cos(Math.min(Math.PI,Math.acos(Math.max(-1,Math.min(1,mc)))+0.02)); } }
  // farthest hit of a ray from the head centre: the outer skin surface in that direction
  cast(dx,dy,dz){ const P=this.P,I=this.I,C=this.C,cd=this.cd,ct=this.ct,T=ct.length; let best=-1,bt=0,bu=0,bv=0;
    const ox=C.x,oy=C.y,oz=C.z;
    for(let t=0;t<T;t++){ if(dx*cd[t*3]+dy*cd[t*3+1]+dz*cd[t*3+2]<ct[t]) continue;
      const i0=I[t*3]*3,i1=I[t*3+1]*3,i2=I[t*3+2]*3; const ax=P[i0],ay=P[i0+1],az=P[i0+2];
      const e1x=P[i1]-ax,e1y=P[i1+1]-ay,e1z=P[i1+2]-az,e2x=P[i2]-ax,e2y=P[i2+1]-ay,e2z=P[i2+2]-az;
      const hx=dy*e2z-dz*e2y,hy=dz*e2x-dx*e2z,hz=dx*e2y-dy*e2x; const a=e1x*hx+e1y*hy+e1z*hz; if(Math.abs(a)<1e-12) continue; const f=1/a;
      const sx=ox-ax,sy=oy-ay,sz=oz-az; const u=f*(sx*hx+sy*hy+sz*hz); if(u<0||u>1) continue;
      const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x; const v=f*(dx*qx+dy*qy+dz*qz); if(v<0||u+v>1) continue;
      const tt=f*(e2x*qx+e2y*qy+e2z*qz); if(tt>bt){ bt=tt; best=t; bu=u; bv=v; } }
    return best<0?null:{r:bt,tri:best,u:bu,v:bv}; }
  attrs(h){ // interpolated normal, skin of dominant vertex, morph deltas
    const I=this.I,t=h.tri,w=[1-h.u-h.v,h.u,h.v],ids=[I[t*3],I[t*3+1],I[t*3+2]]; const n=new V();
    for(let k=0;k<3;k++) n.x+=this.N[ids[k]*3]*w[k], n.y+=this.N[ids[k]*3+1]*w[k], n.z+=this.N[ids[k]*3+2]*w[k];
    n.normalize(); let dom=0; if(w[1]>w[dom]) dom=1; if(w[2]>w[dom]) dom=2; const vi=ids[dom];
    const si=[this.SI.getX(vi),this.SI.getY(vi),this.SI.getZ(vi),this.SI.getW(vi)], sw=[this.SW.getX(vi),this.SW.getY(vi),this.SW.getZ(vi),this.SW.getW(vi)];
    const md=this.morph.map(m=>{ const a=m.array,s=m.itemSize; let x=0,y=0,z=0; for(let k=0;k<3;k++){ x+=a[ids[k]*s]*w[k]; y+=a[ids[k]*s+1]*w[k]; z+=a[ids[k]*s+2]*w[k]; } return [x,y,z]; });
    return {n,si,sw,md}; }

  // ---------- pose data (bind / A pose, yaw 0): needed to drape locks around gear/hammer ----------
  preparePose(){
    const b=this.b, root=b.root; const yaw=root.rotation.y; root.rotation.y=0; b.skeleton.pose(); root.updateMatrixWorld(true); // creator A pose = bind pose
    const head=this.head, bones=head.skeleton.bones, inv=head.skeleton.boneInverses;
    const BM=i=>new THREE.Matrix4().multiplyMatrices(bones[i].matrixWorld,inv[i]);
    this.Mw=head.matrixWorld.clone(); this.bind=head.bindMatrix.clone(); this.bindInv=head.bindMatrixInverse.clone();
    this.BH=BM(this.iHead); this.BS=BM(this.iSpine); this.BN=BM(this.iNeck);
    this.Hm=this.full(this.BH); this.HmInv=this.Hm.clone().invert();
    // surface samples of the posed gear (and hammer) with face normals, hashed in 2.5 cm cells
    const cells=new Map(), cs=0.025; this.cells=cells; this.cs=cs; const tmp=new V();
    const skip=new Set(['Head','Hair','Beard','Eyes']);
    for(const name in b.meshes){ if(skip.has(name)) continue; const m=b.meshes[name]; const g=m.geometry; const pa=g.attributes.position; const n=pa.count; const W=new Float32Array(n*3);
      for(let i=0;i<n;i++){ m.getVertexPosition(i,tmp); tmp.applyMatrix4(m.matrixWorld); W[i*3]=tmp.x; W[i*3+1]=tmp.y; W[i*3+2]=tmp.z; }
      const idx=g.index?g.index.array:null, T=idx?idx.length/3:n/3; const a=new V(),bb=new V(),c=new V(),e1=new V(),e2=new V(),nn=new V(),p=new V();
      for(let t=0;t<T;t++){ const i0=idx?idx[t*3]:t*3,i1=idx?idx[t*3+1]:t*3+1,i2=idx?idx[t*3+2]:t*3+2; a.fromArray(W,i0*3); bb.fromArray(W,i1*3); c.fromArray(W,i2*3);
        if(a.y<1.0&&bb.y<1.0&&c.y<1.0) continue;
        e1.subVectors(bb,a); e2.subVectors(c,a); nn.crossVectors(e1,e2); const area=nn.length()/2; if(area<1e-8) continue; nn.normalize();
        const k=Math.max(1,Math.ceil(Math.sqrt(area)/0.012));
        for(let i=0;i<=k;i++) for(let j=0;j<=k-i;j++){ const u=i/k,v=j/k; p.copy(a).addScaledVector(e1,u).addScaledVector(e2,v);
          const key=Math.floor(p.x/cs)+','+Math.floor(p.y/cs)+','+Math.floor(p.z/cs); let arr=cells.get(key); if(!arr){arr=[];cells.set(key,arr);} arr.push(p.x,p.y,p.z,nn.x,nn.y,nn.z); } }
    }
    // 2.5D body fields (back/front z per x,y and top y per x,z) for robust "stay outside the body" pushes
    const F={x0:-0.8,y0:0.8,z0:-0.5,s:0.02,nx:80,ny:65,nz:70}; F.back=new Float32Array(F.nx*F.ny).fill(9); F.front=new Float32Array(F.nx*F.ny).fill(-9); F.top=new Float32Array(F.nx*F.nz).fill(-9);
    for(const arr of cells.values()) for(let i=0;i<arr.length;i+=6){ const x=arr[i],y=arr[i+1],z=arr[i+2]; const ix=Math.floor((x-F.x0)/F.s),iy=Math.floor((y-F.y0)/F.s),iz=Math.floor((z-F.z0)/F.s);
      if(ix<0||ix>=F.nx) continue; if(iy>=0&&iy<F.ny){ const k=ix*F.ny+iy; if(z<F.back[k]) F.back[k]=z; if(z>F.front[k]) F.front[k]=z; } if(iz>=0&&iz<F.nz){ const k=ix*F.nz+iz; if(y>F.top[k]) F.top[k]=y; } }
    this.F=F;
    root.rotation.y=yaw; root.updateMatrixWorld(true);
  }
  collideField(p,clear){ const F=this.F; if(!F) return; const ix=Math.floor((p.x-F.x0)/F.s),iy=Math.floor((p.y-F.y0)/F.s),iz=Math.floor((p.z-F.z0)/F.s); if(ix<0||ix>=F.nx||iy<0||iy>=F.ny||iz<0||iz>=F.nz) return;
    // use the max over neighbouring bins so thin gaps between bins don't leak
    let bk=9,fr=-9,tp=-9; for(let dx=-1;dx<=1;dx++){ const jx=ix+dx; if(jx<0||jx>=F.nx) continue; for(let d=-1;d<=1;d++){ const jy=iy+d, jz=iz+d; if(jy>=0&&jy<F.ny){ bk=Math.min(bk,F.back[jx*F.ny+jy]); fr=Math.max(fr,F.front[jx*F.ny+jy]); } if(jz>=0&&jz<F.nz) tp=Math.max(tp,F.top[jx*F.nz+jz]); } }
    if(bk>8||tp<-8) return; if(!(p.z>bk-clear&&p.z<fr+clear&&p.y<tp+clear)) return;
    const dB=p.z-(bk-clear), dF=(fr+clear)-p.z, dT=(tp+clear)-p.y; const m=Math.min(dB,dF,dT);
    if(m===dB) p.z=bk-clear; else if(m===dT) p.y=tp+clear; else p.z=fr+clear; return true; }
  full(B){ return new THREE.Matrix4().multiplyMatrices(this.Mw,this.bindInv).multiply(B).multiply(this.bind); }
  // blended head/spine matrix (bind -> posed world) for a head weight
  blend(wh){ const M=new THREE.Matrix4(); const a=this.BH.elements,b=this.BS.elements,e=M.elements; for(let i=0;i<16;i++) e[i]=a[i]*wh+b[i]*(1-wh); return this.full(M); }
  collideBody(p,clear){
    const cs=this.cs; let any=false; for(let it=0;it<3;it++){ let moved=false; const cx=Math.floor(p.x/cs),cy=Math.floor(p.y/cs),cz=Math.floor(p.z/cs); let best=null,bd=1e9;
      for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++){ const arr=this.cells.get((cx+x)+','+(cy+y)+','+(cz+z)); if(!arr) continue;
        for(let i=0;i<arr.length;i+=6){ const dx=p.x-arr[i],dy=p.y-arr[i+1],dz=p.z-arr[i+2]; const d2=dx*dx+dy*dy+dz*dz; if(d2<bd){ bd=d2; best=i; best={arr,i}; } } }
      if(best){ const {arr,i}=best; const s=(p.x-arr[i])*arr[i+3]+(p.y-arr[i+1])*arr[i+4]+(p.z-arr[i+2])*arr[i+5]; const d=Math.sqrt(bd);
        if(d<clear*1.6 && s<clear && s>-0.06){ const k=clear-s; p.x+=arr[i+3]*k; p.y+=arr[i+4]*k; p.z+=arr[i+5]*k; moved=true; any=true; } }
      if(!moved) break; }
    return any; }
  // radial head surface + cap thickness at a bind-space point direction (for lock collision)
  headEnv(dir,capFn){ const h=this.cast(dir.x,dir.y,dir.z); if(!h) return null; return h.r+(capFn?Math.max(0,capFn(dir)):0); }

  // ---------- shells ----------
  // dirAt(i,j) -> unit dir (bind space from C). prof(dir,i,j) -> {h, shade}. Returns a skinned, morphing mesh.
  shell(rows,cols,dirAt,prof,o={}){
    const C=this.C, nV=(rows+1)*(cols+1); const pos=new Float32Array(nV*3),col=new Float32Array(nV*3),uv=new Float32Array(nV*2),si=new Uint16Array(nV*4),sw=new Float32Array(nV*4);
    const md=this.morph.map(()=>new Float32Array(nV*3)); const ok=new Uint8Array(nV),vis=new Uint8Array(nV); const R=new Float32Array(nV), H=[];
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++){ const k=i*(cols+1)+j; const d=dirAt(i,j); const h=this.cast(d.x,d.y,d.z); H[k]={d,h}; R[k]=h?h.r:0; ok[k]=h?1:0; }
    if(o.envelope){ // shrink-wrap: lift over gaps (ears) so the shell stays smooth
      for(let it=0;it<o.envelope;it++){ const R2=R.slice(); for(let i=1;i<rows;i++) for(let j=0;j<=cols;j++){ const k=i*(cols+1)+j; if(!ok[k]) continue; const jl=(j-1+cols)%cols,jr=(j+1)%cols; let s=0,c=0;
        for(const kk of [(i-1)*(cols+1)+j,(i+1)*(cols+1)+j,i*(cols+1)+jl,i*(cols+1)+jr]) if(ok[kk]){ s+=R[kk]; c++; } if(c) R2[k]=Math.max(R[k],s/c-0.0015); } R.set(R2); } }
    for(let k=0;k<nV;k++){ const {d,h}=H[k]; if(!h) continue; const i=Math.floor(k/(cols+1)),j=k%(cols+1); const a=this.attrs(h); const pr=prof(d,i,j);
      const vis_=pr.h>0.0002; vis[k]=vis_?1:0; const off=vis_?pr.h:-0.0045; const rr=R[k];
      const base=new V().copy(d).multiplyScalar(rr).add(C); const p=vis_? base.addScaledVector(o.normalOffset?a.n:d,off) : new V().copy(d).multiplyScalar(h.r).add(C).addScaledVector(a.n,off);
      if(pr.disp) p.add(pr.disp);
      pos[k*3]=p.x; pos[k*3+1]=p.y; pos[k*3+2]=p.z; const s=pr.shade==null?1:pr.shade; col[k*3]=col[k*3+1]=col[k*3+2]=s;
      uv[k*2]=j/cols*(o.uRep||8); uv[k*2+1]=i/rows*(o.vRep||1);
      for(let q=0;q<4;q++){ si[k*4+q]=a.si[q]; sw[k*4+q]=a.sw[q]; }
      a.md.forEach((m,mi)=>{ md[mi][k*3]=m[0]; md[mi][k*3+1]=m[1]; md[mi][k*3+2]=m[2]; }); }
    const idx=[]; for(let i=0;i<rows;i++) for(let j=0;j<cols;j++){ const a=i*(cols+1)+j,b=a+1,c=a+cols+1,d=c+1;
      if(ok[a]&&ok[b]&&ok[c]&&(vis[a]||vis[b]||vis[c])) o.flip?idx.push(a,b,c):idx.push(a,c,b);
      if(ok[b]&&ok[d]&&ok[c]&&(vis[b]||vis[d]||vis[c])) o.flip?idx.push(b,d,c):idx.push(b,c,d); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3)); g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4)); g.setIndex(idx);
    if(o.weldSeam){ /* seam columns 0 and cols share positions: average normals after compute */ }
    g.computeVertexNormals();
    if(o.weldSeam){ const n=g.attributes.normal; for(let i=0;i<=rows;i++){ const a=i*(cols+1),b=a+cols; const x=(n.getX(a)+n.getX(b)),y=(n.getY(a)+n.getY(b)),z=(n.getZ(a)+n.getZ(b)); const l=Math.hypot(x,y,z)||1; n.setXYZ(a,x/l,y/l,z/l); n.setXYZ(b,x/l,y/l,z/l);} }
    if(this.morph.length){ g.morphAttributes.position=md.map(a=>new THREE.BufferAttribute(a,3)); g.morphTargetsRelative=true; }
    return g;
  }
  // crown-pole grid for scalp caps (pole tilted back so the whorl sits on the crown)
  capDir(rows,cols,thMax){ const U=new V(0,1,-0.35).normalize(), F=new V(0,0,1).addScaledVector(U,-U.z).normalize(), Rr=new V().crossVectors(U,F);
    return (i,j)=>{ const th=i/rows*thMax, al=j/cols*Math.PI*2; return new V().copy(U).multiplyScalar(Math.cos(th)).addScaledVector(F,Math.sin(th)*Math.cos(al)).addScaledVector(Rr,Math.sin(th)*Math.sin(al)).normalize(); }; }
  static yawEl(d){ return [Math.atan2(d.x,d.z)/D2R, Math.asin(Math.max(-1,Math.min(1,d.y)))/D2R]; }

  // ---------- tubes: locks and braids draped in the idle pose ----------
  drape(anchorBind,dir0Bind,L,o){ // returns posed world points
    const step=0.011, n=Math.max(3,Math.ceil(L/step)); const pts=[]; const p=anchorBind.clone().applyMatrix4(this.Hm); const d=dir0Bind.clone().transformDirection(this.Hm);
    pts.push(p.clone()); const G=new V(0,-1,0); const hc=this.C.clone().applyMatrix4(this.Hm); const slide=o.slide?o.slide.clone():new V(p.x-hc.x,0,p.z-hc.z).normalize(); const q=new V(), prev=new V(); const clear=(o.thick||0.01)*0.55+0.006;
    for(let k=1;k<=n;k++){ prev.copy(p); const g=(o.grav==null?0.22:o.grav)*Math.min(1,k/(o.stiff||5)); d.addScaledVector(G,g); if(o.out) d.addScaledVector(o.out,o.outK||0); d.normalize(); p.addScaledVector(d,step);
      // head + cap collision in head-bind space
      q.copy(p).applyMatrix4(this.HmInv).sub(this.C); const len=q.length(); const dn=q.clone().divideScalar(len||1);
      if(dn.y>-0.55){ const env=this.headEnv(dn,o.capFn); if(env!=null){ const want=env+clear*0.8; if(len<want){ q.copy(dn).multiplyScalar(want).add(this.C).applyMatrix4(this.Hm); p.copy(q); } } }
      const hitB=this.collideBody(p,clear), hitF=this.collideField(p,clear);
      d.subVectors(p,prev).normalize(); if(hitB||hitF){ d.addScaledVector(slide,0.7).normalize(); } pts.push(p.clone()); }
    // smooth
    for(let it=0;it<2;it++) for(let k=1;k<pts.length-1;k++) pts[k].lerp(new V().addVectors(pts[k-1],pts[k+1]).multiplyScalar(0.5),0.5);
    return pts; }
  tube(pts,o,out){ // o: width, thick, tip, braid, lobes, flare, root
    const M=o.braid?10:8, n=pts.length; const rings=[]; const T=new V(),O=new V(),S=new V();
    const yHi=o.yHi||1.71, yLo=o.yLo||1.60;
    for(let k=0;k<n;k++){ const s=k/(n-1); const a=pts[Math.max(0,k-1)],b=pts[Math.min(n-1,k+1)]; T.subVectors(b,a).normalize();
      O.set(pts[k].x-0,0,pts[k].z-(o.axisZ==null?0.0:o.axisZ)); if(O.lengthSq()<1e-6) O.set(0,0,-1); O.normalize(); if(o.faceOut) O.copy(o.faceOut);
      S.crossVectors(T,O).normalize(); O.crossVectors(S,T).normalize();
      let w=o.width*(o.root==null?1:(o.root+(1-o.root)*sst(0,0.15,s)))*Math.pow(Math.max(0,1-s),o.tip||0.6); let th=o.thick*Math.pow(Math.max(0,1-s),(o.tip||0.6)*0.8);
      let cx=0; if(o.braid){ const ph=s*o.lobes*Math.PI*2; const lobe=0.72+0.28*Math.abs(Math.sin(ph)); w*=lobe; th*=0.8+0.2*Math.abs(Math.cos(ph)); cx=0.16*o.width*Math.sin(ph)*(1-s);
        if(s>o.tie-0.03&&s<o.tie+0.03){ w=o.width*0.55; th=o.thick*0.65; } if(s>o.tie+0.03){ const t2=(s-o.tie-0.03)/(1-o.tie-0.03); w=o.width*(0.55+0.5*Math.sin(Math.PI*Math.min(1,t2*1.2)))*(1-t2); th=o.thick*0.6*(1-t2)+0.001; cx=0; } }
      if(o.flare){ w*=1+o.flare*sst(0.5,1,s)*(1-s)*2.5; }
      const wh=1-sst(yLo,yHi,yHi+yLo-pts[k].y)*1; const whv=Math.min(1,Math.max(0,(pts[k].y-yLo)/(yHi-yLo)));
      const r=[]; const tw=(o.twist||0)*s;
      for(let m=0;m<M;m++){ const an=m/M*Math.PI*2+tw; const p=pts[k].clone().addScaledVector(S,Math.cos(an)*w*0.5+cx).addScaledVector(O,Math.sin(an)*Math.max(th,0.0006)*0.5 + (o.cup||0)*Math.cos(an)*Math.cos(an)*w*0.12); r.push(p); }
      rings.push({r,wh:o.headOnly?1:whv}); }
    // un-skin each ring with its blended matrix
    const base=out.pos.length/3; const anchorMd=o.md||null;
    rings.forEach((rg,k)=>{ const Minv=this.blend(rg.wh).invert(); rg.r.forEach((p,m)=>{ p.applyMatrix4(Minv); out.pos.push(p.x,p.y,p.z);
      const sh=(o.shade||1)*(0.62+0.38*Math.max(0,Math.sin(m/M*Math.PI*2)))*(0.8+0.2*(k/(n-1))); out.col.push(sh,sh,sh); out.uv.push(m/M,k/(n-1)*(o.vRep||3));
      out.si.push(this.iHead,this.iSpine,0,0); out.sw.push(rg.wh,1-rg.wh,0,0); if(out.md) out.md.forEach((arr,mi)=>{ const d=anchorMd?anchorMd[mi]:[0,0,0]; arr.push(d[0]*rg.wh,d[1]*rg.wh,d[2]*rg.wh); }); }); });
    for(let k=0;k<n-1;k++) for(let m=0;m<M;m++){ const a=base+k*M+m,b=base+k*M+(m+1)%M,c=a+M,d=b+M; out.idx.push(a,c,b,b,c,d); }
    // caps
    const c0=out.pos.length/3; const p0=new V(); rings[0].r.forEach(p=>p0.add(p)); p0.divideScalar(M); out.pos.push(p0.x,p0.y,p0.z); out.col.push(0.5,0.5,0.5); out.uv.push(0.5,0); out.si.push(this.iHead,this.iSpine,0,0); out.sw.push(rings[0].wh,1-rings[0].wh,0,0);
    if(out.md) out.md.forEach((arr,mi)=>{ const d=anchorMd?anchorMd[mi]:[0,0,0]; arr.push(d[0],d[1],d[2]); });
    for(let m=0;m<M;m++) out.idx.push(c0,base+m,base+(m+1)%M);
  }
  newBuf(){ return {pos:[],col:[],uv:[],si:[],sw:[],idx:[],md:this.morph.length?this.morph.map(()=>[]):null}; }
  bufGeo(B){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(B.pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(B.col,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(B.uv,2));
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(B.si,4)); g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(B.sw,4)); g.setIndex(B.idx); g.computeVertexNormals();
    if(B.md){ g.morphAttributes.position=B.md.map(a=>new THREE.Float32BufferAttribute(a,3)); g.morphTargetsRelative=true; } return g; }
  // bind-space point on the cap surface at (yaw, elevation) degrees
  scalp(yaw,el,lift,capFn){ const d=new V(Math.cos(el*D2R)*Math.sin(yaw*D2R),Math.sin(el*D2R),Math.cos(el*D2R)*Math.cos(yaw*D2R)); const h=this.cast(d.x,d.y,d.z); const r=(h?h.r:0.09)+(capFn?Math.max(0,capFn(d)):0)+(lift||0);
    return {p:d.clone().multiplyScalar(r).add(this.C),d,md:h?this.attrs(h).md:null}; }
  // ellipsoid blob (bun / knot), bind space, head-rigid
  blob(center,radii,grooves,B,shade,seed){ const R=14,Cn=20; const base=B.pos.length/3;
    for(let i=0;i<=R;i++){ const th=i/R*Math.PI; for(let j=0;j<=Cn;j++){ const ph=j/Cn*Math.PI*2; const g=1-0.12*Math.pow(0.5+0.5*Math.cos(ph*grooves+th*3+seed),2);
      const x=Math.sin(th)*Math.cos(ph)*radii.x*g, y=Math.cos(th)*radii.y*g, z=Math.sin(th)*Math.sin(ph)*radii.z*g; B.pos.push(center.x+x,center.y+y,center.z+z);
      const sh=shade*(0.65+0.35*g); B.col.push(sh,sh,sh); B.uv.push(j/Cn*3,i/R); B.si.push(this.iHead,0,0,0); B.sw.push(1,0,0,0); if(B.md) B.md.forEach(a=>a.push(0,0,0)); } }
    for(let i=0;i<R;i++) for(let j=0;j<Cn;j++){ const a=base+i*(Cn+1)+j,b=a+1,c=a+Cn+1,d=c+1; B.idx.push(a,b,c,b,d,c); } }
  ring(center,axis,rad,tube,B){ const n=16,m=6,base=B.pos.length/3; const ax=axis.clone().normalize(); const u=new V(1,0,0); if(Math.abs(ax.x)>0.9) u.set(0,1,0); u.crossVectors(ax,u).normalize(); const w=new V().crossVectors(ax,u);
    for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2; const c=new V().copy(u).multiplyScalar(Math.cos(a)*rad).addScaledVector(w,Math.sin(a)*rad); const cn=c.clone().normalize();
      for(let j=0;j<=m;j++){ const b=j/m*Math.PI*2; const p=center.clone().add(c).addScaledVector(cn,Math.cos(b)*tube).addScaledVector(ax,Math.sin(b)*tube); B.pos.push(p.x,p.y,p.z); B.col.push(0.22,0.17,0.12); B.uv.push(i/n,j/m); B.si.push(this.iHead,0,0,0); B.sw.push(1,0,0,0); if(B.md) B.md.forEach(a=>a.push(0,0,0)); } }
    for(let i=0;i<n;i++) for(let j=0;j<m;j++){ const a=base+i*(m+1)+j,b=a+1,c=a+m+1,d=c+1; B.idx.push(a,c,b,b,c,d); } }

  makeMesh(g,mat,outlineW,morph=true){ const head=this.head; const m=new THREE.SkinnedMesh(g,mat); m.frustumCulled=false; m.castShadow=true; m.receiveShadow=true;
    if(morph&&g.morphAttributes.position){ m.morphTargetInfluences=head.morphTargetInfluences; m.morphTargetDictionary=head.morphTargetDictionary; }
    head.parent.add(m); m.bind(head.skeleton,head.bindMatrix); const grp={meshes:[m],dispose(){ for(const x of this.meshes){ x.parent&&x.parent.remove(x); } }, set visible(v){ for(const x of this.meshes) x.visible=v; } };
    if(outlineW){ const h=addOutline(m,outlineW); grp.meshes.push(h); } return grp; }
}
