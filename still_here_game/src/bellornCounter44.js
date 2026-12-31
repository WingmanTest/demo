import {batches,release} from './bellornBatch44.js';
// Local prop study. Origin is the counter surface, +Z faces the customer.
// The shop, speaker rig, choice and saved flags belong to the runtime.
import * as T from 'three';

const mounted = new WeakMap();
export function dressBellornCounter(anchor, gfx) {
  if (!anchor?.isObject3D)return null;
  if (mounted.has(anchor)) return mounted.get(anchor);
  const root = new T.Group();
  root.name = 'Bellorn quartermaster props';
  const iron = 0x423843, brass = 0xbb8949, oak = 0x553528;
  const batch=batches(root,gfx);
  batch('Key rail and vigil lamp',(box,band,add)=>{
    box(oak,-.72,.246,-.07,.092,.492,.10);
    box(iron,-.72,.036,-.07,.16,.072,.15);
    box(brass,-.72,.425,.003,.035,.035,.105);
    box(brass,-.72,.49,-.07,.106,.02,.115);
    box(brass,-.72,.471,-.07,.098,.01,.108);
    for(const y of [.104,.333])box(iron,-.72,y,-.07,.105,.021,.114);
    add(new T.TorusGeometry(.068,.011,5,12),brass,-.72,.36,.042);
    for (const s of [-1,0,1]) {
      const x=-.72+s*.051, y=.307+Math.abs(s)*.019, h=.156+s*.027;
      add(new T.TorusGeometry(.025,.009,4,8),brass,x,y,.051);
      box(brass,x,y-.018-h/2,.051,.016,h,.016);
      box(brass,x+.013,y-h-.005,.051,.036,.032,.018);
    }
    band(iron,.69, .036,0,.125,.15,.072);
    band(brass,.69,.083,0,.126,.13,.022);
    for (const s of [-1,1]) for(const t of [-1,1])
      box(iron,.69+.077*s,.223,t*.077,.019,.276,.019);
    band(iron,.69,.396,0,.054,.157,.087);
    band(brass,.69,.453,0,.032,.044,.032);
    add(new T.TorusGeometry(.047,.009,4,10),iron,.69,.509,0);
  });
  const dark = batch('Smoked glass',(_,band)=>band(0x51414a,.69,.22,0,.104,.103,.259));
  const light = batch('Lit glass',(_,band)=> {
    for (const [y,tint] of [[.123,0xe78830],[.187,0xffca6a],[.251,0xffe9ae],[.315,0xffbc59]])
      band(tint,.69,y,0,.104,.104,.064);
  },true);
  const ledger = batch('Ration ledger',box=>{
    box(0x682636,0,.017,0,.49,.034,.33);
    for (const s of [-1,1]) {
      box(0xc8a57b,.115*s,.055,0,.219,.037,.30,0,-s*.07);
      for(let j=0;j<5;j++) box(0x755442,.115*s,.075,(j-2)*.048,.16,.003,.008,0,-s*.07);
    }
    box(0x892d31,.053,.077,.11,.024,.005,.17);
  });
  const lock = batch('Salt lock',(box,_,add)=>{
    add(new T.TorusGeometry(.044,.012,4,10),iron,-.35,.1,.09);
    box(brass,-.35,.049,.09,.132,.098,.064);
    box(iron,-.35,.054,.124,.018,.037,.006);
  });
  // Mount on the front edge of the iron counter, in metres.
  batch('Iron lip and woven tally', (box,band,add)=>{
    box(iron,0,-.052,.36,2.02,.117,.049);
    box(0x9d7844,0,-.011,.384,2.02,.013,.009);
    for(let i=-5;i<=5;i++){
      if(Math.abs(i)<2)continue;
      box(brass,i*.183,-.061,.391,.026,.026,.019,0,.785);
    }
    for(let i=-6;i<=6;i++){
      const x=i*.044, h=.51-.019*Math.abs(i), z=.413+.014*Math.cos(i*1.3);
      const hue=[0x60212d,0x752737,0x812b37,0x69202b][(i+6)%4];
      box(hue,x,.007,.19,.0445,.012,.456);
      box(hue,x,-h/2,z,.045,h,.038);
      for(const offset of [0,.031]) box(0xbc8856,x,-h+.046+offset,z+.02,.045,.012,.006);
      box(0xc59b61,x,-h-.016,z,.008,.04,.008);
    }
    for(const s of [-1,1]){
      box(brass,.091*s,-.235,.454,.019,.223,.01,0,-s*.77);
      box(brass,.091*s,-.235,.455,.019,.223,.01,0,s*.77);
    }
    for(const s of [-1,1]){
      box(brass,s*.232,-.21,.46,.016,.411,.009);
      box(brass,s*.232,-.21,.46,.049,.049,.011,0,.785);
      box(brass,0,-.235+s*.131,.46,.056,.056,.009,0,.785);
    }
    box(brass,0,-.235,.46,.072,.072,.009,0,.785);
    box(0x5e1f29,0,-.235,.469,.036,.036,.01,0,.785);
  });
  function apply(flags={}) {
    const passed = !!flags.flag_z1_nelyra_keys_passed && !flags.flag_quiet_morning;
    light.visible = passed;
    dark.visible = !passed;
    ledger.visible = !!flags.flag_z1_brynna_ledger_done || passed;
    lock.visible = !!flags.flag_z1_brynna_salt_lock && !ledger.visible;
  }
  const view = {root,apply,dispose(){
    if (mounted.get(anchor)!==view) return;
    mounted.delete(anchor);
    release(root);
  }};
  apply();
  anchor.add(root);
  mounted.set(anchor,view);
  return view;
}
