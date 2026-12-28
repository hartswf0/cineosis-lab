/* Frame arithmetic is integer throughout. The mix is continuous and independent of picture rolls. */
'use strict';
const C=(()=>{
 const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)), cells=16*12;
 function range(d,a,i){
  const l=d.events[i-1],r=d.events[i],next=d.events[i+1];
  return [Math.max(-r.pre,1-l.frames+a[i-1]),Math.min(l.post,r.frames-1+(next?a[i+1]:0))];
 }
 function valid(d,a) {
  return !!(Array.isArray(a)&&a.length===d.events.length&&a[0]===0&&a.every((x,i)=>{
    if(i===0)return true;
    let [l,r]=range(d,a,i);return Number.isInteger(x)&&x>=l&&x<=r;
  }));
 }
 function frame(d,a,f) {
  f=clamp(Math.floor(f),0,d.frames-1);let i=0;
  for(let j=1;j<a.length&&d.events[j].at+a[j]<=f;j++)i=j;
  const e=d.events[i],rel=f-e.at+e.pre;
  return {i,e,f,rel,id:e.offset+rel,src:e.src[rel]};
 }
 const signed=u=>u>127?u-256:u;
 function block(bytes,j,x,y){
  const p=(j*cells+y*16+x)*5;
  return {vx:signed(bytes[p])/16,vy:signed(bytes[p+1])/16,delta:bytes[p+2],luma:bytes[p+3],texture:bytes[p+4]};
 }
 function contains(x,y,roi){
  return roi? Math.abs(x-roi.x)<=1 && Math.abs(y-roi.y)<=1:true;
 }
 function measure(d,j0,j1,roi) {
  let xsum=0,ysum=0,energy=0,delta=0,n=0,active=0,weight=0,lum=0;
  let field=new Float32Array(cells);
  for(let j=j0;j<=j1;j++){
   for(let y=0;y<12;y++) for(let x=0;x<16;x++){
    if(!contains(x,y,roi))continue;
    const b=block(d.flow,j,x,y),m=Math.hypot(b.vx,b.vy);
    const w=Math.min(1,b.texture/16)*Math.min(1,b.delta/8);
    xsum+=b.vx*w;ysum+=b.vy*w;energy+=m*w;weight+=w;delta+=b.delta;lum+=b.luma;
    field[y*16+x]+=m*w;n++;
    if(m>.25&&b.delta>=3)active++;
   }
  }
  const W=weight||1;
  return {dx:xsum/W,dy:ysum/W,speed:energy/W,coherence:Math.hypot(xsum,ysum)/(energy||1),active:active/(n||1),delta:delta/(n||1),luma:lum/(n||1),samples:j1-j0+1,field};
 }
 function pair(d,a,i,roi){
  const at=d.events[i].at+a[i],out=frame(d,a,at-1),inc=frame(d,a,at);
  const before=at-(out.e.at+a[i-1]),after=(d.events[i+1]?d.events[i+1].at+a[i+1]:d.frames)-at;
  // Only actual within-shot pairs. Never use hidden handles to judge a two-frame cut.
  const L=measure(d,out.id-Math.min(5,before-1)+1,out.id,roi);
  const R=measure(d,inc.id+1,inc.id+Math.min(5,after-1),roi);
  let p=0,q=0,r=0;
  for(let k=0;k<cells;k++){
   p+=L.field[k]*R.field[k];q+=L.field[k]*L.field[k];r+=R.field[k]*R.field[k];
  }
  const area=p/(Math.sqrt(q*r)||1);
  const ok=v=>v.samples&&v.speed>=.15&&v.coherence>.32&&v.active>.012;
  const both=!!(ok(L)&&ok(R));
  const dot=both?clamp((L.dx*R.dx+L.dy*R.dy)/(Math.hypot(L.dx,L.dy)*Math.hypot(R.dx,R.dy)),-1,1):null;
  const angle=both?Math.round(Math.acos(dot)*180/Math.PI):null;
  const balance=Math.abs(Math.log((L.speed+.1)/(R.speed+.1)));
  const score=(both?.5*dot:0)+.32*area-.22*balance-.1*Math.abs(L.active-R.active);
  return {at,L,R,out,inc,angle,dot,area,both,score,okL:!!ok(L),okR:!!ok(R),before,after};
 }
 function choices(d,a,i,roi){
  let [l,h]=range(d,a,i),o=[],b=a.slice();
  for(let z=l;z<=h;z++){
   b[i]=z;let p=pair(d,b,i,roi);
   if(p.L.samples&&p.R.samples)o.push({z,p,score:p.score});
  }
  return o.sort((u,v)=>v.score-u.score||Math.abs(u.z)-Math.abs(v.z));
 }
 function timeline(d,a,mix){
  return d.events.map((e,i)=>{
   const start=e.at+a[i],end=i+1<a.length?d.events[i+1].at+a[i+1]:d.frames;
   const from=e.pre+a[i],to=from+end-start;
   const {offset,src,pre,post,crop,...rest}=e;
   let window=crop;
   if(Array.isArray(crop?.[0]))window=Array.from({length:to-from},(_,j)=>crop[clamp(from+j-pre,0,crop.length-1)]);
   return {...rest,at:start,frames:end-start,srcIn:src[from],srcLast:src[to-1],sourceFrames:src.slice(from,to),crop:window};
  });
 }
 return {clamp,signed,range,valid,frame,block,contains,measure,pair,choices,timeline};
})();
if(typeof module!=='undefined')module.exports=C;
