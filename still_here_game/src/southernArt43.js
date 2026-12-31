// Optional presentation mounted after Southern Road supplies its live handles.
// The owner forwards quest:cue payloads on each frame.
// No event subscription, quest mutations, timers, encounters or reward grants.
import {makeSpeaker} from './storyCast43.js';
import {dressWatchPost} from './watchPost43.js';
import {fitRibIrons} from './tracehound43.js';

const mounted=new WeakSet();
export function mountSouthernArt({actors,playerModel,parts,gfx,fen}){
  const runner=actors?.tareth;
  if(!runner?.setVisual||!runner.getState||mounted.has(runner))return null;
  const setup={playerModel,parts,gfx};
  const model=makeSpeaker('tareth_hald',setup);
  if(!model)return null;
  const post=actors.merren?.group??actors.merren;
  const undress=post?.isGroup?dressWatchPost(gfx,post,fen):null;
  const merren=post?.isGroup?makeSpeaker('merren_sedge',setup):null;
  if(merren){
    merren.body.rotation.y=-Math.PI/2;
    merren.body.visible=false;
    post.add(merren.body);
  }
  let binding=false, tending=0, west=0;
  const irons=new Map(),live=new Set();
  let disposed=false,turning=false,sprinting=false;
  mounted.add(runner);
  runner.setVisual(model.body);
  function cue({cueId}){
    if(disposed)return;
    if(cueId==='cue_z1_merren_bind_wound')binding=true;
    if(cueId==='cue_z1_chain_transfer'||cueId==='cue_z1_tareth_look_west')binding=false;
    if(cueId==='cue_z1_tareth_sprint_in')sprinting=true;
    if(cueId==='cue_z1_tareth_kneel_chain'||cueId==='cue_z1_tareth_escort_walk')sprinting=false;
    if(cueId==='cue_z1_turn_rings_pause')turning=true;
    if(cueId==='cue_z1_journal_six_wardens')turning=false;
  }
  function update(dt,chainReceived){
    if(disposed)return;
    const state=runner.getState();
    chainReceived ??= state.chainReceived;
    if(state.phase==='hounds_active')sprinting=true;
    if(state.kneeling||state.atWatchPost)sprinting=false;
    if(!state.showingChain)turning=false;
    if(!state.visible)binding=false;
    west+=(Number(!!state.facingWest)-west)*(1-Math.exp(-5*Math.min(dt,.1)));
    model.body.rotation.y=state.atWatchPost?-.75*(1-west):0;
    model.update(dt,state,{transferred:!!chainReceived,turning,sprinting});
    // Only offset the visible rigs. World anchors, pickup and tap radii stay fixed.
    if(merren){
      const active=binding && state.atWatchPost && !chainReceived && state.visible;
      tending+=(Number(active)-tending)*(1-Math.exp(-7*Math.min(dt,.1)));
      const body=merren.body;
      body.position.set(.86*tending,0,.80*tending);
      if(tending>.001)body.rotation.y+=tending*(.82-body.rotation.y);
      merren.update(dt,{visible:body.visible,binding:tending});
    }
    if(!irons.size&&state.phase&&state.phase!=='hounds_active')return;
    // Renderer creation can follow the spawn event by several frames.
    live.clear();
    for(const enemy of actors.encounters?.getActiveActors()??[]){
      if(enemy.kind!=='pulled_hound'||enemy.questTag!=='branded_tracehound')continue;
      const root=enemy.rend?.object;
      if(!root)continue;
      live.add(root);
      if(irons.has(root))continue;
      const skin=root.getObjectByProperty('isSkinnedMesh',true);
      const remove=fitRibIrons(skin,enemy.questTag,gfx);
      if(remove)irons.set(root,remove);
    }
    for(const [root,remove] of irons)if(!live.has(root)){remove();irons.delete(root);}
  }
  // During dialogue, put the speakers above the text panel. Preserve orbit,
  // camera distance and player controls, and ease back as the panel closes.
  let panX=0,panZ=0;
  const focus={x:0,z:0};
  function frameSpeakers(dt,player,camera,scene){
    let dx=0,dz=0;
    if(scene==='sc_z1_01_tareth_collision'||scene==='sc_z1_03_five_sprigs'){
      const state=runner.getState();
      if(state.visible && Math.hypot(state.x-player.x,state.z-player.z)<10){
        const anchor=state.atWatchPost&&post?post.position:state;
        const ahead=camera.ahead+.38;
        dx=(state.x+anchor.x)*.5-player.x-Math.sin(camera.yaw)*ahead;
        dz=(state.z+anchor.z)*.5-player.z+Math.cos(camera.yaw)*ahead;
      }
    }
    const ease=1-Math.exp(-7*dt);
    panX+=(dx-panX)*ease;panZ+=(dz-panZ)*ease;
    if(!scene && (Math.abs(panX)+Math.abs(panZ)<.002 || !player.alive))panX=panZ=0;
    focus.x=player.x+panX;focus.z=player.z+panZ;
    return focus;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const remove of irons.values())remove();
    irons.clear();live.clear();undress?.();merren?.dispose();model.dispose();
    if(runner.group)runner.setVisual(null);
    mounted.delete(runner);
  }
  return {cue,update,frameSpeakers,dispose};
}
