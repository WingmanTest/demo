import { treeline } from './homestead.js?v=23';
// Renderer, scene, lights, world-bend material factory, sky and the faded backdrop pile.
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { initWorldTex } from 'sh/world_tex';

export const FOG_COL = new THREE.Color(0x49496a);

export function createGfx(host, qs) {
  const C = CFG.camera;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
  initWorldTex(renderer);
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
  scene.fog = new THREE.Fog(FOG_COL, 12.6, 31);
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
      if(mat.isMeshLambertMaterial){
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
          float edgeInk=abs(dot(normal,normalize(vViewPosition)));
          float edgeWidth=.14+.028*sin(0.8*gl_FragCoord.y+.27*gl_FragCoord.x);
          outgoingLight*=mix(.19,1.,smoothstep(.025,edgeWidth,edgeInk));
          #ifdef USE_NORMALMAP
            outgoingLight+=vec3(.065,.092,.151)*pow(1.-edgeInk,2.)*smoothstep(.12,.68,edgeInk+.22);
          #endif
          #include <opaque_fragment>`);
      }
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
  const moon = new THREE.DirectionalLight(0xb6d5ff, 3.45); moon.position.set(-5, 9, -6); scene.add(moon);
  const front = new THREE.DirectionalLight(0x9189ba, 1.04); front.position.set(2, 5, 9); scene.add(front);
  const hemi = new THREE.HemisphereLight(0x9291b6, 0x64434c, 1.68); scene.add(hemi);
  gfx.lights = { moon, front, hemi };
  gfx.torchFactor = 1;
  // player torch (replaces the old faint warm lamp that hovered 3.2 m above him): warm PointLight + faint ground pool
  const T = CFG.torch;
  const torchOn = T.enabled && (!T.nightOnly || gfx.isNight !== false);   // no day/night cycle yet: always night
  const lamp = new THREE.PointLight(T.color, torchOn ? T.intensity : 0, T.distance, T.decay); lamp.castShadow = false; scene.add(lamp);
  gfx.lamp = lamp; gfx.torchOn = torchOn;
  let pool = null, poolMat = null;
  if (torchOn && T.pool.enabled) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g2 = c.getContext('2d');
    const grd = g2.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = grd; g2.fillRect(0, 0, S, S);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const pg = new THREE.CircleGeometry(1, 32); pg.rotateX(-Math.PI / 2);
    poolMat = gfx.basic(T.color, { map: tex, transparent: true, opacity: T.pool.opacity, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    pool = new THREE.Mesh(pg, poolMat); pool.scale.setScalar(T.pool.radius); pool.frustumCulled = false; scene.add(pool);
  }
  gfx.pool = pool;
  // multiplayer: ONE shared extra torch that follows the nearest remote player (constant light count, so no shader recompiles) + a ground pool per remote
  const mpOn = !!CFG.net.enabled && qs.get('mp') !== '0';
  const lamp2 = torchOn && mpOn ? new THREE.PointLight(T.color, 0, T.distance, T.decay) : null; if (lamp2) { lamp2.castShadow = false; scene.add(lamp2); }
  gfx.lamp2 = lamp2;
  gfx.makePool = () => { if (!pool) return null; const m = new THREE.Mesh(pool.geometry, pool.material); m.scale.setScalar(T.pool.radius); m.frustumCulled = false; scene.add(m); return m; };
  gfx.updateTorch2 = (t, has, x, y, z, yaw) => {
    if (!lamp2) return;
    if (!has) { lamp2.intensity = 0; return; }
    const F = T.flicker, w = F.speed, u = t + 3.7;
    const fl = 0.55 * Math.sin(u * 7.1 * w) + 0.30 * Math.sin(u * 13.7 * w + 1.3) + 0.15 * Math.sin(u * 23.3 * w + 2.6);
    lamp2.intensity = T.intensity * (1 + F.intensity * fl);
    const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = fz, lz = -fx;
    lamp2.position.set(x + fx * T.offset.forward + lx * T.offset.left, y + T.height, z + fz * T.offset.forward + lz * T.offset.left);
  };
  // call once per frame: places the torch relative to the player's facing and applies the smooth layered-sine flicker
  gfx.wind22 = {value:0};
  gfx.updateCloth = t => { gfx.wind22.value=t; };
  gfx.updateTorch = (t, x, y, z, yaw) => {
    gfx.updateCloth(t);
    gfx.orchardTick?.(t,x,z);
    gfx.groveTick?.(t,z);
    gfx.earTick?.(t); gfx.coatTick?.(t);
    if (!torchOn) { lamp.intensity = 0; return; }
    const F = T.flicker, w = F.speed;
    const fl = 0.55 * Math.sin(t * 7.1 * w) + 0.30 * Math.sin(t * 13.7 * w + 1.3) + 0.15 * Math.sin(t * 23.3 * w + 2.6);   // ~[-1, 1]
    const tf = gfx.torchFactor == null ? 1 : gfx.torchFactor;
    lamp.intensity = T.intensity * (1 + F.intensity * fl) * tf;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = fz, lz = -fx;   // forward = (sin yaw, cos yaw); player's left = -right
    const jx = F.position * (0.6 * Math.sin(t * 9.3 * w + 0.7) + 0.4 * Math.sin(t * 17.9 * w));
    const jy = F.position * (0.6 * Math.sin(t * 11.1 * w + 2.1) + 0.4 * Math.sin(t * 19.7 * w + 0.4));
    const jz = F.position * (0.6 * Math.sin(t * 8.2 * w + 1.9) + 0.4 * Math.sin(t * 15.3 * w + 1.1));
    lamp.position.set(x + fx * T.offset.forward + lx * T.offset.left + jx, y + T.height + jy, z + fz * T.offset.forward + lz * T.offset.left + jz);
    if (pool) { pool.position.set(x, y + 0.04, z); poolMat.opacity = T.pool.opacity * (1 + 0.5 * F.intensity * fl) * tf; pool.visible = tf > 0.02; }
  };

  // ---- sky (camera attached: gradient + stars) ----
  const skyU = { forest:{value:treeline()}, uY0: { value: 0.2 }, uHor: { value: FOG_COL.clone() }, uZen: { value: new THREE.Color(0x05070d) }, uSunDir: { value: new THREE.Vector2(0.0, 0.1) }, uSunCol: { value: new THREE.Color(0xffb36b) }, uSunGlow: { value: 0.0 }, uHorizonGlow: { value: 0.0 }, uStarVis: { value: 1.0 }, uMoonVis: { value: 1.0 } };
  gfx.skyU = skyU;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: [
      'uniform sampler2D forest; varying vec3 vD; uniform float uY0; uniform vec3 uHor; uniform vec3 uZen;',
      'uniform vec2 uSunDir; uniform vec3 uSunCol; uniform float uSunGlow; uniform float uHorizonGlow; uniform float uStarVis; uniform float uMoonVis;',
      'float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }',
      'void main(){ vec3 d=normalize(vD); float y=d.y; float g=smoothstep(uY0-0.01,uY0+0.16,y);',
      ' vec3 col=mix(uHor,uZen,pow(g,0.8));',
      ' if(uHorizonGlow>0.01){ float hb=exp(-abs(y-uY0)*12.0)*uHorizonGlow; col+=uSunCol*hb*0.42; }',
      ' if(uSunGlow>0.01){ float sunDist=length(vec2(d.x-uSunDir.x,1.16*(y-uY0-uSunDir.y))); col+=uSunCol*(0.38*exp(-sunDist*9.0)+1.15*(1.-smoothstep(.018,.024,sunDist)))*uSunGlow; }',
      ' if(uStarVis>0.01){ vec3 q=d*230.; vec3 id=floor(q); vec3 f=fract(q)-.5; float h=h31(id);',
      '  if(h>0.90){ vec3 o=(vec3(h31(id+7.1),h31(id+3.3),h31(id+9.7))-.5)*.6; float r=length(f-o); float b=smoothstep(.13,.0,r)*(0.35+0.65*fract(h*91.)); col+=vec3(.75,.82,1.)*b*g*1.2*uStarVis; } }',
      ' vec2 uv=vec2(.5+d.x*1.65,(y-uY0+.039)*5.95); vec4 pine=texture2D(forest,clamp(uv,0.,1.));',
      ' col=mix(col,pine.rgb*pine.rgb*.31,pine.a*.68*smoothstep(.01,.24,uv.y));',
      ' if(uMoonVis>0.01){ float moonDist=length(vec2(d.x-.065,1.16*(y-uY0-.065)));',
      '  col+=vec3(.47,.54,.87)*(.16*exp(-moonDist*27.)+.9*(1.-smoothstep(.014,.015,moonDist)))*(1.-pine.a*.86)*uMoonVis; }',
      ' gl_FragColor=vec4(col,1.0);',
      ' #include <tonemapping_fragment>',
      ' #include <colorspace_fragment>',
      '}'].join('\n')
  }));
  gfx.skyMaterial = sky.material;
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
