'use strict';
// The camera only changes the projection. Geometry and vertex indices survive each drag.
const FBRaster=(()=>{
 const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
 function prepare(tris,split=-1){
  const lookup=new Map(),points=[],faces=new Uint32Array(tris.length*3),styles=new Float64Array(tris.length*6);
  let count=0;
  let moving=-1,indexOfTri=0;
  for(const tri of tris){
   if(indexOfTri++===split){moving=points.length;lookup.clear()}
   const [a,b,c,n,rgb]=tri;
   if((a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2])||(a[0]===c[0]&&a[1]===c[1]&&a[2]===c[2])||(b[0]===c[0]&&b[1]===c[1]&&b[2]===c[2]))continue;
   for(let i=0;i<3;i++){
    const pt=tri[i],key=pt[0]+','+pt[1]+','+pt[2];
    let index=lookup.get(key);
    if(index===undefined){index=points.length;lookup.set(key,index);points.push(pt[0],pt[1],pt[2])}
    faces[count*3+i]=index;
    styles[count*6+i]=n[i];styles[count*6+i+3]=rgb[i];
   }
   count++;
  }
  return {moving,xyz:Float64Array.from(points),screen:new Float64Array(points.length),faces,styles,count};
 }
 // Rasterize only horizontal spans inside the triangle, including subpixel-thin
 // traces. Use the half-open coverage rule so shared edges never leave a crack.
 function paint(scene,frame,xAxis,yAxis,eye,zoom,dx,dy){
  const {xyz,screen,faces,styles,count}=scene,{w,h,pixels,depth}=frame;
  pixels.fill(0);depth.fill(-Infinity);
  const [xx,xy,xz]=xAxis,[yx,yy,yz]=yAxis,[ex,ey,ez]=eye;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(let i=0;i<xyz.length;i+=3){
   const moving=scene.moving>=0&&i>=scene.moving,dh=moving?scene.lift:0;
   const a=xyz[i],b=xyz[i+1],c=xyz[i+2],x=xx*a+xy*b+xz*c,y=-(yx*a+yy*b+yz*c);
   if(moving){const xx1=x+xz*scene.travel,yy1=y-yz*scene.travel;
    left=Math.min(left,xx1);right=Math.max(right,xx1);top=Math.min(top,yy1);bottom=Math.max(bottom,yy1)}
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   screen[i]=x+xz*dh;screen[i+1]=y-yz*dh;screen[i+2]=ex*a+ey*b+ez*(c+dh);
  }
  const scale=.91*zoom*Math.min(w/(right-left),h/(bottom-top));
  const cx=w*.5+dx-(left+right)*scale*.5,cy=h*.5+dy-(top+bottom)*scale*.5;
  if(scene.moving>=0)scene.projection={cx,cy,scale};
  for(let i=0;i<screen.length;i+=3){screen[i]=screen[i]*scale+cx;screen[i+1]=screen[i+1]*scale+cy}
  const lx=.26*yx-.16*xx+.12*ex,ly=.26*yy-.16*xy+.12*ey,lz=.26*yz-.16*xz+.12*ez;
  for(let i=0;i<count*3;i+=3){
   const j=2*i,nx=styles[j],ny=styles[j+1],nz=styles[j+2];
   if(nx*ex+ny*ey+nz*ez<=0)continue;
   let a=faces[i],b=faces[i+1],c=faces[i+2],swap;
   if(screen[a+1]>screen[b+1]){swap=a;a=b;b=swap}
   if(screen[b+1]>screen[c+1]){swap=b;b=c;c=swap}
   if(screen[a+1]>screen[b+1]){swap=a;a=b;b=swap}
   const y0=screen[a+1],y1=screen[b+1],y2=screen[c+1];
   const start=Math.max(0,Math.ceil(y0)),end=Math.min(h,Math.ceil(y2));
   if(start>=end)continue;
   const x0=screen[a],x1=screen[b],x2=screen[c];
   if(Math.max(x0,x1,x2)<0||Math.min(x0,x1,x2)>=w)continue;
   const z0=screen[a+2],z1=screen[b+2],z2=screen[c+2];
   const slope=(x2-x0)/(y2-y0),dz=(z2-z0)/(y2-y0),span=x1-x0-(y1-y0)*slope;
   if(Math.abs(span)<1e-9)continue;
   const grad=(z1-z0-(y1-y0)*dz)/span;
   const light=.76+nx*lx+ny*ly+nz*lz;
   const r=Math.min(255,styles[j+3]*light+.5)|0,g=Math.min(255,styles[j+4]*light+.5)|0,bv=Math.min(255,styles[j+5]*light+.5)|0;
   const color=littleEndian?(0xff000000|bv<<16|g<<8|r):(r<<24|g<<16|bv<<8|255);
   for(let half=0;half<2;half++){
    const first=half?Math.max(start,Math.ceil(y1)):start,last=half?end:Math.min(end,Math.ceil(y1));
    if(first>=last)continue;
    const short=half?(x2-x1)/(y2-y1):(x1-x0)/(y1-y0);
    for(let y=first;y<last;y++){
     const edge=x0+(y-y0)*slope,other=x1+(y-y1)*short;
     const lo=Math.max(0,Math.ceil(Math.min(edge,other))),hi=Math.min(w,Math.ceil(Math.max(edge,other)));
     let d=z0+(y-y0)*dz+(lo-edge)*grad;
     for(let k=y*w+lo,limit=y*w+hi;k<limit;k++,d+=grad){
      if(d>=depth[k]){depth[k]=d;pixels[k]=color}
     }
    }
   }
  }
 }
 function renderer(canvas,ctx){
  // Reuse the two buffers across mouse gestures. Only sampling density changes,
  // never the checked geometry, the projection axes, or the part visibility.
  const cache=[];
  let slow=0,compact=false;
  return (scene,moving,xAxis,yAxis,eye,zoom,dx,dy)=>{
   const start=performance.now(),dpr=window.devicePixelRatio||1;
   // Keep full quality until multiple expensive frames in one gesture. Never
   // switch back and forth mid-drag, and always resolve the final frame at 2x+.
   if(!moving){slow=0;compact=false}
   const ratio=compact?Math.min(1.5,Math.max(1,dpr)):Math.min(2.5,Math.max(2,dpr));
   const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
   if(!w||!h)return;
   const slot=+compact;
   if(cache[slot]?.w!==w||cache[slot].h!==h){
    const image=ctx.createImageData(w,h);
    cache[slot]={w,h,image,pixels:new Uint32Array(image.data.buffer),depth:new Float32Array(w*h)};
   }
   const target=cache[slot];
   paint(scene,target,xAxis,yAxis,eye,zoom,dx*ratio,dy*ratio);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   ctx.putImageData(target.image,0,0);
   if(moving&&!compact){
    slow=performance.now()-start>10?slow+1:Math.max(0,slow-1);
    if(slow>=2)compact=true;
   }
  };
 }
 return {prepare,paint,renderer};
})();
if(typeof module!=='undefined')module.exports=FBRaster;
