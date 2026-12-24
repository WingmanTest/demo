// Local sun/moon map. Casters use the original, unbent town meshes even
// while the main camera is hiding a building to keep the player readable.
import * as T from 'three';

const size = 768, span = 32;
export const readShadow = `
  uniform highp sampler2DShadow hearthDepth;
  uniform float hearthActive;
  uniform mat4 hearthProjection;
  uniform vec3 hearthSun;
  float shelter(vec3 p, vec3 n) {
    if (hearthActive<.001) return 0.;
    float incidence=dot(n,hearthSun);
    vec3 at=p+n*(.046*sign(incidence));
    vec3 q=(hearthProjection*vec4(at,1.)).xyz*.5+.5;
    float edge=max(max(abs(q.x-.5),abs(q.y-.5)),abs(q.z-.5));
    if(edge>=.497) return 0.;
    q.z-=.00082;
    const float stepUV=.78/${size}.;
    float visible=texture(hearthDepth,q+vec3( stepUV, stepUV,0.))
                 +texture(hearthDepth,q+vec3(-stepUV, stepUV,0.))
                 +texture(hearthDepth,q+vec3( stepUV,-stepUV,0.))
                 +texture(hearthDepth,q+vec3(-stepUV,-stepUV,0.));
    return (1.-visible*.25)*(1.-smoothstep(.38,.49,edge))*hearthActive;
  }
`;

export class HearthShade {
  constructor(gfx) {
    this.gfx=gfx;
    this.scene=new T.Scene();
    this.camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,76);
    const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
    depth.compareFunction=T.LessEqualCompare;
    depth.minFilter=depth.magFilter=T.LinearFilter;
    this.target=new T.WebGLRenderTarget(size,size,{depthTexture:depth, generateMipmaps:false});
    gfx.renderer.initRenderTarget(this.target);
    this.uniforms={
      hearthDepth:{value:depth}, hearthProjection:{value:new T.Matrix4()},
      hearthActive:{value:0}, hearthSun:{value:new T.Vector3()}
    };
    this.material=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
    this.sun=new T.Vector3();
    this.focus=new T.Vector3();
    this.lastX=this.lastZ=Infinity;
    this.refreshes=0;
    this.casters=new Map();
    this.transform=new T.Matrix4();
    gfx.renderer.domElement.addEventListener('webglcontextrestored',()=>{ this.lastX=Infinity; });
  }
  update(x,z,chunks,height,pitch) {
    const u=this.uniforms, r=this.gfx.renderer;
    this.sun.copy(this.gfx.lights.moon.position).normalize();
    const cx=4*Math.round(x/4), cz=4*Math.round(z/4);
    const moved=cx!==this.lastX || cz!==this.lastZ;
    if (!moved && (!this.scene.children.length || this.sun.distanceToSquared(u.hearthSun.value)<.00013)) return;
    if (moved) {
      this.lastX=cx;
      this.lastZ=cz;
      this.scene.clear();
      for (const group of this.casters.values()) group.count=0;
      this.focus.set(cx,height(cx,cz)+2.4,cz);
      for(const ch of chunks.values()) {
        if (Math.abs(ch.cx*pitch-cx)>pitch*.5+32 || Math.abs(ch.cz*pitch-cz)>pitch*.5+32) continue;
        for(const o of ch.group.children) {
          if(!o.isMesh || !o.name.startsWith('parish_') || o.name.startsWith('parish_fir')) continue;
          if((o.position.x-cx)**2+(o.position.z-cz)**2>32*32) continue;
          let group=this.casters.get(o.geometry);
          if(!group) {
            group=new T.InstancedMesh(o.geometry,this.material,16);
            group.count=0;
            this.casters.set(o.geometry,group);
          }
          if(group.count===group.instanceMatrix.count) {
            const old=group;
            group=new T.InstancedMesh(o.geometry,this.material,old.count*2);
            group.instanceMatrix.array.set(old.instanceMatrix.array);
            group.count=old.count;
            old.dispose();
            this.casters.set(o.geometry,group);
          }
          this.transform.compose(o.position,o.quaternion,o.scale);
          group.setMatrixAt(group.count++,this.transform);
        }
      }
      for(const group of this.casters.values()){
        if(!group.count) continue;
        group.instanceMatrix.needsUpdate=true;
        group.computeBoundingSphere();
        this.scene.add(group);
      }
    }
    u.hearthActive.value=0;
    if(!this.scene.children.length) return;
    const c=this.camera;
    c.position.copy(this.focus).addScaledVector(this.sun,38);
    c.lookAt(this.focus);
    c.updateMatrixWorld(true);
    // Snap the orthographic projection to a world texel. Panning by one
    // streaming cell cannot move the shadow edges across the same wall.
    const origin=new T.Vector3().applyMatrix4(c.matrixWorldInverse);
    const texel=span/size;
    c.projectionMatrix.elements[12]=2*(Math.round(origin.x/texel)*texel-origin.x)/span;
    c.projectionMatrix.elements[13]=2*(Math.round(origin.y/texel)*texel-origin.y)/span;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    u.hearthProjection.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    u.hearthSun.value.copy(this.sun);
    const saved=r.getRenderTarget();
    try {
      r.setRenderTarget(this.target);
      r.render(this.scene,c);
      this.refreshes++;
      this.lastDraws=r.info.render.calls;
      u.hearthActive.value=1;
    } finally {
      r.setRenderTarget(saved);
    }
  }
}
