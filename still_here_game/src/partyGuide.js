// Local HUD only. A bearing is a ground-plane direction, independent of
// distance, elevation, and the visual bend beyond the horizon.
export function bearing(dx, dz, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return Math.atan2(dx*c + dz*s, dx*s - dz*c);
}

export function condition(state) {
  return state === 'downed' ? 'Downed' : state === 'dead' ? 'Dead' : '';
}

// The read action stays visible during boss focus, even when the party strip fades.
const combatControls = '#rescue,#jbase,#cluster .sk,.owBossBar,#cfAct';
const fixed = combatControls + ',#hint,#nearLoot,#rsHud,#rsrow,#mmoParty,#coopRallyQuick,#mmoChatTab,#rsAct,#svAct,#nmDist';
const rectHits = (x,y,w,h,r) => x < r.right+5 && x+w > r.left-5 && y < r.bottom+5 && y+h > r.top-5;

export function partyGuide({player, camera, strip, navMap, format}) {
  for (const stale of document.querySelectorAll('#partyGuide')) stale.remove();
  const layer = document.createElement('div');
  layer.id = 'partyGuide';
  (document.getElementById('wui') || document.body).appendChild(layer);
  const markers = new Map(), active = [], blockers = [], screen = {};
  let dirty = true, lastFocus, width, height, inset, nextLayout = 0;
  const resize = () => { dirty = true; };
  const observer = new ResizeObserver(resize);
  observer.observe(strip);
  const watched = new WeakSet();
  window.addEventListener('resize', resize);

  function measure(focus, now) {
    // Read the controls together, never once per teammate. The strip grows
    // with travel buttons. Keep the rally shortcut below the final row.
    width = innerWidth; height = innerHeight;
    inset = layer.getBoundingClientRect();
    const bottom = strip.getBoundingClientRect().bottom;
    const quick = document.getElementById('coopRallyQuick');
    const top = Math.ceil(bottom) + 6;
    const rallyTop = bottom ? top+'px' : '';
    if (quick && quick.style.top !== rallyTop) quick.style.top = rallyTop;
    blockers.length = 0;
    for (const el of document.querySelectorAll(focus ? combatControls : fixed)) {
      // Prompts can appear or wrap between the periodic layout checks.
      if ((el.id === 'cfAct' || el.id === 'rescue') && !watched.has(el)) {
        observer.observe(el);
        watched.add(el);
      }
      const rect = el.getBoundingClientRect();
      if (rect.width && rect.height) blockers.push(rect);
    }
    lastFocus = focus; dirty = false; nextLayout = now + .35;
  }
  function create(nr) {
    const node = document.createElement('div');
    node.className = 'partyEdge';
    node.dataset.nr = nr;
    node.innerHTML = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 1 27 14 14 27 1 14Z" fill="#0b1119" stroke="currentColor"/><path class="needle" d="M14 4 20 19 14 16 8 19Z" fill="currentColor"/></svg><div><b></b><small></small></div>';
    layer.appendChild(node);
    const m = {node, name:node.querySelector('b'), text:node.querySelector('small'), needle:node.querySelector('.needle')};
    markers.set(nr,m);
    return m;
  }
  function place(m) {
    const w = width <= 355 ? 78 : 88, h = 34;
    const left = 6, right = inset.width-w-6;
    const top = lastFocus ? 126 : 79, bottom = inset.height-h-12;
    const vx = Math.sin(m.angle), vy = -Math.cos(m.angle);
    const ox = (left+right)/2, oy = (top+bottom)/2;
    const length = Math.min((right-ox)/Math.max(.001,Math.abs(vx)),(bottom-oy)/Math.max(.001,Math.abs(vy)));
    const targetX = ox+vx*length, targetY = oy+vy*length;
    let x, y, best = Infinity;
    const test = (cx,cy) => {
      if (cx < left || cx > right || cy < top || cy > bottom) return;
      if (Math.abs(cx-ox)<w/2+28 && cy+h>inset.height*.57 && cy<inset.height*.78) return;
      const score = (cx-targetX)**2+(cy-targetY)**2;
      if (score >= best) return;
      for (const r of blockers) if (rectHits(cx+inset.left,cy+inset.top,w,h,r)) return;
      best = score; x = cx; y = cy;
    };
    // Try the actual ray intersection first, then the closest clear space
    // along the perimeter. Keep the needle true even for stacked members.
    test(targetX,targetY);
    if (best > .01) {
      // Align with the inside edges of the upper panels when their gap
      // is almost exactly the width of one nameplate.
      for (let i=0;i<baseCount;i++) {
        const r = blockers[i];
        if (r.top > height*.35) continue;
        for (let j=0;j<3;j++) {
          test(r.right-inset.left+5,top+j*40);
          test(r.left-inset.left-w-5,top+j*40);
          if (vy < -.45) test(ox,r.bottom-inset.top+6+j*40);
        }
      }
      // The bottom edge often holds the entire dodge hint and skill arc.
      for (let i=left;i<=right;i+=10) { test(i,bottom-44); test(i,top+44); }
      for (let i=top;i<=bottom;i+=10) { test(left,i); test(right,i); }
      if (width <= 355 && Math.abs(vx) > .45) {
        const col = vx > 0 ? right-w-18 : left+w+6;
        for (let i=top;i+h<inset.height*.57;i+=10) test(col,i);
      }
      // Pack outward from the last marker without wasting gaps on short screens.
      for (let i=baseCount;i<blockers.length;i++) {
        const r = blockers[i];
        test(r.left-inset.left,r.top-inset.top-h-6);
        test(r.left-inset.left,r.bottom-inset.top+6);
      }
      for (let i=left;i<=right;i+=10) { test(i,top); test(i,bottom); }
    }
    if (m.node.hidden !== (x == null)) m.node.hidden = x == null;
    if (x == null) return;
    x = Math.round(x); y = Math.round(y);
    blockers.push({left:x+inset.left,top:y+inset.top,right:x+inset.left+w,bottom:y+inset.top+h});
    const deg = Math.round(m.angle*180/Math.PI);
    if (m.deg !== deg) { m.needle.style.transform = 'rotate('+deg+'deg)'; m.deg=deg; }
    if (m.x !== x || m.y !== y) {
      m.node.style.transform = 'translate3d('+x+'px,'+y+'px,0)';
      m.x=x; m.y=y;
    }
    const pos = vx > .45 ? 'east' : vx < -.45 ? 'west' : vy < 0 ? 'north' : 'south';
    if (m.node.dataset.side !== pos) m.node.dataset.side = pos;
  }
  let baseCount = 0;
  function begin(now, hide) {
    active.length = 0;
    for (const m of markers.values()) m.used = false;
    if (layer.hidden !== !!hide) { layer.hidden = !!hide; dirty = true; }
    if (hide) return;
    const focus = document.body.classList.contains('shBossFocus');
    if (dirty || focus !== lastFocus || now >= nextLayout) {
      measure(focus,now);
      baseCount = blockers.length;
    }
    blockers.length = baseCount;
  }
  function add(nr,r,name,distance,ground) {
    if (layer.hidden || !inset?.width || (lastFocus && r.state !== 'downed')) return;
    // Project a point on the body, not a far-away bent piece of terrain.
    if (distance < 40) camera.worldToScreen(r.x,ground+1.25,r.z,screen);
    const near = distance < 40 && r.actor?.root.visible !== false && screen.vis;
    if (distance < 1 || (near && screen.x >= 10 && screen.x <= width-10 &&
        screen.y >= 36 && screen.y < height-12)) return;
    const key = String(nr);
    const m = markers.get(key) || create(key);
    m.used = true;
    m.angle = bearing(r.x-player.x,r.z-player.z,camera.yaw || 0);
    const state = condition(r.state), tracked = navMap?.trackedParty() === nr;
    m.rank = state === 'Downed' ? 0 : tracked ? 1 : 2;
    m.node.classList.toggle('tracked',tracked);
    if (m.node.dataset.state !== state) m.node.dataset.state = state;
    if (m.name.textContent !== name) m.name.textContent = name;
    const label = (state === 'Downed' ? '✚ ' : state === 'Dead' ? '† ' : '') + format(distance);
    if (m.text.textContent !== label) m.text.textContent = label;
    const aria = name+', '+(state ? state+', ' : '')+format(distance);
    if (aria !== m.aria) { m.node.setAttribute('aria-label',aria); m.aria = aria; }
    active.push(m);
    return true;
  }
  function clear() {
    for (const m of markers.values()) m.node.remove();
    markers.clear();
    active.length = 0;
    for (const el of layer.querySelectorAll('.partyEdge')) el.remove();
  }
  function finish() {
    const live = new Set();
    for (const [nr,m] of markers) {
      if (!m.used) { m.node.remove(); markers.delete(nr); }
      else live.add(m.node);
    }
    for (const el of layer.querySelectorAll('.partyEdge')) if (!live.has(el)) el.remove();
    if (active.length > 1) active.sort((a,b)=>a.rank-b.rank);
    for (const m of active) place(m);
  }
  const count = () => layer.querySelectorAll('.partyEdge').length;
  return {begin,add,finish,resize,clear,count};
}
