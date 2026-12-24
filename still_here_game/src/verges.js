// Border plants are keyed to the original static mesh. They never enter the
// collision list. Weak references release the samples when a chunk unloads.
import * as T from 'three';
const outlines=new WeakMap(), v=new T.Vector3();
const match=/^(parish_(house|inn|mill|forge|rail|stall)|rock_boulder|ph_moss|climbable_rock|ruin_|poi_speaking|stairs_stone)/;
function border(o,height){
  const points=[], {x,z}=o.position, angle=o.rotation.y;
  if(o.name.startsWith('parish_')){
    const inn=o.name.startsWith('parish_inn'), rail=o.name==='parish_rail';
    const [w,d]=inn?[2.55,2.3]:rail?[1.72,.12]:o.name==='parish_forge'?[2.89,2.37]:
      o.name==='parish_mill'?[2.3,2.3]:o.name.startsWith('parish_stall')?[1.47,.83]:[2.23,1.95];
    const c=Math.cos(angle)*o.scale.x,s=Math.sin(angle)*o.scale.x;
    function mark(u,v){
      points.push([x+u*c+v*s,z+v*c-u*s,rail?0:1]);
    }
    for(const sign of [-1,1]){
      for(let i=-3;i<=3;i++){
        if(rail && sign===-1)continue;
        if(sign<0||Math.abs(i)>1)mark(i*w/3,sign*(d+.17));
      }
      if(!rail)for(let i=-2;i<=2;i++)mark(sign*(w+.16),i*d/3);
    }
  } else {
    // Sample actual low vertices in angular sectors. A footprint based on
    // the asset origin alone can miss the base of a tilted ruin by metres.
    const rim=new Array(28), distance=new Float32Array(rim.length);
    o.updateWorldMatrix(true,true);
    o.traverse(m=>{
      if(!m.isMesh||!m.geometry.attributes.position)return;
      const p=m.geometry.attributes.position,step=Math.max(1,Math.floor(p.count/640));
      for(let i=0;i<p.count;i+=step){
        v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
        const u=v.x-x,w=v.z-z,len=Math.hypot(u,w);
        if(len<.15||len>16||Math.abs(v.y-o.position.y)>3.5)continue;
        const j=Math.floor((Math.atan2(w,u)+Math.PI)*rim.length/(2*Math.PI))%rim.length;
        if(distance[j]>=len||Math.abs(v.y-height(v.x,v.z))>.72)continue;
        rim[j]=[v.x+u*.12/len,v.z+w*.12/len,2];
        distance[j]=len;
      }
    });
    for(const q of rim)if(q)points.push(q);
  }
  return points;
}
export function edges(chunks,x,z,height,pitch,range=21){
  const samples=[];
  for(const ch of chunks.values()){
    if(Math.abs(ch.cx*pitch-x)>pitch*.5+range+17 || Math.abs(ch.cz*pitch-z)>pitch*.5+range+17)continue;
    for(const o of ch.group.children){
      if(!match.test(o.name)||(o.position.x-x)**2+(o.position.z-z)**2>(range+17)**2)continue;
      let list=outlines.get(o);
      if(!list){list=border(o,height);outlines.set(o,list);}
      for(const point of list)if((point[0]-x)**2+(point[1]-z)**2<range**2)samples.push(point);
    }
  }
  return samples;
}
