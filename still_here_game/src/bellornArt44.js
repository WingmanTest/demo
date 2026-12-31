// Presentation only. All progress, interactions and world coordinates come from the controller.
import * as T from 'three';
import {mountLastAcre} from './lastAcre46.js';
import {castBellorn} from './bellornCast44.js';
import {dressBellornCounter} from './bellornCounter44.js';
import {mountDetail44} from './bellornDetails44.js';
import {batches,release} from './bellornBatch44.js';

const dry=[0x544339,0x674936,0x654535,0x52382c],iron=0x383138;
function buildFurniture(batch,market){
 if(market){
      batch('Bellorn counter',(box,band,add)=>{
        box(0x372423,0,.51,0,2.05,.96,.66);
        for(let i=-6;i<=6;i++)box(dry[(i+6)%4],i*.153,.5,.312,.146,.9,.053);
        for(const y of [.085,.26,.86])box(iron,0,y,.351,2.09,.059,.04);
        for(let j=0;j<4;j++)box(dry[j],0,.98,.26-j*.176,2.11,.08,.168);
        for(const s of [-1,1]){
          box(0x3a2721,s*1.065,1.18,-.54,.154,2.38,.18);
          box(0x875736,s*.894,2.035,-.54,.083,.6,.13,0,-s*.69);
          for(let j=0;j<5;j++)box(j===3?0x926331:iron,s*1.065,.8+j*.305,-.54,.17,.047,.20);
        }
        for(let i=-6;i<=6;i++){
          const h=.08+.016*Math.sin(i*.9);
          box(i%2?0x53222d:0x3d2027,i*.184,2.37,-.91,.185,.1,.91);
          box(0x8a5b38,i*.184,2.362,-.45,.184,.018,.013);
          for(let j=-3;j<=3;j++){
            const drop=h*(1-Math.abs(j)/4);
            box(i%2?0x53222d:0x3d2027,i*.184+j*.026,2.32-drop*.5,-.46,.0264,drop+.009,.036);
            box(0xb1895a,i*.184+j*.026,2.318-drop,-.447,.0264,.009,.022);
          }
        }
      });
} else {
      batch('Barber table',(box,band)=>{
        for(let i=0;i<4;i++)box(dry[i],0,.91,i*.15-.215,1.58,.11,.143);
        for(const s of [-1,1]){
          box(dry[2],s*.617,.444,0,.133,.9,.133);
          box(iron,s*.617,.756,0,.151,.08,.151);
        }
        for(const y of [.35,.71])box(dry[1],0,y,0,1.29,.11,.09);
        box(0x454236,0,.816,.18,1.49,.12,.092);
        box(0x925838,0,.816,.233,.097,.097,.028,0,.785);
      });
 }
}

export function mountBellornArt({theSix,bellorn,corrickFill,roadStops,ow,playerModel,parts,gfx,level,player,questEngine}){
  const {actors,anchors:a}=bellorn;
  if(!actors?.stall||!actors.nelyra.group.parent||!parts||!playerModel)return null;
  const active=new Map(), stage=new T.Group(), market=ow?.parish?.market;
  stage.name='Bellorn · local presentation';
  gfx.scene.add(stage);
  const distance=p=>Math.hypot(player.x-p.x,player.z-p.z);
  const ground=p=>level.terrainY(p.x,p.z);
  const places={
    counter:a.stall.counter,barber:a.maren,chapel:a.chapel,dryShed:a.eddaLetters,
    brazier:a.sluiceBrazier,wire:roadStops?.spool?.[0],tovin:a.tovin,dessa:a.dessa,hessa:a.hessa
  };
  const targets={
    sc_z1_04_tovin_rill:a.tovin,sc_z1_05_dessa_orrel:a.dessa,
    sc_z1_10_vigil_glass:a.maren,sc_z1_11_three_days_of_iron:a.stall.counter,sc_z1_12_sluice_letters:a.hessa
  };
  const report='sc_z1_08_chapel_theft';
  targets[report]=a.dessa;
  const acre=mountLastAcre({theSix,bellorn,playerModel,parts,gfx,level,player,questEngine});
  const pose={attention:0,reach:0,rest:0};
  function attach(key,p){
    const node=new T.Group(),furniture=new T.Group(),anchor=new T.Group();
    node.name='Bellorn · '+key;
    node.position.set(p.x,ground(p),p.z);node.rotation.y=p.yaw||0;
    node.add(furniture,anchor);stage.add(node);
    const batch=batches(furniture,gfx);
    const cast=[],cleanup=[];
    let view;
    function dispose(){
      for(const f of cleanup.reverse())f();
      for(const actor of cast)actor.dispose();
      view?.dispose();release(furniture);node.removeFromParent();
    }
    function replace(old){
      const previous=old.userData.bellornStandIn,wasVisible=old.visible;
      old.userData.bellornStandIn=true;old.visible=false;
      cleanup.push(()=>{
        if(previous===undefined)delete old.userData.bellornStandIn;
        else old.userData.bellornStandIn=previous;
        old.visible=wasVisible;
      });
    }
    function actor(id,x=0,yaw=0,z=0){
      const b=castBellorn(id,{playerModel,parts,gfx});
      if(!b)throw Error('Missing rig '+id);
      cast.push(b);node.add(b.root);b.root.position.set(x,0,z);b.root.rotation.y=yaw;
      return b;
    }
    try {
      if(key==='counter'){
        const old=actors.nelyra.group,original=old.children.map(o=>[o,o.visible]);
        const n=actor('nelyra'),b=actor('brynna');
        const beside=a.stall.brynnaBeside;
        // Offset the pair together to keep both hands clear of the lamp.
        const relative=node.worldToLocal(new T.Vector3(beside.x,ground(beside),beside.z));
        old.userData.bellornStandIn=true;
        original.forEach(([o])=>o.visible=false);
        cleanup.push(()=>{
          actors.nelyra.setVisual(null);actors.brynna.setVisual(null);
          delete old.userData.bellornStandIn;
          original.forEach(([o,visible])=>o.visible=visible);
        });
        actors.nelyra.setVisual(n.root);actors.brynna.setVisual(b.root);
        buildFurniture(batch,true);
        furniture.position.z=.69;
        anchor.position.set(0,1.02,.69);
        view=dressBellornCounter(anchor,gfx);
        return {dispose,update(dt){
          const state=actors.stall.getState(),pair=state.nelyraVisible&&state.brynnaVisible;
          const grip=actors.nelyra.getState().grippingCounter;
          old.visible=state.nelyraVisible;
          actors.brynna.group.visible=state.brynnaVisible;
          n.root.position.x=pair?-.38:0;
          b.root.position.set(pair?.38-relative.x:0,pair?-relative.y:0,pair?-.04-relative.z:0);
          n.root.rotation.y=pair?.19:0;b.root.rotation.y=pair?-.2:0;
          if(old.visible)n.update(dt,{attention:pair?.61:0,reach:grip?1:.37,rest:.55});
          if(state.brynnaVisible)b.update(dt,{attention:pair?-.55:0,reach:pair?.66:.29,rest:.12});
          view.apply(state.flags);
        }};
      }
      if(key==='barber'||key==='hessa'||key==='tovin'||key==='dessa'){
        const id=key==='barber'?'maren':key;
        const c=actor(id);
        if(id==='tovin'){
          replace(roadStops.cast.rusk);
          c.root.position.copy(roadStops.cast.rusk.position);c.root.rotation.y=1.57;
        }else if(id==='dessa'){
          c.root.rotation.y=1.52;
          if(market){market.bellornSpeaker=true;cleanup.push(()=>delete market.bellornSpeaker)}
        }else replace(corrickFill.getNpcGroup(id==='maren'?'barber':'mill_watch'));
        if(key==='barber'){
          buildFurniture(batch,false);
          furniture.position.z=.65;anchor.position.set(0,.965,.65);
          view=mountDetail44('barber',anchor,gfx);
        }
        let turn=0;
        return {dispose,update(dt,flags,scene){
          // Maren brings the news to Dessa. Move only the speaking rig.
          const alarm=id==='maren'&&scene===report;
          if(id==='maren'){
            if(alarm){
              c.root.position.set(a.dessa.x+.86,ground(a.dessa),a.dessa.z+.51);
              node.worldToLocal(c.root.position);
              c.root.rotation.y=-1.83-node.rotation.y;
            }else{c.root.position.set(0,0,0);c.root.rotation.y=0}
          }
          const talking=alarm||targets[scene]===p;
          turn=T.MathUtils.damp(turn,talking?1:0,6,Math.min(.08,dt));
          pose.attention=.4*turn;pose.reach=.12+.68*turn;pose.rest=.28*turn;
          c.update(dt,pose);view?.apply(flags,{turnGlass:turn});
        }};
      }
      if(key==='wire'){
        node.rotation.y=.42;
        anchor.position.y=.012;
      }else if(key==='dryShed'){
        anchor.position.y=.65;
        batch('Sill supports',box=>{
          for(const x of [-.51,.51])box(0x483c33,x,.23,0,.207,.471,.657);
        });
      }else if(key==='chapel'){
        anchor.position.y=.92;
        batch('Chapel frame',box=>{
          for(const s of [-1,1])box(0x463330,s*.399,.52,0,.1,1.04,.14);
        });
      }
      view=mountDetail44(key,anchor,gfx);
      return {dispose,update(dt,flags){
        node.visible=key!=='wire'||!!flags.flag_z1_wire_track_found;
        view.apply(flags);
      }};
    } catch(e){dispose();throw e}
  }
  let disposed=false,panX=0,panZ=0;
  const point={x:0,z:0};
  function frame(dt,focus,camera,scene){
    const who=scene!==false?document.getElementById('dwho')?.textContent:'';
    const subject=acre?.target(scene);
    const p=scene===false?null:subject|| (scene===report?a.dessa:
      /^(Nelyra|Brynna)\b/.test(who)?a.stall.counter:
      /^Maren Vale/.test(who)?a.maren:
      /^Dessa Orrel/.test(who)?a.dessa:
      /^Hessa Dorn/.test(who)?a.hessa:
      /^Tovin Rill/.test(who)?a.tovin:targets[scene]);
    const on=p&&distance(p)<8&&player.alive;
    const ahead=camera.ahead+(subject||scene===report?1.35:.38);
    panX=T.MathUtils.damp(panX,on?p.x-player.x-Math.sin(camera.yaw)*ahead:0,7,dt);
    panZ=T.MathUtils.damp(panZ,on?p.z-player.z+Math.cos(camera.yaw)*ahead:0,7,dt);
    point.x=focus.x+panX;point.z=focus.z+panZ;
    return point;
  }
  const sites=Object.entries(places).filter(([,p])=>p);
  function update(dt){
    if(disposed)return;
    const state=questEngine.state;
    try{acre?.update(dt)}catch(e){acre.dispose();console.warn('[Last Acre] restored defaults',e)}
    const group=actors.nelyra.group;
    group.userData.bellornName=state.flags.flag_z1_nelyra_keys_passed||state.flags.flag_quiet_morning?'Brynna':'Nelyra';
    for(const [key,p] of sites){
      const d=distance(key==='barber'&&state.activeDialogueCursor?.scene===report?a.dessa:p);
      let v=active.get(key);
      if(d>16&&v){v.dispose();active.delete(key);continue}
      if(d<13&&!v){v=attach(key,p);active.set(key,v)}
      v?.update(dt,state.flags,state.activeDialogueCursor?.scene);
    }
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    acre?.dispose();
    for(const v of active.values())v.dispose();
    active.clear();stage.removeFromParent();
    delete actors.nelyra.group.userData.bellornName;
  }
  return {update,frame,dispose};
}
