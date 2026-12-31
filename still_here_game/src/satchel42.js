// One static mesh. All leather, brass and the Aulder oak share the terrain shader.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function makeSatchel(gfx, at) {
  const parts = [];
  function add(shape, tone) {
    const color = new T.Color(tone);
    const rgb = new Float32Array(shape.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    shape.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(shape);
  }
  function box(x, y, z, w, h, d, tone) {
    add(new T.BoxGeometry(w, h, d).translate(x, y, z), tone);
  }
  const leather = 0x904623, piping = 0x42251c, brass = 0xf0b660;
  // Slightly slumped body with a rolled top, flap and two closures.
  box(0, .22, 0, .74, .42, .29, piping);
  box(0, .21, .04, .70, .35, .255, leather);
  box(0, .33, .10, .76, .22, .17, 0xb96531);
  box(0, .23, .19, .74, .025, .014, piping);
  add(new T.CylinderGeometry(.073, .073, .74, 8).rotateZ(Math.PI / 2).translate(0, .43, .08), leather);
  for (const x of [-.25, .25]) {
    box(x, .27, .197, .066, .43, .025, piping);
    box(x, .205, .214, .093, .076, .018, brass);
    box(x, .205, .226, .061, .041, .014, piping);
    box(x, .155, .227, .015, .12, .012, brass);
  }
  const loop = new T.CatmullRomCurve3([[-.34,.38,0],[-.19,.60,-.03],[.12,.62,-.04],[.34,.39,0]].map(p=>new T.Vector3(...p)));
  add(new T.TubeGeometry(loop, 10, .026, 5, false), piping);
  box(0, .313, .195, .026, .12, .016, brass);
  for (const [x,y,r] of [[-.071,.34,.045],[.071,.34,.045],[0,.386,.055],[0,.341,.051]]) {
    add(new T.CylinderGeometry(r,r,.016,7).rotateX(Math.PI/2).translate(x,y,.20), brass);
  }
  const mesh = new T.Mesh(mergeGeometries(parts), gfx.lambert(0xffffff, { vertexColors:true, emissive:0x321907 }));
  mesh.name = 'AulderSatchel';
  mesh.position.set(at.x, at.y + .025, at.z);
  mesh.rotation.set(-.43, -.26, -.07, 'YXZ');
  mesh.visible = false;
  gfx.scene.add(mesh);
  return mesh;
}
