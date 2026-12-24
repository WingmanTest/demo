// Two panoramic layers, each with premultiplied relief and edge coverage.
// Both use the existing sky draw. No extra scene objects, lighting or streaming.
import * as T from 'three';

export function moorVista(gfx,weight){
  const mat=gfx.skyMaterial, horizon={value:new T.Vector2()}, strength={value:0};
  const relief={value:null};
  let ready=false, started=false, blend=0;
  function load(){
    started=true;
    const url=new URL('../assets/open_world/moor.png?v=1',import.meta.url);
    new T.TextureLoader().load(url.href,t=>{
      t.format=T.RGFormat;
      t.wrapS=T.RepeatWrapping;
      t.minFilter=t.magFilter=T.LinearFilter;
      t.generateMipmaps=t.flipY=false;
      relief.value=t;
      ready=true;
    },undefined,()=>{ /* Existing skyline stays in place if the mask fails. */ });
  }
  Object.assign(mat.uniforms,{moorRelief:relief,moorCrest:horizon,moorVista:strength,moorPosition:gfx.BU.uPlayer});
  mat.vertexShader='varying vec3 moorRay;\n'+mat.vertexShader.replace('vD=position;',`
    vD=position;
    moorRay=mat3(modelMatrix)*position;
  `);
  mat.fragmentShader=`
    uniform sampler2D moorRelief;
    uniform float moorVista;
    uniform vec2 moorCrest;
    uniform vec2 moorPosition;
    varying vec3 moorRay;
  `+mat.fragmentShader.replace('if(moorHaze>0.',`
    vec3 openSky=col;
    if(moorVista<1.){
    if(moorHaze>0.`).replace('gl_FragColor=vec4(col,1.0);',`
    }
    if(moorVista>0.){
      vec3 ray=normalize(moorRay);
      float elevation=(ray.y+moorCrest.x)*moorCrest.y+.009;
      if(uMoonVis>.01){
        float md=length(vec2(d.x-.065,1.16*(y-uY0-.081)));
        openSky+=vec3(.47,.54,.87)*(.16*exp(-md*27.)+.9*(1.-smoothstep(.014,.015,md)))*uMoonVis;
      }
      if(elevation<.27 && elevation>-.24){
        float angle=atan(ray.x,-ray.z)*.159154943+.5;
        // Motion across the field shifts nearer trees more than the skyline.
        vec2 across=vec2(-ray.z,ray.x);
        float drift=dot(moorPosition-vec2(-734.,1362.),across);
        vec2 hills=texture2D(moorRelief,vec2(angle+drift*.000031,
          clamp(216.-800.*elevation,.5,319.5)/512.)).rg;
        vec2 pines=texture2D(moorRelief,vec2(angle+drift*.000126,
          clamp(416.-800.*elevation,320.5,511.5)/512.)).rg;
        vec2 layers=pines+hills*(1.-pines.g);
        float opacity=layers.g*(1.-smoothstep(.254,.27,elevation))*smoothstep(-.24,-.13,elevation);
        float s=layers.r/max(layers.g,.001);
        vec3 ink=mix(uZen,uHor,.31)*vec3(.125,.188,.209);
        vec3 mist=uHor*vec3(.85,.93,1.03)+uSunCol*uHorizonGlow*.24;
        vec3 rock=mix(ink,mist,s*s*1.22);
        rock+=uSunCol*(.05+.14*uHorizonGlow)*uSunGlow*smoothstep(.51,.78,s)*smoothstep(.07,.16,elevation);
        rock=mix(rock,mist*.51,.64*(1.-smoothstep(-.11,.012,elevation)));
        openSky=mix(openSky,rock,opacity);
      }
      col=mix(col,openSky,moorVista);
    }
    gl_FragColor=vec4(col,1.0);`);
  const forward=new T.Vector3();
  return (dt,x,z)=>{
    if(weight.value>0 && !started)load();
    if(ready)blend=Math.min(1,blend+dt*2);
    strength.value=weight.value*blend;
    if(!strength.value)return;
    // The line tangent to the bent plane has slope 2*k*t, with t
    // measured beyond the flat centre. Follow the same pitch and group
    // zoom as the real camera, independent of small local ground bumps.
    const camera=gfx.camera;
    const direction=camera.getWorldDirection(forward);
    const back=Math.hypot(camera.position.x-x,camera.position.z-z);
    const k=gfx.BU.uK.value, b=back+gfx.BU.uDs.value;
    // The follow rig aims about 2.2 m ahead of the player.
    const height=(back+2.19)*(-direction.y)/Math.max(.1,Math.hypot(direction.x,direction.z));
    const slope=2*k*(Math.sqrt(b*b+height/k)-b);
    const crest=slope/Math.hypot(1,slope);
    const tan=1/camera.projectionMatrix.elements[5];
    const top=(direction.y+tan*Math.hypot(direction.x,direction.z))/Math.hypot(1,tan);
    // Keep the high peaks readable even when the normal portrait camera
    // only exposes a narrow band of sky above the curved ground.
    horizon.value.set(crest,T.MathUtils.clamp(.252/Math.max(top+crest,.1),1,1.78));
  };
}
