import * as T from 'three';

// One seamless 256² mask shared by the character and every remote instance.
// Pack broad stains, fine pitting and two sides of scored metal into RGBA.
let mask;
export function surface() {
  if (mask) return mask;
  let seed = 5138;
  function rnd() {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const size = 256, pixels = new Uint8Array(size*size*4);
  const field = new Float32Array(size*size);
  for (let n=4,gain=0.83;n<=128;n*=2,gain*=0.77) {
    const grid = Float32Array.from({ length:n*n },()=>rnd()-.5);
    for(let y=0;y<size;y++){
      const iy=y*n/size, a=(iy|0)*n, b=(a+n)%(n*n), f=iy%1, v=f*f*(3-2*f);
      for(let x=0;x<size;x++){
        const ix=x*n/size, i=ix|0, j=(i+1)%n, t=ix-i, u=t*t*(3-2*t);
        field[y*size+x]+=gain*((1-v)*((1-u)*grid[a+i]+u*grid[a+j])+v*((1-u)*grid[b+i]+u*grid[b+j]));
      }
    }
  }
  for(let i=0;i<field.length;i++){
    pixels[i*4]=Math.min(255,Math.max(0,128+192*field[i]));
    pixels[i*4+1]=rnd()*255;
  }
  for(let i=0;i<220;i++) {
    const x=rnd()*size, y=rnd()*size, angle=rnd()*3.14;
    const cs=Math.cos(angle),sn=Math.sin(angle),len=2+38*rnd()**3;
    for(let k=0;k<len;k+=.5){
      const cut=(.45+.55*rnd())*Math.sin(k/len*3.14)*255;
      for(let d=0;d<=1;d++){
        const xx=Math.floor(x+k*cs-d*sn)&255, yy=Math.floor(y+k*sn+d*cs)&255;
        const p=(yy*size+xx)*4+2+d;
        pixels[p]=Math.max(pixels[p],cut);
      }
    }
  }
  mask = new T.DataTexture(pixels,size,size,T.RGBAFormat);
  mask.wrapS=mask.wrapT=T.RepeatWrapping;mask.generateMipmaps=true;
  mask.magFilter=T.LinearFilter;mask.minFilter=T.LinearMipmapLinearFilter;
  mask.needsUpdate=true;
  return mask;
}

