import {finish,coat} from "./finish22.js";
import * as T from 'three';
import { vestments } from './vestments.js?v=20';
import { smooth, clamp } from 'sh/util';
const { sin, cos, abs, max, min } = Math;
const models = new Map();

// Use the same world bend and fog path as other actors. Vary the brush
// pressure in bind space so lines cling to the silhouette as joints move.
function paint(gfx, outline) {
  const m = gfx.bend(
    new T.MeshLambertMaterial({
      vertexColors: !outline,
      side: outline ? T.BackSide : T.DoubleSide,
      color: outline ? 0x050307 : 0xffffff,
    }),
    false,
  );
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    base(sh);
    if (outline) {
      sh.vertexShader = sh.vertexShader.replace(
        '#include <skinning_vertex>',
        `
        #include <skinning_vertex>
        transformed+=objectNormal*(.0048+.0023*sin(dot(position,vec3(21.,31.,14.))));
      `,
      );
    } else {
      sh.vertexShader =
        'varying vec3 vPigment;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPigment=position;');
      sh.fragmentShader =
        'varying vec3 vPigment;\n' +
        sh.fragmentShader.replace(
          'float edgeInk=',
          `
        float a=dot(normal,vec3(-.48,.69,.54));
        float light=smoothstep(.13,.22,a)+.52*smoothstep(.70,.78,a);
        vec3 pigment=diffuseColor.rgb;
        float hatch=sin(vPigment.y*410.+vPigment.x*190.+sin(vPigment.z*80.)*3.);
        float dry=1.+.058*hatch+.048*sin(dot(vPigment,vec3(257.,-43.,340.)))+.14*sin(33.*vPigment.y+7.*sin(41.*vPigment.x+vPigment.z*61.));
        outgoingLight=outgoingLight*(.74+.16*light)+pigment*dry*(vec3(.181,.195,.26)+vec3(.33,.31,.325)*light);
        outgoingLight+=vec3(.045,.067,.105)*smoothstep(.72,.97,a);
        float edgeInk=`,
        );
    }
  };
  m.customProgramCacheKey = () => (outline ? 'sh-foe-ink-20' : 'sh-foe-paint-20');
  return outline ? m : finish(m);
}

export function dress(foe) {
  const boss = foe.kind === 'boss',
    style = boss ? 3 : [0, 1, 2, 0, 1, 2][foe.idx % 6];
  if (!models.has(style)) {
    const mesh = vestments(style);
    coat(mesh.geo, 'pilgrim');
    models.set(style, mesh);
  }
  const { geo, bones: rest } = models.get(style);
  const bones = rest.map((b) => b.clone(false)),
    b = {};
  bones.forEach((bone, i) => {
    b[bone.name] = bone;
    if (rest[i].parent) bones[rest.indexOf(rest[i].parent)].add(bone);
  });
  const skeleton = new T.Skeleton(bones),
    mat = paint(foe.gfx, false);
  const body = new T.SkinnedMesh(geo, mat),
    stroke = new T.SkinnedMesh(geo, paint(foe.gfx, true));
  body.name = boss ? 'Morveth' : 'Waylost Pilgrim ' + style;
  body.add(bones[0]);
  body.bind(skeleton);
  stroke.bind(skeleton, body.bindMatrix);
  body.frustumCulled = stroke.frustumCulled = false;
  const size = boss ? 1.345 : [0.98, 1, 0.951][style],
    group = new T.Group();
  group.add(body, stroke);
  group.scale.set(size * (boss ? 1.17 : 1), size, size);
  const A = foe.actor;
  A.attachModel(group);
  A.lie.add(group);
  const phase = foe.idx * 2.11;
  let clock = 0,
    gait = phase,
    blend = 0,
    last = '',
    lastX = foe.x,
    lastZ = foe.z;
  const put = (name, x, y, z) => b[name].rotation.set(x, y, z, 'YXZ');
  function pose(dt) {
    const f = foe,
      state = f.state,
      C = f.C,
      attack = f.cur?.name,
      def = f.cur?.def;
    const distance = Math.hypot(f.x - lastX, f.z - lastZ);
    lastX = f.x;
    lastZ = f.z;
    const focus = f.gfx.BU.uPlayer.value;
    const dist = Math.hypot(f.x - focus.x, f.z - focus.y);
    group.visible = dist < 29;
    stroke.visible = dist < 14;
    const charging = state === 'strike',
      recovering = state === 'recover' && def;
    const moving = (state === 'chase' && distance > 0.001) || charging;
    if (state === 'dormant' || state === 'waking') {
      blend = 0;
      gait = phase;
    }
    clock += dt;
    blend += (Number(moving) - blend) * (1 - Math.exp(-16 * dt));
    if (moving) gait += min(distance, 0.4) * (charging ? 2.5 : boss ? 3.95 : 4.97);
    const dying = state === 'dead',
      rising = state === 'rising';
    const down = dying
      ? smooth(f.deadT / 0.63)
      : rising
        ? 1 - smooth(f.st / C.riseTime)
        : state === 'waking' || state === 'dormant'
          ? 1
          : 0;
    const awake = 1 - down,
      breath = awake * sin(clock * (boss ? 2 : 3.5) + phase),
      walk = blend * awake;
    const win = state === 'windup' && def ? clamp(f.st / def.windup, 0, 1) : 0;
    const rec = recovering ? clamp(1 - f.st / def.recover, 0, 1) : 0;
    const swing = win ? smooth(win / 0.7) * (1 - smooth((win - 0.76) / 0.24)) : 0;
    const strike = win ? smooth((win - 0.76) / 0.24) : recovering ? 1 - smooth((rec - 0.12) / 0.84) : 0;
    const slam = attack === 'slam',
      charge = attack === 'charge',
      dash = charge ? (charging ? 1 : win ? win : recovering ? 1 - smooth(rec / 0.74) : 0) : 0;
    const wind = charge ? 0 : swing,
      follow = charge ? 0 : strike;
    const reel = state === 'stagger' ? sin(Math.PI * clamp(f.st / C.staggerTime, 0, 1)) : 0;
    const hit = clamp(f.flash / 0.14, 0, 1) * awake;
    const lift = sin(down * Math.PI);
    const sway = sin(gait) * walk,
      bob = abs(sin(gait)) * walk;
    A.lie.rotation.x = -Math.PI * 0.5 * down;
    A.lie.position.y = (boss ? 0.285 : 0.198) * down;
    A.shadow.visible = true;
    const hips = b.Pelvis;
    hips.position.set(
      0.036 * sway,
      0.837 + 0.006 * breath - 0.045 * bob - 0.07 * wind - 0.06 * dash - 0.09 * lift,
      -0.045 * wind + 0.063 * follow,
    );
    put('Pelvis', 0, -sway * 0.12, 0.045 * sway + 0.09 * down);
    const twist = slam ? 0 : 0.79 * wind - 0.86 * follow;
    const lean =
      (boss ? 0.035 : 0.146) * awake +
      0.08 * walk +
      0.021 * breath +
      0.43 * lift +
      0.28 * dash -
      0.27 * reel -
      0.14 * hit +
      (slam ? -0.22 : 0.02) * wind +
      (slam ? 0.69 : 0.24) * follow;
    put(
      'Spine',
      lean,
      twist + 0.25 * sway,
      0.062 * sin(clock * 1.7 + phase) * awake - 0.12 * hit + 0.13 * down,
    );
    put(
      'Head',
      -0.262 * awake - 0.63 * lean + 0.19 * down + 0.07 * breath,
      -twist * 0.61 - 0.21 * sway + 0.087 * sin(clock * 1.61 + phase),
      0.09 * breath + 0.38 * down + 0.24 * hit,
    );
    put('Neck', .035 * breath - .081 * wind + .13 * down, -.097 * twist, .06 * sway);
    put('Mandible', 0.07 + 0.071 * breath + 0.23 * down + 0.36 * wind + 0.25 * follow + 0.13 * walk, 0, 0);
    put(
      'Mantle',
      0.03 + walk * 0.42 + dash * 0.46 + 0.065 * sin(gait * 2) * walk + 0.033 * breath - 0.21 * lean,
      0.11 * sway,
      0.13 * sway,
    );
    for (const k of [-1, 1]) {
      const suffix = k < 0 ? 'R' : 'L',
        step = k * sway,
        knee = max(0, -k * cos(gait)) * walk;
      const lead = k < 0 || slam;
      put('Clavicle' + suffix, -.058 * step - .088 * wind + .126 * follow, k * (.071 * wind - .084 * follow), k * (.032 * breath - .11 * down));
      const thigh = -0.14 * awake - 0.63 * step - 0.34 * knee - 0.29 * lift - 0.18 * wind - 0.27 * dash;
      const shin = 0.265 * awake + 0.69 * knee + 0.39 * lift + 0.25 * wind + 0.33 * dash;
      put('Thigh' + suffix, thigh, 0.13 * k, k * (0.101 + 0.07 * wind));
      put('Shin' + suffix, shin, 0, 0);
      put('Foot' + suffix, -thigh - shin + 0.17 * knee, 0, 0);
      const raised = lead
        ? (slam ? 2.52 : 1.34) * wind + (slam ? 0.54 : 1.14) * follow
        : -0.42 * wind + 0.11 * follow;
      const spread =
        (boss ? 0.34 : 0.23) +
        0.12 * walk +
        0.21 * lift +
        0.16 * down +
        wind * (slam ? 0.18 : lead ? 0.93 : 0.38) +
        0.32 * reel;
      put(
        'UpperArm' + suffix,
        -(k < 0 ? 0.37 : 0.075) * awake +
          0.58 * step -
          0.092 * breath -
          raised +
          0.44 * dash -
          0.37 * lift +
          0.24 * reel,
        -k * (0.12 * awake + 0.09 * walk + 0.78 * follow),
        k * spread,
      );
      put(
        'Forearm' + suffix,
        -(k < 0 ? 0.61 : 0.36) * awake -
          0.12 * step -
          0.073 * breath -
          0.21 * wind -
          0.52 * lift -
          0.19 * down +
          follow * 0.26,
        -k * 0.1,
        -k * (0.15 + 0.29 * follow),
      );
      put(
        'Hand' + suffix,
        0.18 + 0.15 * breath + 0.16 * walk - 0.44 * wind + 0.42 * follow,
        k * 0.13,
        k * 0.055,
      );
    }
    mat.emissive.setRGB(0.4 * hit + 0.105 * win, 0.17 * hit + 0.018 * win, 0.09 * hit + 0.008 * win);
    mat.color.setScalar(dying ? 1 - 0.58 * down : 1);
    if (last !== state && last === 'windup' && (recovering || charging)) f.tele.effects?.attack(f);
    if (
      moving &&
      Math.floor((gait - min(distance, 0.4) * (charging ? 2.5 : boss ? 3.95 : 4.97)) / Math.PI) !==
        Math.floor(gait / Math.PI)
    )
      f.tele.effects?.step(f);
    last = state;
  }
  return { pose, bones: b, group };
}
