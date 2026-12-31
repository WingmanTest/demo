// Tareth's Sixfold Ward Chain. Measured in metres, with the held end at the origin.
// Use a single vertex-colour material per mesh. Share geometry between repeated views.
import * as T from 'three';

export function wardChainGeometry({ closeUp = false } = {}) {
  const xyz = [], colors = [], indices = [];
  const tau = Math.PI * 2, v = new T.Vector3();
  const iron = new T.Color(0x646261), bronze = new T.Color(0x966438);
  let seed = 43;
  const noise = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296) - .5;

  // Sweep a bevelled cross-section around an oval. Each profile step includes
  // a brightness factor so the rims still read under the world's diffuse lights.
  function link(origin, euler, a, b, profile, steps, tint, gap = 0) {
    const start = xyz.length / 3, count = profile.length;
    const rotation = new T.Quaternion().setFromEuler(euler);
    for (let i = 0; i <= steps; i++) {
      const angle = gap / 2 + (tau - gap) * i / steps;
      const c = Math.cos(angle), s = Math.sin(angle);
      const normal = Math.hypot(b * c, a * s);
      const stamped = tint === bronze && closeUp && i % 6 === 3;
      const wear = 1 + noise() * .46;
      const dent = noise() * .00047;
      for (let j = 0; j < count; j++) {
        const [radius, depth, value] = profile[j];
        const dr = radius + dent;
        const inset = stamped && j === 6;
        const faceWear = tint === bronze && closeUp && j >= 5 && j <= 7;
        const rough = faceWear ? noise()*.00041 : 0;
        v.set(a*c + dr*b*c/normal, b*s + dr*a*s/normal, depth + rough - (inset ? .00066 : 0));
        v.applyQuaternion(rotation).add(origin);
        xyz.push(v.x, v.y, v.z);
        const tone = value * wear * (1 + noise() * .35) * (inset ? .22 : 1);
        colors.push(tint.r*tone, tint.g*tone, tint.b*tone);
        if (i === steps) continue;
        const x = start + i*count + j, y = start + i*count + (j+1)%count;
        indices.push(x, x+count, y, y, x+count, y+count);
      }
    }
    if (gap) {
      for (let k = 1; k < count-1; k++) {
        const end = start + steps*count;
        indices.push(start,start+k,start+k+1,end,end+k+1,end+k);
      }
    } else {
      // Weld the closing seam including its hammered finish.
      for (const buffer of [xyz,colors]) buffer.copyWithin(start*3 + steps*count*3, start*3, (start+count)*3);
    }
  }

  const wire = Array.from({length:closeUp ? 8 : 4}, (_, i) => {
    const angle = tau*i/(closeUp ? 8 : 4);
    return [.00145*Math.cos(angle), .00145*Math.sin(angle), .89 + .32*Math.sin(angle)];
  });
  const face = closeUp ? [
    [.0039, -.0016, .57], [.0039, .0014, .84], [.0031, .0023, 1.79],
    [.00255,.0023,1.14], [.00215,.0019,.25], [.00172,.00223,.86],
    [0,.00223,1.08], [-.00172,.00223,1.04], [-.00215,.0019,.24], [-.00255,.0023,1.12],
    [-.0031,.0023,1.6], [-.0039,.0014,.69], [-.0039,-.0016,.37],
    [-.0031,-.00225,.83], [.0031,-.00225,1.12]
  ] : [[.0039,-.002,.62],[.0039,.0015,.81],[.0027,.0023,1.55],
       [-.0027,.0023,1.1],[-.0039,.0015,.48],[-.0039,-.002,.54]];

  // Each ring hangs from its own jump link. The broken end trails below
  // the sixth ring. Use the same rest lengths at both levels of detail.
  for (let i=0;i<32;i++) {
    const y=-i*.0117;
    const p=new T.Vector3(0,y,0);
    link(p,new T.Euler(0,(i%2 ? -1 : 1)*.76,-Math.PI/2,'YXZ'),
      .0091,.0053,wire,closeUp?16:8,iron,i===31?1.22:0);
    if (i%5!==4)continue;
    const side=(i%2===0?1:-1);
    const yaw=side*(.32+.17*Math.cos(i));
    const hanger=new T.Vector3(side*.0055,y-.004,.003);
    link(hanger,new T.Euler(0,.92*side,.32*side),.0053,.009,wire,closeUp?12:6,iron);
    // Gravity pulls the ring below its eyelet, with a small offset to clear the spine.
    const ring=new T.Vector3(side*.010,y-.024,.012);
    link(ring,new T.Euler(.14,yaw,side*.09),.016,.0164,face,closeUp?48:12,bronze);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// Damped pendulum in world space. The pivot follows the fingers. Project the
// lower end back to a fixed length after every substep to prevent stretching.
export function suspendChain(gfx,parent){
  const metal=gfx.lambert(0xffffff,{vertexColors:true,flatShading:false});
  const plain=wardChainGeometry(),detail=wardChainGeometry({closeUp:true});
  const chain=new T.Mesh(plain,metal);
  chain.name='Sixfold Ward Chain';
  parent.add(chain);
  const down=new T.Vector3(0,-1,0),delta=new T.Vector3(),velocity=new T.Vector3();
  const tip=new T.Vector3(),pivot=new T.Vector3(),last=new T.Vector3(),dir=new T.Vector3();
  const inv=new T.Quaternion(),yaw=new T.Quaternion(),up=new T.Vector3(0,1,0);
  let initialized=false;
  function update(dt,point,twist=0,closeUp=false){
    chain.geometry=closeUp?detail:plain;
    chain.visible=!!point;
    if(!point){initialized=false;return;}
    parent.updateWorldMatrix(true,false);
    chain.position.copy(point);
    parent.worldToLocal(chain.position);
    const len=.226;
    if(!initialized||dt>.12||dt<=0||last.distanceToSquared(point)>.25){
      tip.copy(point).addScaledVector(down,len);velocity.set(0,0,0);
      initialized=true;
    }else{
      const count=Math.ceil(dt*120),step=dt/count;
      for(let i=1;i<=count;i++){
        pivot.lerpVectors(last,point,i/count);
        delta.copy(tip);
        velocity.y-=9.81*step;
        tip.addScaledVector(velocity,step);
        dir.subVectors(tip,pivot);
        // A large hand impulse should trail below the wrist rather than flip over it.
        dir.y=Math.min(dir.y,-.105);
        tip.copy(pivot).addScaledVector(dir.normalize(),len);
        velocity.subVectors(tip,delta).multiplyScalar(Math.exp(-3.8*step)/step);
      }
    }
    last.copy(point);
    dir.subVectors(tip,point).normalize();
    parent.getWorldQuaternion(inv).invert();
    dir.applyQuaternion(inv);
    chain.quaternion.setFromUnitVectors(down,dir).multiply(yaw.setFromAxisAngle(up,twist));
  }
  return {chain,update,dispose(){
    chain.removeFromParent();metal.dispose();plain.dispose();detail.dispose();
  }};
}
