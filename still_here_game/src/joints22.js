// Secondary rotations follow existing contact clocks and death pose.
export function articulate(b,time,stride,move,load,hit,fall){
  const live=1-fall, step=Math.sin(stride)*move*live;
  const lift=load*live, reach=hit*live;
  const inhale=live*Math.sin(time*(b.maul?2.04:2.64));
  const turn=live*Math.sin(time*1.29);
  b.thorax.rotation.set(-.032*inhale+.089*reach-.055*lift+.13*fall,.051*step,.022*turn+.06*fall);
  b.neck.rotation.set(.017*inhale-.09*lift+.064*reach+.19*fall,.056*turn-.046*step,.023*turn-.13*fall);
  if(b.maul){
    for(const side of [-1,1]){
      const swing=side*step;
      b['clav'+side].rotation.set(-.056*swing-.072*lift+.1*reach,side*(.065*lift-.12*reach),side*(.031*inhale-.088*fall));
      b['wrist'+side].rotation.set(.044*inhale+.077*swing-.12*lift+.19*reach+.21*fall,side*.046*turn,side*.069*lift);
      b['ankle'+side].rotation.x=-.28*Math.max(0,-side*Math.cos(stride))*move*live-.15*swing+.2*fall;
    }
  }else{
    b.rump.rotation.set(.027*inhale-.078*lift,-.055*step,-.035*step-.09*fall);
    for(const side of [-1,1])for(const end of ['f','b']){
      const swing=(end==='f'?side:-side)*step;
      b['socket'+end+side].rotation.set(.14*swing-.048*lift+.052*reach,side*.028*inhale,side*(.03*inhale+.078*fall));
      b['toe'+end+side].rotation.x=-.37*Math.max(0,swing)-.22*lift+.1*reach+.29*fall;
    }
    for(let i=0;i<2;i++){
      const phase=time*2.1+move-(i+1)*.83;
      b['plume'+i].rotation.set(.099*Math.sin(phase+.76)*live+.13*fall,.24*Math.sin(phase)*live-.13*fall,0);
    }
  }
}
