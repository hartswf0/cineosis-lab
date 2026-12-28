/* A live search over signed fields, independent of CLIP, titles, and source order.
   Six samples per second, 18 per window. 112 scalars per time sample.
   Retina coordinates: 4 x 3 blocks. Left/top positive in the array index,
   dx right and dy down positive in field values. No reflection or reversed time. */
'use strict';
const Motion=(()=>{
 const D=112,T=18,L=6;
 const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
 function unpack(file,n){
  if(file.byteLength!==D*(4+n*T))throw Error('Wrong temporal index');
  const s=new Float32Array(file,0,D),v=new Int8Array(file,4*D);
  const result=new Float32Array(v.length);
  for(let k=0;k<v.length;k++)result[k]=s[k%D]*v[k];
  return result
 }
 const ptr=(i,t)=>(T*i+t)*D;
 const magnitude=(a,p,k)=>a[p+52+k];
 function profile(a,id,cell=-1){
  const r=[];
  for(let t=0;t<T;t++){
   let p=ptr(id,t),e=0;
   for(let k=0;k<12;k++)e+=magnitude(a,p,k)*weight(k,cell);
   r.push(e);
  }
  return r
 }
 function weight(k,spot){
  if(spot<0)return 1/12;
  const d2=((k%4)-(spot%4))**2+((k/4|0)-(spot/4|0))**2;
  return d2===0?1:d2<=1?.19:d2<=2?.06:.008
 }
 function search(field,items,id,begin,spot=-1,allowSelf=false){
  const w=Float64Array.from({length:12},(_,k)=>weight(k,spot)),W=w.reduce((x,y)=>x+y,0);
  const qo=ptr(id,begin),list=[];
  let qmove=0;
  for(let f=0;f<L;f++)for(let k=0;k<12;k++)qmove+=w[k]*magnitude(field,qo+f*D,k);
  if(qmove/W/L<.10)return [];
  for(let i=0;i<items.length;i++){
   if(items[i].g===items[id].g&&(!allowSelf||i!==id))continue;
   let best=-Infinity,start=0;
   for(let j=0;j<=T-L;j++){
    let aa=0,bb=0,ab=0,ee=0,ff=0,ef=0,gg=0,hh=0,gh=0,A=0,B=0,AA=0,BB=0,AB=0;
    for(let f=0;f<L;f++){
     let p=qo+f*D,q=ptr(i,j+f),ma=0,mb=0;
     for(let k=0;k<12;k++){
      let ww=w[k];
      let ax=field[p+k],ay=field[p+k+12],bx=field[q+k],by=field[q+k+12];
      let ar=field[p+k+26],as=field[p+k+38],br=field[q+k+26],bs=field[q+k+38];
      aa+=ww*(ax*ax+ay*ay+ar*ar+as*as);bb+=ww*(bx*bx+by*by+br*br+bs*bs);
      ab+=ww*(ax*bx+ay*by+ar*br+as*bs);
      let e=magnitude(field,p,k),v=magnitude(field,q,k),a=field[p+k+64],b=field[q+k+64];
      ee+=ww*(e*e+a*a);ff+=ww*(v*v+b*b);ef+=ww*(e*v+a*b);
      ma+=ww*e;mb+=ww*v;
      let g=field[p+k+88],h=field[q+k+88];
      gg+=ww*g*g;hh+=ww*h*h;gh+=ww*g*h;
     }
     A+=ma;B+=mb;AA+=ma*ma;BB+=mb*mb;AB+=ma*mb
    }
    if(B/(W*L)<.09)continue;
    const dir=ab/Math.sqrt(aa*bb+1e-8),area=ef/Math.sqrt(ee*ff+1e-8);
    const profile=(AB-A*B/L)/Math.sqrt(Math.max(0,(AA-A*A/L)*(BB-B*B/L))+.0001*W**4);
    const shape=gh/Math.sqrt(gg*hh+1e-8);
    const score=.52*dir+.19*area+.19*profile+.10*shape-.094*Math.abs(Math.log((A+W*.3)/(B+W*.3)));
    if(score>best){best=score;start=j}
   }
   if(best>-Infinity)list.push({i,start,score:best})
  }
  list.sort((u,v)=>v.score-u.score||u.i-v.i);
  let seen=new Set(),res=[];
  for(const hit of list){
   let g=items[hit.i].g;if(seen.has(g))continue;
   seen.add(g);res.push(hit);if(res.length===18)break
  }
  return res
 }
 function span(hit,q,beat,start,splice,enter=null,editing=true){
  const width=beat?12:36,a=beat?start*2:0,originB=beat?hit.start*2:0;
  const cut=clamp(splice,1,width-1),incoming=clamp(enter??cut,0,width-1);
  const len=editing?cut+width-incoming:width,b=editing?originB+incoming-cut:originB;
  return {a,b,width,len,cut,originB,incoming,parts:[{id:q,from:a,to:a+cut},{id:hit.i,from:originB+incoming,to:originB+width}]}
 }
 return {ptr,unpack,search,profile,span,clamp}
})();
if(typeof module==='object')module.exports=Motion;
