// Renderer, scene, lights, world-bend material factory, sky and the faded backdrop pile.
import * as THREE from 'three';
import { CFG } from 'sh/config';

export const FOG_COL = new THREE.Color(0x253141);

export function createGfx(host, qs) {
  const C = CFG.camera;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
  const dprCap = qs.has('dpr') ? +qs.get('dpr') : CFG.world.maxDpr;
  const gfx = { renderer, dpr: Math.min(window.devicePixelRatio || 1, dprCap), dprMax: Math.min(window.devicePixelRatio || 1, dprCap) };
  renderer.setPixelRatio(gfx.dpr);
  renderer.setClearColor(FOG_COL, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FOG_COL, C.fogNear, C.fogFar);
  const camera = new THREE.PerspectiveCamera(C.fov, 1, 0.5, 400);
  scene.add(camera);
  Object.assign(gfx, { scene, camera });

  // ---- world bend (visual only): y -= k*(d-ds)^2 where d is the horizontal distance from the player ----
  const BU = { uPlayer: { value: new THREE.Vector2() }, uK: { value: C.k }, uDs: { value: C.ds } };
  gfx.BU = BU;
  // screen-door fade of props that sit between the camera and up to 4 tracked actors (player first)
  const FU = { uHoles: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uRes: { value: new THREE.Vector2(780, 1688) }, uMin: { value: CFG.fade.minAlpha }, uSlack: { value: CFG.fade.depthSlack } };
  gfx.FU = FU;
  const FADE_GLSL = [
    '{ vec2 nd = gl_FragCoord.xy / uRes * 2.0 - 1.0; float asp = uRes.x / uRes.y; float vis = 1.0;',
    ' for (int i = 0; i < 4; i++) { vec4 h = uHoles[i]; if (h.z > 0.0 && vFadeZ < h.w - uSlack) { vec2 q = (nd - h.xy) * vec2(asp, 1.0); float f = smoothstep(h.z * 0.55, h.z, length(q)); vis = min(vis, mix(uMin, 1.0, f)); } }',
    ' if (vis < 1.0) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (n > vis) discard; } }'
  ].join('\n');
  function bend(mat, fade) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uPlayer = BU.uPlayer; sh.uniforms.uK = BU.uK; sh.uniforms.uDs = BU.uDs;
      if (fade) {
        sh.uniforms.uHoles = FU.uHoles; sh.uniforms.uRes = FU.uRes; sh.uniforms.uMin = FU.uMin; sh.uniforms.uSlack = FU.uSlack;
        sh.fragmentShader = 'uniform vec4 uHoles[4]; uniform vec2 uRes; uniform float uMin; uniform float uSlack; varying float vFadeZ;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FADE_GLSL);
      }
      sh.vertexShader = 'uniform vec2 uPlayer; uniform float uK; uniform float uDs;\n' + (fade ? 'varying float vFadeZ;\n' : '') + sh.vertexShader.replace('#include <project_vertex>',
        'vec4 bw=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nbw=instanceMatrix*bw;\n#endif\nbw=modelMatrix*bw;\n' +
        'float bd=max(length(bw.xz-uPlayer)-uDs,0.0);\nbw.y-=uK*bd*bd;\nvec4 mvPosition=viewMatrix*bw;\n' + (fade ? 'vFadeZ=-mvPosition.z;\n' : '') + 'gl_Position=projectionMatrix*mvPosition;');
    };
    mat.customProgramCacheKey = () => (fade ? 'bendfade' : 'bend');
    return mat;
  }
  gfx.bend = bend;
  gfx.lambert = (color, o) => bend(new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, o || {})), false);
  gfx.lambertFade = (color, o) => bend(new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, o || {})), true);
  gfx.basic = (color, o) => bend(new THREE.MeshBasicMaterial(Object.assign({ color }, o || {})));
  gfx.bendDrop = (x, z) => { const d = Math.max(Math.hypot(x - BU.uPlayer.value.x, z - BU.uPlayer.value.y) - C.ds, 0); return C.k * d * d; };

  // ---- lights: moonlit, no shadow maps (blob shadows instead) ----
  const moon = new THREE.DirectionalLight(0xa9bff0, 2.6); moon.position.set(-5, 9, -6); scene.add(moon);
  const front = new THREE.DirectionalLight(0x6f7fae, 0.9); front.position.set(2, 5, 9); scene.add(front);
  scene.add(new THREE.HemisphereLight(0x5a6a8c, 0x2a241c, 1.8));
  const lamp = new THREE.PointLight(0xff9a50, 1.0, 9, 1.6); scene.add(lamp);
  gfx.lamp = lamp;

  // ---- sky (camera attached: gradient + stars) ----
  const skyU = { uY0: { value: 0.2 }, uHor: { value: FOG_COL.clone() }, uZen: { value: new THREE.Color(0x05070d) } };
  gfx.skyU = skyU;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: [
      'varying vec3 vD; uniform float uY0; uniform vec3 uHor; uniform vec3 uZen;',
      'float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }',
      'void main(){ vec3 d=normalize(vD); float y=d.y; float g=smoothstep(uY0-0.01,uY0+0.16,y);',
      ' vec3 col=mix(uHor,uZen,pow(g,0.8)); vec3 q=d*230.; vec3 id=floor(q); vec3 f=fract(q)-.5; float h=h31(id);',
      ' if(h>0.90){ vec3 o=(vec3(h31(id+7.1),h31(id+3.3),h31(id+9.7))-.5)*.6; float r=length(f-o); float b=smoothstep(.13,.0,r)*(0.35+0.65*fract(h*91.)); col+=vec3(.75,.82,1.)*b*g*1.2; }',
      ' gl_FragColor=vec4(col,1.0);',
      ' #include <tonemapping_fragment>',
      ' #include <colorspace_fragment>',
      '}'].join('\n')
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; camera.add(sky);

  // ---- backdrop: the faded far Waiting (level.backdrop_waiting_far). Screen-space silhouette, unfogged + unbent, at the far depth ----
  const bdU = { uBase: { value: 0.8 }, uTop: { value: 1.0 }, uGrow: { value: 1.0 }, uAspect: { value: 0.46 }, uOpacity: { value: 0.22 }, uTint: { value: new THREE.Color(0x2a3446) } };
  gfx.backdropU = bdU;
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, fog: false, uniforms: bdU,
    vertexShader: 'varying vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,1.0,1.0); }',
    fragmentShader: [
      'varying vec2 vN; uniform float uBase; uniform float uTop; uniform float uGrow; uniform float uAspect; uniform float uOpacity; uniform vec3 uTint;',
      'void main(){ float x=vN.x; float H=(uTop-uBase)*uGrow;',
      ' float p=0.62*exp(-pow((x-0.04)/0.78,2.)) + 0.30*exp(-pow((x+0.52)/0.26,2.)) + 0.24*exp(-pow((x-0.58)/0.24,2.)) + 0.10*exp(-pow((x-0.2)/0.12,2.));',
      ' float hh=H*min(1.0,p*1.05); float y=vN.y-uBase; if(y<0.0||hh<=0.0) discard;',
      ' float top=smoothstep(hh,hh-0.06*H-0.01,y); float baseFade=smoothstep(0.0,0.4*hh+0.001,y);',
      ' float a=uOpacity*top*baseFade; if(a<0.004) discard;',
      ' gl_FragColor=vec4(uTint,a);',
      ' #include <tonemapping_fragment>',
      ' #include <colorspace_fragment>',
      '}'].join('\n')
  }));
  bd.frustumCulled = false; bd.renderOrder = -9; scene.add(bd);
  gfx.backdrop = bd;

  gfx.setSize = (w, h) => { renderer.setPixelRatio(gfx.dpr); renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; const b = renderer.getDrawingBufferSize(new THREE.Vector2()); FU.uRes.value.copy(b); };
  return gfx;
}
