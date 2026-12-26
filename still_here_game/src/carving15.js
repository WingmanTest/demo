// Batch rigid details into one geometry per moving part. No per-piece draw calls.
import * as T from 'three';
const Y=new T.Vector3(0,1,0),Q=new T.Quaternion(),v=new T.Vector3(),p=new T.Vector3();
const cube=new T.BoxGeometry(),facet=new T.IcosahedronGeometry(),shard=new T.OctahedronGeometry();
const post=new T.CylinderGeometry(1,1,1,8),point=new T.ConeGeometry(1,1,6);
export function carving(){
  const positions=[],colors=[],indices=[],color=new T.Color();
  function add(g,c,x,y,z,w,h,d,q){
    const a=g.attributes.position,base=positions.length/3;
    color.set(c);
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i);v.set(v.x*w,v.y*h,v.z*d).applyQuaternion(q);
      positions.push(v.x+x,v.y+y,v.z+z);
      colors.push(color.r,color.g,color.b);
    }
    if(g.index)for(const i of g.index.array)indices.push(base+i);
    else for(let i=0;i<a.count;i++)indices.push(base+i);
  }
  function solid(g){
    return (c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>add(g,c,x,y,z,w,h,d,Q.setFromEuler(new T.Euler(rx,ry,rz)));
  }
  function rod(c,a,b,r,taper=false){
    p.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=p.length();
    add(taper?point:post,c,(b[0]+a[0])/2,(b[1]+a[1])/2,(b[2]+a[2])/2,r,length,r,Q.setFromUnitVectors(Y,p.normalize()));
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  return {box:solid(cube),stone:solid(facet),gem:solid(shard),rod,finish};
}
