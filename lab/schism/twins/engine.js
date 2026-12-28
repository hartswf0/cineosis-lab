/* Shared by the director and the on-device search worker. All positions are
   ticks of 1/6 second. The scoring layer sees only samples and source groups. */
const Focus=typeof module!=="undefined"?require("./lens.js"):Lens
const Engine=(()=>{
let db,F,groups,pool,breaks,relaxed;
const clamp=(x,l=0,r=1)=>Math.min(r,Math.max(l,x)),abs=Math.abs,hyp=Math.hypot
const scales=[20,20,120,120,32,32,32,32,22,420,120,270,120,120]
function init(meta,data,lens,extra=[]){
 if(lens.length!==meta.count*32)throw Error("Incomplete track field")
 Focus.init(meta.clips,lens)
 db=meta;let N=db.count;if(data.length!==N*74)throw Error("Incomplete scan")
 const raw=new Int8Array(data.buffer,data.byteOffset,data.length)
 F=new Float32Array(N*62)
 for(let i=0;i<N;i++){
  let k=i*74,p=i*62
  for(let j=0;j<14;j++)F[p+j]=raw[k+j]/scales[j]
  for(let j=0;j<24;j++)F[p+14+j]=raw[k+14+j]/18
  for(let j=0;j<12;j++){F[p+38+j]=(data[k+38+j]>>4)/15;F[p+50+j]=(data[k+38+j]&15)/65}
 }
 // Keep the full 8 by 6 luminance field separately.
 L=new Float32Array(N*48)
 for(let i=0;i<N;i++)for(let j=0;j<24;j++){
  let v=data[i*74+50+j];L[i*48+2*j]=(v>>4)/15;L[i*48+2*j+1]=(v&15)/15
 }
 pool=[];groups=[];relaxed=new Map();breaks=new Uint32Array(N+1)
 for(let c of db.clips){
  for(let j=0;j<c.len;j++){
   let n=c.off+j, k=n*62, delta=F[k+9],rel=F[k+10]
   let hard=delta>.20||(delta>.115&&rel<.39)
   if(j+1<c.len&&delta>.06){
    let sq=0
    for(let u=n*48;u<n*48+48;u++)sq+=(L[u]-L[u+48])**2
    hard=hard||sq>1.1||(sq>.42&&rel<.32)
   }
   breaks[n+1]=breaks[n]+(+hard)
  }
 }
 // Align flow to the estimated similarity camera. Leave unmodified samples
 // available to draw measured screen vectors on the original image.
 original=F.slice()
 Focus.correct(F,L)
 for(let [i,c] of db.clips.entries()){
  groups.push(c.source)
  let opts=[],min=Math.min(8,c.len)
  if(min<5)continue
  // A fast, continuous movement can trip the cut detector on every
  // window. If this removes a whole transfer, recheck against the
  // typical change in that transfer and retain one-second spans.
  let usable=false
  for(let k=c.off;k<=c.off+c.len-min;k++)if(breaks[k+min]===breaks[k]){usable=true;break}
  if(!usable){
   const local=new Uint32Array(c.len+1)
   relaxed.set(i,local)
   const base=c.off,changes=[]
   for(let j=base;j<base+c.len;j++)changes.push(F[j*62+9])
   const mid=changes.sort((a,b)=>a-b)[Math.floor(c.len/2)]
   const threshold=clamp(1.65*mid+.025,.115,.20)
   for(let j=base;j<base+c.len;j++){
    const delta=F[j*62+9],rel=F[j*62+10]
    const hard=delta>.20||delta>threshold&&rel<.45
    local[j-base+1]=local[j-base]+(+hard)
   }
  }
  // Score every legal onset at different time scales, keep distinct peaks.
  for(let d of (usable?[...new Set([min,12,16,21,26])]:[6,8,12,16,21]))for(let t=0;t+d<=c.len;t++){
   if(!legal(i,t,d))continue
   let act=0,contrast=0,conf=0,mass=0,max=0,diff=0,power=0,tear=0,drift=0,dim=0
   for(let j=0;j<d;j++){
    let p=(c.off+t+j)*62,e=F[p+8],h=F[p+9]
    act+=e;contrast+=F[p+11];conf+=F[p+10];mass+=abs(F[p+4])+abs(F[p+5])+abs(F[p+6])+abs(F[p+7])
    max=Math.max(max,e);diff+=h;power+=e*e;tear=Math.max(tear,h);drift+=hyp(F[p],F[p+1]);dim+=F[p+12]<.08||F[p+12]>.92?1:0
   }
   let v=act/d,sd=Math.sqrt(Math.max(0,power/d-v*v)),q=conf/d,ct=contrast/d
   let interest=.22*clamp(v/1.1)+.21*clamp(sd/.65)+.21*clamp(mass/(act+.12))+.17*clamp((ct-.07)/.17)+.12*clamp(q/.55)+.07*clamp(diff/d/.055)
   interest-=.28*clamp((tear-.12)/.14)+.25*dim/d+.13*clamp((drift/d-1.3)/2)+.16*clamp((.25-q)/.22)
   if(t===0||t+d===c.len)interest-=.015
   if(!usable)interest-=.12
   if(d<11)interest-=.045
   if(v<.065||ct<.06||q<.12)interest-=.4
   opts.push({i,t,d,s:interest})
  }
  opts.sort((a,b)=>b.s-a.s)
  let keep=[]
  for(let e of opts){
   if(!keep.some(b=>abs(e.t+e.d/2-b.t-b.d/2)<Math.min(b.d,e.d)*.58)){
    keep.push(e);pool.push(describe(e))
    if(keep.length>=Math.ceil(c.len/10))break
   }
  }
 }
 const seen=new Set(pool.map(e=>[e.i,e.t,e.d].join()))
 for(let e of extra){
  const key=[e.i,e.t,e.d].join()
  if(!seen.has(key)&&legal(e.i,e.t,e.d)){
   pool.push(describe(e));seen.add(key)
  }
 }
 return pool
}
let L,original;
function phase(i,a,b){
 let o=db.clips[i].off,z=new Float32Array(116)
 for(let j=a;j<b;j++){
  let p=(o+j)*62
  for(let k=0;k<62;k++)z[k]+=F[p+k]
  for(let k=0;k<48;k++)z[62+k]+=L[(o+j)*48+k]
 }
 for(let k=0;k<110;k++)z[k]/=b-a
 let norm=0
 for(let k=62;k<110;k++){z[k]-=z[12];norm+=z[k]*z[k]}
 norm=Math.sqrt(norm+.005)
 for(let k=62;k<110;k++)z[k]/=norm
 // Change of distance between opposing sides, cross-axis shear and
 // the separation of activity from the centre. Only use supported pairs.
 let spreadX=0,spreadY=0,shearX=0,shearY=0,qx=0,qy=0,outer=0,inner=0
 for(let j=0;j<12;j++){
  const col=j%4,row=Math.floor(j/4)
  if(col<2){
   let o=j+3-2*col,q=Math.min(z[38+j],z[38+o])
   spreadX+=q*(z[14+o]-z[14+j]);shearX+=q*(z[26+o]-z[26+j]);qx+=q
  }
  if(row===0){
   let q=Math.min(z[38+j],z[46+j]);qy+=q
   spreadY+=q*(z[34+j]-z[26+j]);shearY+=q*(z[22+j]-z[14+j])
  }
  if(row===1&&(col===1||col===2))inner+=z[50+j]/2;else outer+=z[50+j]/10
 }
 z[110]=spreadX/(qx+.45);z[111]=spreadY/(qy+.35)
 z[112]=shearX/(qx+.45);z[113]=shearY/(qy+.35)
 z[114]=(inner-outer)/(inner+outer+.025)
 z[115]=(z[3]*z[3]+z[2]*z[2])**.5
 return z
}
function describe(e){
 if(e.ph)return e
 let {i,t,d}=e,u=t+Math.round(d/3),v=t+Math.round(2*d/3)
 return {...e,lens:Focus.measure(i,t,d),ph:[phase(i,t,u),phase(i,u,v),phase(i,v,t+d)],enter:phase(i,t,t+2),exit:phase(i,t+d-2,t+d)}
}
function layout(x,y){let dot=0;for(let j=62;j<110;j++)dot+=x[j]*y[j];return dot}
function direction(x,y){
 let dot=0,a=.035,b=.035
 for(let j=4;j<=7;j++){dot+=x[j]*y[j];a+=x[j]*x[j];b+=y[j]*y[j]}
 return dot/Math.sqrt(a*b)
}
function cells(x,y){
 let dot=0,a=.12,b=.12,c=0,d=.0002,e=.0002
 for(let j=0;j<12;j++){
  let q=Math.min(x[38+j],y[38+j])
  let u=x[14+j]-x[0],v=x[26+j]-x[1],s=y[14+j]-y[0],t=y[26+j]-y[1]
  dot+=q*(u*s+v*t);a+=q*(u*u+v*v);b+=q*(s*s+t*t)
  let h=x[50+j],k=y[50+j];c+=h*k;d+=h*h;e+=k*k
 }
 return [.72*dot/Math.sqrt(a*b)+.28*direction(x,y),c/Math.sqrt(d*e)]
}
const weights=[[.26,.08,.07,.07,.14,.04,.08,.13,.13],[.07,.22,.04,.04,.1,.04,.07,.34,.08],[.10,.06,.26,.11,.10,.04,.06,.12,.15]]
function score(a,b,m,details=false){
 const x=a.exit,y=b.enter,dir=direction(x,y),shape=layout(x,y)
 let f=0,l=0,h=0,r=0,p=0,q=0,g=0,aa=.25,bb=.25,ab=0
 for(let k=0;k<3;k++){
  const u=a.ph[k],v=b.ph[k],z=cells(u,v)
  f+=z[0];h+=z[1];l+=layout(u,v)
  for(let t=110;t<=115;t++){
   let x=u[t],y=v[t]
   if(t===115){x-=.24;y-=.24}
   ab+=x*y;aa+=x*x;bb+=y*y
  }
  r+=abs(Math.log((u[8]+.18)/(v[8]+.18)))

  if(k){let du=u[8]-a.ph[k-1][8],dv=v[8]-b.ph[k-1][8];p+=du*dv;q+=du*du;g+=dv*dv}
 }
 let pulse=p/Math.sqrt((q+.065)*(g+.065))
 let seam=.36*dir+.32*abs(shape)+.20*cells(x,y)[0]+.12*(1-clamp(abs(x[12]-y[12])*2))
 let rel=[f/3,abs(l/3),pulse,h/3-.26*r/3,seam,b.s||0,ab/Math.sqrt(aa*bb)]
 const u=a.lens,v=b.lens
 // Contour position and size after reframing. Avoid rewarding two weak fits.
 const confidence=Math.sqrt(u.lock*v.lock)
 const size=clamp(1-abs(Math.log((u.fr+2)/(v.fr+2))))
 const enclosure=clamp(confidence*1.65)*(.56+.28*size+.16*clamp(1-abs(u.rim-v.rim)))
 const action=.4*Math.exp(-abs(u.motion-v.motion)*.42)+.32*Math.exp(-abs(u.fg/(u.bg+4)-v.fg/(v.bg+4)))+.28*Math.exp(-abs(u.action-v.action))
 rel.push(enclosure,action)
 let w=weights[m],total=0
 for(let k=0;k<w.length;k++)total+=rel[k]*w[k]
 if(details)return {tracking:[u,v].map(o=>({fit:o.lock,travel:o.drift,pan:o.pan,region:o.fg,field:o.bg,radius:o.fr,zoom:1/o.sz,trust:o.trust,light:o.shade})),relaxed:(relaxed.has(a.i)||relaxed.has(b.i))||undefined,total,rel,w,shape,dir,opposition:[a.ph,b.ph].map(ph=>ph.map(z=>Array.from(z.slice(110,116)))),negative:l<0,dx:y[2]-x[2],dy:y[3]-x[3],conf:Math.min(x[10],y[10]),speed:[x[8],y[8]],energy:[a.ph.map(v=>v[8]),b.ph.map(v=>v[8])]}
 return total
}
const clean=e=>({i:e.i,t:e.t,d:e.d,s:+(e.s||0).toFixed(5)})
function rank(e,m,banned=[],next=null,limit=10,exact=true){
 let a=describe(e),avoid=new Set(banned.map(i=>groups[i]));avoid.add(groups[e.i])
 let best=new Map(),b=next&&describe(next)
 function rate(v){return score(a,v,m)*(b ? .8 : 1)+(b ? .2*score(v,b,m) : 0)}
 for(let v of pool){
  let id=groups[v.i];if(avoid.has(id))continue
  let s=rate(v);if(s>(best.get(id)?.s??-10))best.set(id,{s,v})
 }
 let list=[...best.values()].sort((a,b)=>b.s-a.s).slice(0,exact?Math.max(limit*2,18):limit)
 if(exact)for(let item of list){
  let {i,t,d,s}=item.v
  for(let dt=-3;dt<=3;dt++)for(let dd=-2;dd<=2;dd++){
   if(!legal(i,t+dt,d+dd))continue
   let v=describe({i,t:t+dt,d:d+dd,s}),r=rate(v)
   if(r>item.s){item.s=r;item.v=v}
  }
 }
 return list.sort((a,b)=>b.s-a.s).slice(0,limit).map(({v,s})=>({...clean(v),fit:s}))
}
function legal(i,t,d){
 const c=db.clips[i],a=relaxed.get(i);return t>=0&&d>=6&&t+d<=c.len&&((a?a[t]===a[t+d]:breaks[c.off+t]===breaks[c.off+t+d])||Focus.clear(c.off+t,d))
}
function vectors(e){
 let pos=(db.clips[e.i].off+e.t)*62,z=[]
 for(let t=0;t<e.d;t++){
  const p=pos+t*62,v=original.slice(p,p+62)
  v.set(F.subarray(p+4,p+9),4)
  z.push(Array.from(v,x=>+x.toFixed(3)))
 }
 return z
}
function reason(a,b,m){return score(describe(a),describe(b),m,true)}
return {init,track:Focus.track,legal,describe,rank,reason,vectors,clean,get pool(){return pool}}
})()
if(typeof module!='undefined')module.exports=Engine
