import * as T from 'three';

// The eye is behind the player. On this curved terrain the crest moves
// with camera pitch, elevation and party zoom. Let depth testing and the
// existing terrain visibility tests hide the grass, just as they hide trees.
// This guard band is past the usual crest (~19 m), even at wide zoom.
export const grassFade = 'smoothstep(36.,42.,dist)';
const tileSize=4, radius=52, nearby=24;
const key=(x,z)=>x*65536+z;

// A world-aligned tile is shared by the fine blades and the taller plants.
// Populate visible tiles lazily. Keep the inner ring for stable contact
// shadows even if the player turns away from a patch of grass.
export class GrassHorizon {
  constructor(height){
    this.height=height;
    this.tiles=new Map();
    this.revision=0;
  }
  bounds(i,j){
    let low=Infinity,high=-Infinity;
    for(let x=i-2;x<=i+tileSize+2;x+=2)for(let z=j-2;z<=j+tileSize+2;z+=2){
      const h=this.height(x,z);
      low=Math.min(low,h);high=Math.max(high,h);
    }
    return new T.Box3(new T.Vector3(i-2,low-1.5,j-2),new T.Vector3(i+tileSize+2,high+1.6,j+tileSize+2));
  }
  update(x,z,sight){
    const cx=Math.round(x/tileSize)*tileSize,cz=Math.round(z/tileSize)*tileSize;
    if(cx!==this.x||cz!==this.z){
      this.x=cx;this.z=cz;this.revision++;
      const next=new Map();
      for(let i=cx-radius;i<cx+radius;i+=tileSize)for(let j=cz-radius;j<cz+radius;j+=tileSize){
        const d2=(i+2-cx)**2+(j+2-cz)**2;
        if(d2>radius*radius)continue;
        const id=key(i,j);
        const patch=this.tiles.get(id)??{i,j,box:this.bounds(i,j)};
        patch.close=d2<=nearby*nearby;
        next.set(id,patch);
      }
      this.tiles=next;
    }
    for(const p of this.tiles.values())p.visible=!sight?.enabled||sight.visible(p.box);
  }
  tileAt(x,z){
    return this.tiles.get(key(Math.floor(x/tileSize)*tileSize,Math.floor(z/tileSize)*tileSize));
  }
}

// One draw per layer. Grow only to the high-water mark of what the camera
// can actually see. A turn reuses generated vertices and the common prefix
// of the previous draw, with no re-upload at all on an unchanged view.
export function grassBatch(mesh){
  const format=mesh.geometry.attributes;
  const names=Object.keys(format);
  let geo,capacity=0,previous=[],next=[];
  function section(start,end){
    const count=end-start;
    const data={count};
    for(const name of names)data[name]=format[name].array.slice(start*3,end*3);
    const pos=data.position;
    const box=data.box=new T.Box3();
    for(let i=0;i<pos.length;i+=3){
      box.min.x=Math.min(box.min.x,pos[i]);box.max.x=Math.max(box.max.x,pos[i]);
      box.min.y=Math.min(box.min.y,pos[i+1]);box.max.y=Math.max(box.max.y,pos[i+1]);
      box.min.z=Math.min(box.min.z,pos[i+2]);box.max.z=Math.max(box.max.z,pos[i+2]);
    }
    box.min.y-=1.3;
    return data;
  }
  // Bound small strips separately so a visible tip at the crest does
  // not pull an entire tile of hidden triangles into the draw.
  function capture(count,ends=[count]){
    const parts=[];
    let start=0;
    for(const end of ends){
      if(end>start)parts.push(section(start,end));
      start=end;
    }
    return parts;
  }
  function include(parts,sight){
    for(const data of parts)if(!sight?.enabled||sight.visible(data.box))next.push(data);
  }
  function draw(){
    let count=0,prefix=0;
    for(let i=0;i<next.length;i++){
      if(count===prefix&&previous[i]===next[i])prefix+=next[i].count;
      count+=next[i].count;
    }
    if(!geo||count>capacity){
      geo?.dispose();
      geo=new T.BufferGeometry();
      capacity=T.MathUtils.ceilPowerOfTwo(Math.max(1024,count));
      for(const name of names){
        const a=format[name];
        const attr=new T.BufferAttribute(new a.array.constructor(capacity*3),3,a.normalized);
        geo.setAttribute(name,attr.setUsage(T.DynamicDrawUsage));
      }
      prefix=0;
    }
    if(prefix<count){
      for(const name of names){
        const attr=geo.attributes[name];
        let offset=0;
        for(const tile of next){
          if(offset>=prefix)attr.array.set(tile[name],offset*3);
          offset+=tile.count;
        }
        attr.clearUpdateRanges();
        attr.addUpdateRange(3*prefix,3*(count-prefix));
        attr.needsUpdate=true;
      }
    }
    geo.setDrawRange(0,count);
    mesh.geometry=geo;
    const tmp=previous;previous=next;next=tmp;next.length=0;
  }
  return {capture,include,draw};
}
