// Per-avatar damped response in garment space. No history is stored on
// shared geometry or sent over the network. All lengths here are metres.
const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));

export class ClothMotion {
  constructor(){
    // X and rearward offsets for the upper fold, then the free hem.
    this.offset = new Float32Array(4);
    this.velocity = new Float32Array(4);
    this.time = -Infinity;
  }

  sample(t,x,z,yaw,shoulderYaw){
    const dt=t-this.time;
    if(dt===0)return;
    const dx=x-this.x, dz=z-this.z;
    const turn=wrap(yaw-this.yaw), twist=wrap(shoulderYaw-this.shoulderYaw-turn);
    this.time=t; this.x=x; this.z=z;
    this.yaw=yaw; this.shoulderYaw=shoulderYaw;
    const q=this.offset, v=this.velocity;
    const distance=Math.hypot(dx,dz);
    // First render, reappearing peers, long pauses and discontinuous corrections.
    if(!(dt>0 && dt<=.15) || distance>Math.min(1.55,.13+dt*15)){
      q.fill(0); v.fill(0);
      return;
    }
    const sn=Math.sin(yaw), cs=Math.cos(yaw);
    const forward=(sn*dx+cs*dz)/dt, across=(cs*dx-sn*dz)/dt;
    const spin=clamp(turn/dt,-10,10), swing=clamp(twist/dt,-12,12);
    const speed=clamp((forward-.045)/4.155,0,1.24);
    // Turning carries the trailing panel to the outside of the curve.
    // Spine rotation captures even planted swings and skill poses.
    const lateral=clamp(.077*spin+.028*swing-.085*across,-.51,.51);
    const drag=clamp(.319*speed+.017*Math.abs(swing)+.011*Math.abs(spin),0,.49);
    // Bounded substeps at both 30 and 60 Hz. The lower panel follows
    // the first with softer damping, giving it a small overshoot on a stop.
    const steps=Math.ceil(dt*120), h=dt/steps;
    for(let i=0;i<steps;i++){
      for(let j=0;j<4;j++){
        const target=j>=2?q[j-2]:j===0?lateral:drag;
        const w=j<2?25:13, damping=j<2?1.65:1.19;
        v[j]+=h*w*(w*(target-q[j])-damping*v[j]);
        q[j]+=v[j]*h;
      }
    }
  }
}
