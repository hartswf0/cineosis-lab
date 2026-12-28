/* Frames in a local coordinate system. No titles, ids, cut list or captions. */
const Lens=(()=>{
 const {abs,min,max,sqrt,hypot}=Math,unit=x=>min(1,max(0,x))
 const div=[2,2,240,2,2,4,216,10,10,530,530,34,240,124,240,200,3,3,114,98]
 const off=[0,0,0,0,0,0,0,128,128,128,128,0,0,128,0,0,0,0,128,0]
 let data,clips
 function init(rows,bytes){
  data=new Float32Array(bytes.length);clips=rows
  for(let i=0;i<bytes.length;i+=32){
   for(let j=0;j<20;j++)data[i+j]=(bytes[i+j]-off[j])/div[j]
   for(let j=20;j<32;j++)data[i+j]=bytes[i+j]/255
  }
 }
 function track({i,t,d}){
  const k=32*(clips[i].off+t)
  const a=Array.from({length:d},(_,j)=>Array.from(data.subarray(k+j*32,k+j*32+18),v=>+v.toFixed(4)))
  // Resolve the final framing per take. A fixed focal length avoids a lens
  // pump when a foreground boundary is briefly obscured. Ease the travel.
  const sorted=a.map(z=>z[2]).sort((x,y)=>x-y)
  // If support has not settled on entry, preserve the full field.
  // Fast traversals also need clearance ahead of the moving center.
  const start=a.slice(0,3).reduce((x,p)=>x+p[6],0)/min(3,d)
  const speed=hypot(a[d-1][3]-a[0][3],a[d-1][4]-a[0][4])/max(1,d-1)
  const s=+min(1,max(.56,sorted[d>>1],1.15-min(start,a[0][6])*1.5,.50+.13*speed)).toFixed(4)
  const limit=(v,l,h)=>max(l,min(h,v))
  for(let axis=0;axis<2;axis++){
   const dim=axis?84:112
   let points=a.map(z=>limit(z[axis+3],dim*s*.5,dim*(1-s*.5)))
   for(let it=0;it<4;it++){
    const old=points.slice()
    for(let k=0;k<d;k++)points[k]=.5*old[k]+.25*(old[max(0,k-1)]+old[min(d-1,k+1)])
   }
   for(let j=1;j<d;j++)points[j]=limit(points[j],points[j-1]-3,points[j-1]+3)
   for(let j=0;j<d;j++){a[j][axis]=+points[j].toFixed(3);a[j][2]=s}
  }
  return a
 }
 function measure(i,t,d){
  const a=data,b=(clips[i].off+t)*32,e=b+32*d,last=e-32
  let reentry=0,shock=0,jump=0,burst=0,gap=0,q=0,sz=0,rad=0,r2=0,pol=0,core=0,tex=0,rel=0,res=0,pan=0,x=0,y=0,travel=0,center=0,peak=0,fc=0,bg=0,flash=0,motion=0,angle=0,scale=0,worst=0,con=0,invert=0,fr=0,extra=0,hi=0,lo=1,change=0
  for(let p=b;p<e;p+=32){
   const r=a[p+5],f=a[p+16],g=a[p+17],s=a[p+6]
   q+=s;rad+=r;r2+=r*r;pol+=a[p+13];core+=a[p+14];tex+=a[p+15]
   const u=a[p+3]-56,v=a[p+4]-42,tx=a[p+7]+u*a[p+9]-v*a[p+10],ty=a[p+8]+v*a[p+9]+u*a[p+10]
   rel+=a[p+12];res+=a[p+11];pan+=hypot(tx,ty);x+=tx;y+=ty;scale+=a[p+9];angle+=a[p+10]
   center+=hypot(u,v);sz+=a[p+2];fr+=r/a[p+2];con+=a[p+18];invert+=abs(a[p+13])
   fc+=f;bg+=g;peak=max(peak,f);flash=max(flash,f-g);extra+=max(0,f-g)
   hi=max(hi,a[p+14]);lo=min(lo,a[p+14])
   if(p!==b&&p!==last){
    const contrast=abs(a[p+14]-(a[p-18]+a[p+46])*.5)
    const reverse=abs(a[p+13]-(a[p-19]+a[p+45])*.5)
    const hold=sqrt(a[p-26]*a[p+38])/(1+abs(a[p-18]-a[p+46]))
    const drop=max(0,(a[p-26]+a[p+38])*.5-s)
    reentry+=drop*hold*(contrast+reverse)
    shock+=contrast*contrast*hold
   }
   if(p!==last){
    let vx=a[p+35]-a[p+3],vy=a[p+36]-a[p+4]
    jump=max(jump,hypot(vx,vy));burst=max(burst,(f-g)*a[p+11]);gap+=abs(f-g);travel+=hypot(vx,vy);motion+=hypot(vx-tx,vy-ty)
    change+=abs(f-a[p+48]);worst=max(worst,g)
   }
  }
  let dist=hypot(a[last+3]-a[b+3],a[last+4]-a[b+4])
  let spread=sqrt(max(0,r2/d-(rad/d)**2))
  let stable=1/(1+(spread/3)**2)
  let lock=q/d*min(1,rad/d/19)*(.65+.35*stable)
  return {i,t,d,reentry,shock,jump,burst,gap:gap/d,q:q/d,lock,sz:sz/d,r:rad/d,fr:fr/d,pol:pol/d,shade:core/d,tex:tex/d,trust:rel/d,action:res/d,pan:pan/d,tx:x/d,ty:y/d,roll:angle/d,zoom:scale/d,drift:dist,center:center/d,travel,motion:motion/(d-1),spread,peak,flash,fg:fc/d,bg:bg/d,worst,align:con/d,rim:invert/d,swing:hi-lo,change:change/(d-1),excess:extra/d}
 }
 function clear(start,d){
  // Rescue sustained motion where large raw differences were caused by the
  // camera. Require support throughout and a bounded compensated difference.
  let q=0
  for(let i=start*32;i<(start+d)*32;i+=32){
   if(data[i+17]>=41)return false
   q+=data[i+6]
  }
  return q>.17*d
 }
 function correct(F,L){
  const temp=new Float32Array(48)
  for(let i=0,k=0,p=0;i<data.length;i+=32,k+=62,p+=48){
   const cx=data[i]/14-.5,cy=data[i+1]/14-.5,s=data[i+2]
   const dx=data[i+7]/1.4,dy=data[i+8]/1.4,zoom=data[i+9],spin=data[i+10]
   // Re-sample luminance into the crop for all three phases.
   let mean=0
   for(let j=0;j<48;j++){
    let x=min(7,max(0,cx+(j%8-3.5)*s)),y=min(5,max(0,cy+((j/8|0)-2.5)*s))
    let n=x|0,m=y|0,a=p+m*8+n,b=n<7?a+1:a,c=m<5?a+8:a,d=m<5?b+8:b
    x-=n;y-=m
    const l=(1-y)*((1-x)*L[a]+x*L[b])+y*((1-x)*L[c]+x*L[d])
    temp[j]=l*.5+data[i+20+(j%8>>1)+(j>>4)*4]*.5;mean+=temp[j]
   }
   L.set(temp,p)
   F[k+12]=mean/48
   F[k]=F[k+1]=0
   let mass=0,sx=0,sy=0,rad=0,rot=0,vs=0,den=0
   for(let j=0;j<12;j++){
    let x=(j%4-1.5)*20,y=((j/4|0)-1)*20
    let u=(F[k+14+j]-dx-zoom*x+spin*y)/s,v=(F[k+26+j]-dy-zoom*y-spin*x)/s
    x=(x-(data[i+3]-56)/1.4)/40;y=(y-(data[i+4]-42)/1.4)/40
    let w=F[k+38+j]/(1+2*(x*x+y*y))
    F[k+14+j]=u;F[k+26+j]=v;F[k+38+j]=w
    mass+=w;sx+=w*u;sy+=w*v;vs+=w*hypot(u,v)
    den+=w*(x*x+y*y);rad+=w*(x*u+y*v);rot+=w*(x*v-y*u)
   }
   F[k+4]=sx/(mass+.04);F[k+5]=sy/(mass+.04);F[k+6]=rot/(den+.1);F[k+7]=rad/(den+.1)
   F[k+8]=vs/(mass+.04)
  }
 }
 return {init,measure,track,clear,correct}
})()
if(typeof module!=='undefined')module.exports=Lens
