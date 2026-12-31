import * as T from 'three';
import {surface} from './grain16.js?v=1';

export function batches(root,gfx) {
  // Bake into one mesh per independently visible part.
  return function batch(name, build, luminous = false) {
    const xyz = [], rgb = [], indices = [];
    function add(g, color, x, y, z, yaw = 0, roll = 0) {
      g.rotateZ(roll).rotateY(yaw).translate(x, y, z);
      const offset = xyz.length / 3, c = new T.Color(color);
      for (const n of g.attributes.position.array) xyz.push(n);
      for (let i=0; i<g.attributes.position.count; i++) rgb.push(c.r,c.g,c.b);
      for (const i of g.index.array) indices.push(i + offset);
      g.dispose();
    }
    const box = (c,x,y,z,w,h,d,yaw,roll) => add(new T.BoxGeometry(w,h,d),c,x,y,z,yaw,roll);
    const band = (c,x,y,z,a,b,h) => add(new T.CylinderGeometry(a,b,h,8),c,x,y,z);
    build(box,band,add);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = luminous ? gfx.basic(0xffffff,{vertexColors:true}) : gfx.lambert(0xffffff,{vertexColors:true});
    if (!luminous) {
      const before=mat.onBeforeCompile, key=mat.customProgramCacheKey();
      mat.customProgramCacheKey=()=>key+'-bellorn44';
      mat.onBeforeCompile=shader=>{
        before.call(mat,shader);
        shader.uniforms.patina44={value:surface()};
        shader.vertexShader='varying vec3 grain44;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n grain44=position;');
        shader.fragmentShader='uniform sampler2D patina44; varying vec3 grain44;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec2 uv44=vec2(grain44.x+.45*grain44.z,grain44.y+.63*grain44.z);
          vec2 p44=texture2D(patina44,uv44*vec2(.91,4.75)).rg;
          diffuseColor.rgb*=clamp(.23+p44.x*.99+p44.y*.58,.48,1.38);
        `);
      };
    }
    const mesh = new T.Mesh(geo,mat);
    mesh.name = name;
    mesh.raycast = () => {};
    root.add(mesh);
    return mesh;
  }
}

export function release(root) {
  root.removeFromParent();
  for (const obj of root.children) {
    obj.geometry.dispose();
    obj.material.dispose();
  }
  root.clear();
}
