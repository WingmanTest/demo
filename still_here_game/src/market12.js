import { quarter } from "./people18.js?v=1";
import {windmill} from './trades18.js?v=1';
import { hearth } from './hearth12.js?v=1';
import { prop, cart, well, courses } from './yards12.js?v=1';
import * as T from 'three';
import { neighbor } from './neighbors12.js?v=1';
import { resident, loadResidents } from './residents16.js?v=1';
import { district } from './district16.js?v=1';
const residentNames = ["Oren Kest", "Dessa Orrel", "Bryn Val", "Hett Dor", "Wilmar Senn", "Sorell Vane", "Mardor Vey"];
const residents = [
  ['courier', -649.27, 1174.83, -1.03, 0.958],
  ['keeper', -650.41, 1175.07, 1.52, 0.96],
  ['orchard', -649.64, 1165.98, -1.18, 0.974],
  ['baker', -651.82, 1165.41, 2.25, 0.946],
  ['carter', -655.45, 1169.73, 0.75, 0.98],
  ['dyer', -658.37, 1154.78, 1.21, 0.974],
  ['miller', -652.26, 1156.71, -0.58, 0.981],
];
export class Market {
  constructor(parish, layout) {
    this.parish = parish;
    this.world = parish.world;
    this.people = [];
    this.layout = layout;
  }
  owns(ch, x, z) {
    const n = this.parish.size;
    return Math.round(x / n) === ch.cx && Math.round(z / n) === ch.cz;
  }
  solid(ch, x, z, hx, hz, rot = 0) {
    this.world.level.addCollider({
      x,
      z,
      hx,
      hz,
      c: Math.cos(rot),
      s: Math.sin(rot),
      ext: Math.hypot(hx, hz),
      chunkKey: ch.key,
    });
  }
  populate(ch, shadow) {
    const x = -657.61,
      z = 1158.45;
    if (this.owns(ch, x, z)) {
      const m = prop(this.parish, ch, 'well', well, x, z, 0.44);
      const baseY = m.position.y;
      for (let j = 0; j < 4; j++) this.solid(ch, x, z, 0.791, 0.293, (j * Math.PI) / 4);
      this.world.level.addClimbable({
        name: 'Bell Well',
        x,
        z,
        baseY,
        ext: courses[0][0],
        chunkKey: ch.key,
        height(dx, dz) {
          const r = Math.hypot(dx, dz);
          if (r > courses[0][0]) return -Infinity;
          const s = Math.PI / 16;
          for (let i = courses.length - 1; i >= 0; i--) {
            const a = Math.atan2(dx, dz) - 0.44 - i * 0.103;
            const radial = (r * Math.cos((a / s - Math.floor(a / s) - 0.5) * s)) / Math.cos(s * 0.5);
            if (radial <= courses[i][0]) return baseY + courses[i][1];
          }
          return -Infinity;
        },
      });
      shadow(x, z, 2.97, 0.86);
      (ch.lights ??= []).push([x + 0.54, baseY + 1.524, z + 0.37]);
    }
    if (this.owns(ch, -656.64, 1169.18)) {
      prop(this.parish, ch, 'grain', cart, -656.64, 1169.18, 2.92);
      this.solid(ch, -656.64, 1169.18, 0.798, 0.961, 2.92);
      this.solid(ch, -656.36, 1167.85, 0.499, 0.48, 2.92);
      shadow(-656.64, 1169.18, 2.17, 0.72);
    }
    for (const [role, x, z] of residents) {
      if (!this.owns(ch, x, z)) continue;
      if (role !== 'dyer') this.solid(ch, x, z, 0.181, 0.181);
      shadow(x, z, 1.12, 0.68);
    }
  }
  update(t, dt) {
    const gfx = this.world.gfx,
      p = gfx.BU.uPlayer.value;
    const active = Math.abs(p.x + 650) < 51 && Math.abs(p.y - 1151) < 61;
    if(!this.ready && Math.abs(p.x+654)<96 && Math.abs(p.y-1165)<96) {
      this.ready=loadResidents(this.world,residents).then(cast=>{this.cast=cast;return !!cast});
    }
    if (!active && !this.awake) return;
    this.awake = active;
    this.rotor??=windmill(this.parish,this.layout.find(row=>row[0]==='mill'));
    this.rotor(t,active);
    if(this.cast){
      this.quarter ??= quarter(this);
      this.quarter.update(t,active);
    }
    this.hearth ??= hearth(this.parish, this.layout, residents);
    this.hearth(t, dt, active);
    this.life ??= district(this.parish);
    this.life(t,dt,active);
    for (let i = 0; i < residents.length; i++) {
      const [role, x, z, yaw, scale] = residents[i];
      let person = this.people[i];
      const d = Math.hypot(x - p.x, z - p.y);
      if (d > 21 || (role==='keeper' && this.bellornSpeaker)) {
        if (person) person.m.visible = false;
        continue;
      }
      if (this.cast && person && !person.fitted) {
        person.m.removeFromParent();
        person.m.geometry.dispose();person.m.material.dispose();person.m.skeleton.dispose();
        person=null;
      }
      if (!person) {
        person = this.people[i] = this.cast ? resident(this.cast[role], role) : neighbor(gfx,role);
        const { m } = person;
        m.userData.displayName = residentNames[i];
        // The legacy costumes measure about 4% taller than the fitted cast.
        m.scale.setScalar(person.fitted ? scale : scale * 0.962);
        m.rotation.y = yaw;
        m.position.set(x, this.parish.ground(x, z) - 0.016, z);
        this.world.root.add(m);
        person.box = new T.Box3(
          new T.Vector3(x - 0.67, m.position.y - 0.05, z - 0.65),
          new T.Vector3(x + 0.67, m.position.y + 2.05, z + 0.65),
        );
      }
      person.m.visible = this.world.sight?.visible(person.box) ?? true;
      if(person.m.visible) {
        if(person.fitted) person.pose(t,Math.atan2(p.x-x,p.y-z)-yaw,d);
        else person.pose(t * (0.96 + 0.021 * i) + 3.25 * i);
      }
    }
  }
}
