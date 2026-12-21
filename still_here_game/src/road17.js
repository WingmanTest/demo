// The two existing hound rigs have different snout lengths and shoulder
// heights. Fit marks to each rest mesh so they move with the skin.
import * as T from 'three';
export function weather(kind, base) {
  if (kind !== 'pulled_hound' && kind !== 'moor_stray') return base;
  const heavy = kind === 'pulled_hound';
  const m = base.clone();
  m.customProgramCacheKey = () => (heavy ? 'road17-pulled' : 'road17-stray');
  m.onBeforeCompile = (sh) => {
    base.onBeforeCompile(sh);
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `
   #include <color_fragment>
   vec2 rake=texture2D(grain15,pelt.zy*vec2(1.97,3.17)+pelt.x*vec2(2.3,.7)).rg-.5;
   vec3 h=pelt-${heavy ? 'vec3(0.,.85,.557)' : 'vec3(0.,.802,.438)'};
   h*= ${heavy ? 'vec3(.83,.83,.91)' : 'vec3(1.)'};
   bool iris=vColor.r>.52 && vColor.g>.3;
   if(!iris){
    float grain=rake.r*.014+rake.g*.007;
    float x=abs(h.x);
    float edge=h.z+.025-.48*x+grain;
    float brow=length((h.yz-vec2(.009,-.006))*vec2(.94,1.05));
    float skull=smoothstep(-.021,-.013,edge)*(1.-smoothstep(.062,.076,h.y+grain+.13*x))
      *smoothstep(-.062,-.055,h.y+grain*.37)*(1.-smoothstep(.082,.091,h.z+grain))
      * (1.-smoothstep(.075,.09,x));
    skull*=1.-smoothstep(.025,.059,${heavy ? 'h.x' : '-h.x'}+grain);
    ${heavy ? '' : 'skull*=1.-smoothstep(-.004,.022,h.y+grain+.33*h.x);'}
    float socket=(1.-smoothstep(.021,.034,brow+grain*.22))*smoothstep(.021,.046,x);
    float muzzle=smoothstep(.008,.027,h.z)*(1.-smoothstep(.028,.042,x));
    float seam=abs(h.x+.008-.072*h.y+.003*sin(169.*h.z)+grain*.28);
    float line=1.-smoothstep(.00045,.0021,seam);
    float chips=.84+1.48*rake.r+.27*rake.g-.43*line;
    vec3 bone=vec3(.51,.399,.258)*max(.25,chips);
    bone*=.96-.34*muzzle+.22*smoothstep(.019,.044,h.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,bone,skull);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.009,.012),socket);
    // Sparse patches of dry hide and an exposed strip down one shin.
    float shin=smoothstep(.025,.055,${heavy ? 'pelt.x' : '-pelt.x'})
     *smoothstep(.09,.17,pelt.z)*(1.-smoothstep(.25,.31,pelt.z))
     *smoothstep(.327,.349,pelt.y+grain*2.)*(1.-smoothstep(.398,.448,pelt.y+grain*1.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,bone*.68,shin);
    if(pelt.z<.24&&pelt.y>.44){
      float flank=smoothstep(.024,.11,abs(pelt.x))*smoothstep(.025,.25,rake.r+.12*rake.g);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.43,.44),flank);
    }
   }
  `,
    );
  };
  return m;
}

// Short offset in the neck while listening, an uneven head carriage during
// pursuit. Restore the sampled pose before every mixer evaluation.
export function bearing(body, kind, phase) {
  const head = body.getObjectByName('Head');
  if (!head || kind === 'brush_prowler') return null;
  const old = head.quaternion.clone(),
    delta = new T.Quaternion(),
    axis = new T.Vector3(0, 0, 1);
  let elapsed = phase * 0.71,
    posed = false;
  function clear() {
    if (posed) head.quaternion.copy(old);
    posed = false;
  }
  function apply(key, dt) {
    elapsed += dt;
    if (key !== 'Idle' && key !== 'Idle_2_HeadLow' && key !== 'Walk' && key !== 'Gallop') return;
    const beat = Math.max(0, Math.sin(elapsed * 1.69)) ** 10;
    const twist =
      key === 'Gallop'
        ? 0.041 * Math.sin(elapsed * 12)
        : 0.126 + 0.134 * beat + 0.02 * Math.cos(elapsed * 2);
    old.copy(head.quaternion);
    head.quaternion.multiply(delta.setFromAxisAngle(axis, kind === 'pulled_hound' ? -twist : twist));
    posed = true;
  }
  return { clear, apply };
}
