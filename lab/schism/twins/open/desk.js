'use strict'
const $=s=>document.getElementById(s),film=$('film'),L=$('left'),R=$('right'),other=$('override')
const set=(id,v)=>$(id).textContent=v,show=(id,v)=>$(id).hidden=!v
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),pad=n=>String(n).padStart(2,'0')
const titles=['Borrowed Ground','Dress Rehearsal','The Working Day'], names=['Flow','Light','Pulse'],layers=['Flow','Heat','Drift','Clean','Track']
let db,base,edits,mode=0,seq=[],starts=[],duration=0,active=0,playing=false,sound=false,overlay=false
let reviewing=false,j=1,option=0,results=[],sync=true,running=false,layer=4,focus=0,wide=false
let ready=false,ticket=0,history=[],resume=false,pausedAt=0
let span=0,phase=0,pending=false
const meta=e=>db.clips[e.i],segment=e=>e.d/6, media=e=>e.custom?meta(e).url:mode+'.mp4?v=4'
const stamp=e=>e.custom?e.t/6:e.at
const current=()=>seq[active]?.custom?other:film
const labels=['Flow','Light','Pulse','Activity map','Light changes','Moving regions','Cut fit','Strongest link','Contrast']
const pool=[],loading=[]
function status(){
 let n=pool[mode]
 ready=!!n
 set('status',n?'Open set · '+db.rules.clips+' clips · 40 s':n===false?'Retry alternatives':'Loading alternatives…')
}
async function load(m){
 if(pool[m]||loading[m])return
 loading[m]=true
 try{
  const response=await fetch(m+'.bin')
  if(!response.ok)throw Error()
  pool[m]=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
 }catch{pool[m]=false}
 loading[m]=false
 if(m!==mode)return
 status()
 if(reviewing)search()
}
$('status').onclick=()=>load(mode)
function why(a,b){
 const rel=pool[mode]?.rel[a.k]?.[b.k]||b.rel
 return {rel,total:rel.reduce((s,v,i)=>s+v*db.weights[i],0)}
}
function search(){
 const a=seq[j-1],b=seq[j],next=seq[j+1],data=pool[mode]
 const available=data?[base[mode][j],...data.takes[j]]:[]
 const occupied=new Set(edits.flat().filter(e=>e!==b).map(e=>meta(e).group))
 const measured=e=>{
  const w=why(a,e),after=next?why(e,next):null
  const link=after ? .8*w.total+.2*after.total : w.total
  const rating=.58*link+.22*e.quality+.2*e.familyFit
  return {...e,custom:e.k!==base[mode][j].k,why:w,after,rating}
 }
 let rivals=available.filter(e=>e.k!==b.k&&!occupied.has(meta(e).group)).map(measured)
 const key=v=>focus<0?v.rating:v.why.rel[focus]
 rivals.sort((a,b)=>key(b)-key(a))
 results=[measured(b),...rivals.slice(0,7)]
 option=0
 evidence()
}
function step(n){openCut(j+n)}
other.addEventListener('seeked',()=>{if(seq[active]?.custom&&!reviewing)update(clock())})
function setup(){
 seq=edits[mode]
 $('cuts').style.marginInline=(50/seq.length)+'%'
 set('filmTitle',titles[mode]);document.title=titles[mode]+' / Schism'
 set('hint','Hold a cut to compare. Swipe for other takes.')
 starts=[];duration=0
 for(let e of seq){starts.push(duration);duration+=segment(e)}
 set('duration',duration.toFixed(2))
 document.querySelectorAll('[data-cut]').forEach((b,i)=>b.classList.toggle('active',i===mode))
 $('frames').replaceChildren();$('cuts').replaceChildren()
 seq.forEach((e,i)=>{
  let el=document.createElement('span')
  if(e.custom){el.style.background='#ff522c';el.textContent='ALT';el.style.padding='6px'}
  else{
   let cell=document.createElement('i')
   cell.style.backgroundImage='url('+mode+'.jpg)'
   cell.style.backgroundSize='400% '+(100*seq.length)+'%'
   cell.style.backgroundPosition='33.33% '+i*100/(seq.length-1)+'%'
   el.append(cell)
  }
  $('frames').append(el)
  if(i){
   let b=document.createElement('button');b.textContent=pad(i);b.setAttribute('aria-label','Inspect cut '+i)
   b.onclick=()=>inspect(i);hold(b,()=>inspect(i));$('cuts').append(b)
  }
 })
 $('undo').disabled=!history.length
}
function pick(m,autoplay=true){
 show('loading',false)
 if(!base)return
 pause();mode=m;setup();active=0;focus=-1;status();load(m)
 film.poster=m+'-cover.jpg?v=4'
 if(film.getAttribute('src')!==m+'.mp4?v=4')film.src=m+'.mp4?v=4'
 jump(0,autoplay);preload()
}
function controls(){
 set('play',playing?'II':'▶︎');show('big',!playing)
 set('sound',sound?'Sound on':'Sound off');film.muted=!sound
 $('overlay').classList.toggle('active',overlay)
 set('overlay',overlay?'Clean':'Track');show('live',overlay||!!seq[active]?.custom)
}
function value(id,n){let el=$(id);el.value=1000*clamp(n);el.style.setProperty('--val',clamp(n)*100+'%')}
function clock(){
 let e=seq[active]
 return starts[active]+clamp(current().currentTime-stamp(e),0,segment(e))
}
function update(t){
 let frac=clamp((t-starts[active])/segment(seq[active]))
 set('clock',t.toFixed(2).padStart(5,'0'));value('seek',t/duration)
 $('frames').style.setProperty('--head',(active+frac)*100/seq.length+'%')
 let cut=nearest(t)
 if($('display').dataset.key!==[mode,active,cut,seq[active].i].join()){
  $('display').dataset.key=[mode,active,cut,seq[active].i].join()
  set('display',meta(seq[active]).title||'Untitled');set('shot',pad(active+1)+' / '+pad(seq.length))
  set('inspect','Inspect cut '+pad(cut))
  ;[...$('cuts').children].forEach((b,i)=>b.classList.toggle('active',i+1===cut))
  ;[...$('frames').children].forEach((s,i)=>s.classList.toggle('sel',i===active))
 }
 show('live',overlay||!!seq[active].custom)
 if(overlay||seq[active].custom)draw('live',seq[active],frac,overlay?4:3,seq[active].custom?other:null)
}
function nearest(t){let b=1;for(let i=2;i<starts.length;i++)if(Math.abs(starts[i]-t)<Math.abs(starts[b]-t))b=i;return b}
function pause(){playing=false;film.pause();other.pause();controls()}
function play(){
 if(!seq.length||reviewing)return
 if(clock()>=duration-.03)return jump(0,true)
 playing=true;controls()
 let v=current()
 v.play().catch(e=>{if(e.name!=='AbortError'&&v===current()&&!reviewing){pause();set('hint','Tap play to resume.') }})
}
function toggle(){playing?pause():play()}
function preload(){
 let n=seq[active+1]
 if(!n||seq[active].custom)return
 if(n.custom&&other.getAttribute('src')!==media(n)){other.src=media(n);other.currentTime=stamp(n)}
}
function jump(t,go=playing){
 t=clamp(t,0,duration-.045);let k=starts.findLastIndex(a=>a<=t+.00001)
 active=Math.max(0,k)
 let e=seq[active],v=current(),prev=v===film?other:film
 prev.pause();prev.hidden=true;v.hidden=false
 if(v.getAttribute('src')!==media(e))v.src=media(e)
 let pos=stamp(e)+t-starts[active]
 if(Math.abs(v.currentTime-pos)>.008)v.currentTime=pos
 update(t)
 go?play():pause();preload()
}
for(let v of [film,other]){
 v.onwaiting=()=>{if(current()===v&&playing)show('loading',true)}
 v.onplaying=v.oncanplay=()=>{if(current()===v)show('loading',false)}
 v.onerror=()=>{if(current()===v){pause();show('loading',false);set('hint','Media unavailable. Undo or choose another film.')}}
 v.onended=()=>{if(playing&&v===current()){if(active+1<seq.length)jump(starts[active+1],true);else{pause();update(duration)}}}
}
function render(){
 requestAnimationFrame(render)
 if(!seq.length||$('dialog').open)return
 if(reviewing){if(running&&!pending)monitor();return}
 if(!playing)return
 let t=clock()
 if(t>=starts[active]+segment(seq[active])-.005){
  if(active===seq.length-1){pause();update(duration);return}
  if(seq[active].custom||seq[active+1].custom){jump(starts[active+1],true);return}
  active++;preload()
 }
 update(t)
}
function point(e,x){
 const a=e.track,u=clamp(x)*e.d,i=Math.min(e.d-1,u|0),b=a[i],c=a[Math.min(i+1,e.d-1)]
 return b.map((v,j)=>v+(c[j]-v)*(u-i))
}
function draw(id,e,x,style,video=null,wide=false){
 const canvas=$(id),w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d')
 if(!e.track){ctx.clearRect(0,0,w,h);return}
 let [cx,cy,s,u,v,r,q,pan,tilt,z,rot]=point(e,x)
 const ratio=e.aspect||video?.videoWidth/video?.videoHeight||4/3
 const ax=Math.min(1,ratio*.75),ay=Math.min(1,4/(3*ratio)),sx=s*ay,sy=s*ax
 let left=clamp(cx/112-sx/2,0,1-sx),top=clamp(cy/84-sy/2,0,1-sy)
 const X=p=>(wide ? .5+(p-.5)*ax : (p-left)/sx)*w,Y=p=>(wide ? .5+(p-.5)*ay : (p-top)/sy)*h
 const W=X(1)-X(0),H=Y(1)-Y(0)
 if(video){
  if(video.readyState<2||video.seeking)return
  let a=video.videoWidth,b=video.videoHeight
  if(wide){ctx.fillStyle="#000";ctx.fillRect(0,0,w,h);ctx.drawImage(video,X(0),Y(0),W,H)}
  else ctx.drawImage(video,left*a,top*b,sx*a,sy*b,0,0,w,h)
 }else ctx.clearRect(0,0,w,h)

 if(wide){
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(X(left),Y(top),W*sx,H*sy)
  ctx.fillStyle='rgba(0,0,0,.5)';ctx.fill('evenodd')
  ctx.strokeStyle='#ff713d';ctx.lineWidth=4;ctx.strokeRect(X(left)+2,Y(top)+2,W*sx-4,H*sy-4)
 }
 if(style===4||wide){
  const fx=X(u/112),fy=Y(v/84)
  ctx.lineCap='round';ctx.lineJoin='round'
  function outline(color,width=3){
   ctx.strokeStyle='#101010b0';ctx.lineWidth=width+3;ctx.stroke()
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  ctx.beginPath()
  for(let j=0;j<e.d;j++)ctx.lineTo(X(e.track[j][3]/112),Y(e.track[j][4]/84))
  outline('#ff713d',3)
  ctx.beginPath();ctx.arc(fx,fy,7,0,2*Math.PI);ctx.fillStyle='#85ffe6';ctx.fill();outline('#85ffe6',2)
  if(style===4)return
 }
 if(style===3||!e.motion)return
 const pos=clamp(x)*e.d,k=Math.min(e.d-1,Math.floor(pos)),a=e.motion[k],b=e.motion[Math.min(k+1,e.d-1)]
 const val=p=>a[p]+(b[p]-a[p])*(pos-k)
 for(let i=0;i<12;i++){
  let px=(i%4+.5)/4,py=(Math.floor(i/4)+.5)/3
  let xx=X(px),yy=Y(py),trust=val(38+i)
  if(style===1){ctx.fillStyle='rgba(255,76,16,'+clamp(val(50+i)*5)*.72+')';ctx.fillRect(X(px-.125),Y(py-1/6),W/4,H/3);continue}
  if(trust<.16)continue
  let dx=val(14+i),dy=val(26+i)
  if(style!==2){dx-=pan/1.4+z*(px-.5)*80-rot*(py-.5)*60;dy-=tilt/1.4+rot*(px-.5)*80+z*(py-.5)*60}
  let len=Math.hypot(dx,dy)
  if(len<.24)continue
  ctx.save();ctx.translate(xx,yy);ctx.rotate(Math.atan2(dy*H/84,dx*W/112));ctx.globalAlpha=.52+trust*.48
  let l=clamp(len*21,10,w*.16),tip=Math.min(7,l*.35)
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(l,0);ctx.moveTo(l-tip,-tip*.85);ctx.lineTo(l,0);ctx.lineTo(l-tip,tip*.85)
  ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle='#101010';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#80ffe6';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(0,0,3.5,0,Math.PI*2);ctx.fillStyle='#80ffe6';ctx.fill();ctx.restore()
 }
}
function hold(el,fn){
 let time
 el.addEventListener('pointerdown',()=>time=setTimeout(fn,380))
 for(let k of ['pointerup','pointerleave','pointercancel'])el.addEventListener(k,()=>clearTimeout(time))
}
function stripTime(x){
 let p=clamp(x)*seq.length,i=Math.min(seq.length-1,Math.floor(p))
 return starts[i]+segment(seq[i])*(p-i)
}
function drag(el,view=false){
 let st
 el.onpointerdown=e=>{
  if(!seq.length||reviewing)return
  let box=el.getBoundingClientRect(),t=clock(),x=clamp((e.clientX-box.left)/box.width)
  st={x:e.clientX,left:box.left,w:box.width,t,play:playing,drag:false}
  if(!view)st.t=stripTime(x)
  st.timer=setTimeout(()=>{if(!st)return;inspect(nearest(st.t));st=null},390)
  el.setPointerCapture(e.pointerId)
 }
 el.onpointermove=e=>{
  if(!st||Math.abs(e.clientX-st.x)<6&&!st.drag)return
  clearTimeout(st.timer);st.drag=true
  jump(view?st.t+(e.clientX-st.x)/st.w*duration:stripTime((e.clientX-st.left)/st.w),false)
 }
 el.onpointerup=e=>{
  if(!st)return
  clearTimeout(st.timer)
  if(st.drag){if(st.play)play()}else if(view)toggle();else jump(st.t,st.play)
  st=null
 }
 el.onpointercancel=()=>{clearTimeout(st?.timer);st=null}
 el.oncontextmenu=e=>e.preventDefault()
}
function inspect(k){
 if(!seq.length||reviewing)return
 pausedAt=clock();resume=playing;pause();reviewing=true;focus=-1
 show('normal',false);show('detail',true);show('screen',false);show('glass',true)
 $('desk').scrollTop=0
 openCut(k)
}
function openCut(k){
 j=clamp(k,1,seq.length-1);set('cutid','Cut '+pad(j)+' / '+pad(seq.length-1))
 $('prevcut').disabled=j===1;$('nextcut').disabled=j===seq.length-1
 search();audition(true)
}
function leave(replace=false){
 if(!reviewing)return
 stopReview();reviewing=false;ticket++
 for(let v of [L,R]){v.removeAttribute('src');v.load()}
 show('normal',true);show('detail',false);show('screen',true);show('glass',false)
 if(replace){
  history.push({mode,j,old:seq[j],why:seq[j+1]?.why});seq[j]={...results[option]}
  if(seq[j+1])seq[j+1].why=results[option].after
  setup();set('hint','Take replaced. Undo restores the previous edit.')
 }
 jump(replace?starts[j]-Math.min(1,segment(seq[j-1])):pausedAt,replace||resume)
}
const average=(e,k)=>e.track.reduce((s,t)=>s+t[k],0)/e.d
const cam=e=>e.track.reduce((s,t)=>s+Math.hypot(t[7],t[8]),0)/e.d
const travel=e=>Math.hypot(e.track[0][3]-e.track.at(-1)[3],e.track[0][4]-e.track.at(-1)[4])
function message(why){
 const [a,b]=pair(),r=why.rel
 const p=v=>Math.round(100*v),s=(a,b)=>a.toFixed(1)+' → '+b.toFixed(1)
 const speed='Speed '+s(1.4*average(a,11),1.4*average(b,11))+' px/tick.'
 const drift='Drift '+s(cam(a),cam(b))+' px/tick.'
 const d='Focal travel '+s(travel(a),travel(b))+' px.'
 const lead=[0,1,2,3,4,5,6].sort((i,j)=>r[j]*db.weights[j]-r[i]*db.weights[i])[0]
 if(r[2]>.8&&r[6]<.53)return ['Shared rhythm across a gap','Pulse '+p(r[2])+'. Cut fit '+p(r[6])+'. '+speed]
 if(lead===6&&r[6]>.49){
  if(Math.abs(cam(a)-cam(b))>1.1)return ['A change of camera',drift+' Cut fit '+p(r[6])+'.']
  if(r[2]<-.18)return ['A handoff, then a break','Cut fit '+p(r[6])+'. Pulse '+p(r[2])+'.']
  if(r[0]>.46)return ['Direction carries through','Flow '+p(r[0])+'. '+speed]
  if(r[1]>.52)return ['A shared frame at the cut','Light fit '+p(r[1])+'. '+d]
  return ['The ends align','Cut fit '+p(r[6])+'. '+speed]
 }
 if(r[2]>.63&&r[0]<.2)return ['Rhythm survives the turn','Pulse '+p(r[2])+'. Flow '+p(r[0])+'.']
 if(r[3]>.46&&Math.abs(travel(a)-travel(b))>8)return ['Activity in the same region',d+' Map fit '+p(r[3])+'.']
 const reason=['Shared direction','Light falls in similar places','The timing rhymes','Activity shifts in step','Light changes together','The motion travels','A partial match at the cut'][lead]
 return [reason,(lead===6?'Cut fit':labels[lead])+' '+p(r[lead])+'. '+(lead===0||lead===2?speed:d)]
}
function evidence(){
 let v=results[option],why=v.why
 set('kind',(focus<0?'Combined':names[focus])+' · '+(why?.relaxed?'Check for edits':sync?'Phase sync':'Real time'))
 set('option',option?'Take '+option+' of '+(results.length-1):'Current cut')
 set('rank',results.length>1?(option?'Local fit '+(why.total*100).toFixed(1)+' / was '+(results[0].why.total*100).toFixed(1):'Swipe the picture for other takes'):pool[mode]===false?'Tap status to retry':ready?'No other eligible takes':'Finding alternatives…')
 for(let id of ['minus','plus'])$(id).disabled=results.length<2
 for(let id of ['loop','side','join','layer','source'])$(id).disabled=false
 $('swap').disabled=!option||pending;$('reset').disabled=!option
 $('meters').replaceChildren()
 if(!why)return
 for(let [i,t] of pair().entries()){
  let read=$(i?'readb':'reada')
  read.replaceChildren()
  for(const [label,num] of [['Camera',cam(t).toFixed(2)+' px / tick'],['Focus',travel(t).toFixed(1)+' px shift']]){
   const line=document.createElement('div'),val=document.createElement('b')
   val.textContent=num;line.append(label,val);read.append(line)
  }
 }
 let [heading,explanation]=message(why)
 if(option){
  const baseline=results[0].why
  let changes=names.map((label,i)=>({label,delta:Math.round(why.rel[i]*100)-Math.round(baseline.rel[i]*100)})).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))
  let [best,second]=changes,alternate=changes.find(x=>x.delta*best.delta<0)||second
  heading=best.delta?best.label+(best.delta>0?' gains ':' loses ')+Math.abs(best.delta)+(Math.abs(best.delta)===1?' point':' points'):'The three scores hold'
  let delta=(v)=>v>0?'+'+v:String(v)
  let next=results[0].after&&v.after?' Next join '+delta(Math.round((v.after.total-results[0].after.total)*100))+' points.':''
  explanation=alternate.label+' '+delta(alternate.delta)+' against the '+'current take.'+next
 }
 set('finding',heading);set('explain',explanation)
 names.forEach((name,i)=>{
  let b=document.createElement('button'),n=Math.round(why.rel[i]*100)
  b.innerHTML=name+' <span>'+n+'</span><i style="--w:'+Math.abs(n)+'%"></i>'
  b.classList.toggle('chosen',focus===i);b.classList.toggle('negative',n<0)
  b.title='Rank alternatives by '+name.toLowerCase()
  b.onclick=()=>{focus=focus===i?-1:i;search();audition(sync)}
  $('meters').append(b)
 })
}
function stopReview(){
 running=false;L.pause();R.pause();set('loop','Play');$('loop').setAttribute('aria-label','Play comparison')
}
function pair(){return [seq[j-1],results[option]]}
function change(n){
 if(results.length<2)return
 option=(n+results.length)%results.length;evidence();audition(sync)
}
function reviewTime(x){
 let [a,b]=pair()
 return sync?[x*segment(a),x*segment(b)]:[Math.min(x*span,segment(a)),Math.max(0,x*span-segment(a))]
}
function chart(a,b,x){
 let c=$('curves')
 if(!c.clientHeight)return
 let width=Math.round(106*(c.clientWidth-20)/c.clientHeight)
 if(width>0&&c.width!==width)c.width=width
 let g=c.getContext('2d'),w=c.width,h=c.height
 g.clearRect(0,0,w,h)
 let top=Math.max(.3,...a.track.map(q=>q[11]),...b.track.map(q=>q[11]))
 ;[a,b].forEach((e,i)=>{
   let X=w*.5*i+12,W=w*.5-24,Y=h-6
   g.fillStyle='#fff';g.font='bold 23px monospace';g.fillText('MOTION  /  '+segment(e).toFixed(2)+'s',X,21)
   g.beginPath();g.moveTo(X,Y)
   e.track.forEach((q,k)=>g.lineTo(X+W*k/(e.d-1),Y-q[11]/top*(h-39)))
   g.lineTo(X+W,Y);g.closePath()
   g.fillStyle=i?'#a64229':'#2c7569';g.fill()
   g.strokeStyle=i?'#ff7a4f':'#8dffe2';g.lineWidth=3;g.stroke()
   g.fillStyle='#fff';g.fillRect(X+W*x-1,0,4,h)
 })
}
function pane(x){
 let [a,b]=pair(),[u,v]=reviewTime(x),inB=!sync&&x*span>=segment(a)
 L.parentNode.hidden=inB;R.parentNode.hidden=!sync&&!inB
 value('reviewSeek',x);if(sync)chart(a,b,x)
 if(pending)return
 function paint(id,e,v){
  const t=v.currentTime-stamp(e)
  if(t<-.025||t>=segment(e)-.002)return
  draw(id,e,clamp(t/segment(e)),layer,v,wide)
 }
 paint('ol',a,L);paint('or',b,R)
 set('la','OUT  '+(wide?'SOURCE':(1/point(a,u/segment(a))[2]).toFixed(2)+'×'))
 set('lb','IN  '+(wide?'SOURCE':(1/point(b,v/segment(b))[2]).toFixed(2)+'×'))
}
function seekReview(x){
 phase=clamp(x,0,.998);let [a,b]=pair(),[u,v]=reviewTime(phase)
 L.currentTime=stamp(a)+Math.min(u,segment(a)-.04);R.currentTime=stamp(b)+Math.min(v,segment(b)-.04)
 pane(phase)
}
function startReview(){
 if(pending)return
 running=true;set('loop','Pause');$('loop').setAttribute('aria-label','Pause comparison')
 let [a,b]=pair()
 L.playbackRate=sync?segment(a)/span:1;R.playbackRate=sync?segment(b)/span:1
 if(sync||phase*span<segment(a))L.play().catch(()=>{})
 if(sync||phase*span>=segment(a))R.play().catch(()=>{})
}
function monitor(){
 let [a,b]=pair(),u=L.currentTime-stamp(a),v=R.currentTime-stamp(b)
 if(sync){
  phase=u/segment(a)
  if(Math.abs(phase-v/segment(b))>.095&&!R.seeking)R.currentTime=stamp(b)+clamp(phase)*segment(b)
 }else if(u<segment(a)-.006&&!L.ended)phase=u/span
 else{L.pause();if(R.paused&&!R.ended)R.play().catch(()=>{});phase=(segment(a)+v)/span}
 if(phase>=1-.024/span||sync&&L.ended||R.ended){
  stopReview();audition(sync);return
 }
 pane(phase)
}
function loadAt(v,e){
 return new Promise((resolve,reject)=>{
  let timer=setTimeout(()=>end(false),35000)
  function end(ok){clearTimeout(timer);v.onseeked=v.onloadedmetadata=v.onerror=v.oncanplay=null;ok?resolve():reject()}
  v.cancelLoad?.();v.cancelLoad=()=>{clearTimeout(timer);resolve()}
  v.onerror=()=>end(false)
  let target=stamp(e)
  v.onseeked=()=>{if(Math.abs(v.currentTime-target)<.12)end(true)}
  v.oncanplay=()=>{if(!v.seeking&&Math.abs(v.currentTime-target)<.12)end(true)}
  function seek(){if(v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-target)<.013)end(true);else v.currentTime=target}
  let src=e.custom?media(e):mode+'-wide.mp4'
  if(v.getAttribute('src')!==src){v.onloadedmetadata=seek;v.src=src}
  else if(v.readyState>=1)seek();else v.onloadedmetadata=seek
 })
}
async function audition(isSync){
 sync=isSync;stopReview();const key=++ticket
 let [a,b]=pair();span=sync?Math.min(4*Math.min(segment(a),segment(b)),Math.max(segment(a),segment(b))):segment(a)+segment(b)
 $('twins').classList.toggle('spliced',!sync)
 $('side').classList.toggle('active',sync);$('join').classList.toggle('active',!sync)
 const keyPair=[mode,a.i,a.t,a.d,b.i,b.t,b.d].join('/')
 if($('twins').dataset.pair!==keyPair){
  $('twins').dataset.pair=keyPair
  for(let id of ['ol','or'])$(id).getContext('2d').clearRect(0,0,$(id).width,$(id).height)
 }
 pending=true;phase=0;evidence();pane(0)
 set('wait','Finding frames');show('wait',false)
 let timer=setTimeout(()=>{if(key===ticket&&pending)show('wait',true)},260)
 try{
  await Promise.all([loadAt(L,a),loadAt(R,b)])
  if(key!==ticket)return
  pending=false;show('wait',false);evidence();pane(0);startReview()
 }catch{
  if(key!==ticket)return
  set('wait','Unavailable · tap to retry');show('wait',true);$('swap').disabled=true
 }finally{clearTimeout(timer)}
}
function info(sources){
 let was=reviewing?running:playing
 reviewing?stopReview():pause()
 let body=$('body')
 body.replaceChildren()
 function add(k,t){let el=document.createElement(k);el.textContent=t;body.append(el);return el}
 set('title',sources?'Cut '+pad(j)+' / Evidence':'Schism / Open set')
 if(!sources){
  add('h3','Three films · 40 seconds each')
  add('p','The scanner removed all six source records behind Blind Freight, including unused shots, and the sources of two previous programs. Each remaining source can appear once across the trilogy.')
  add('p',db.rules.clips+' eligible clips. '+db.windows.toLocaleString('en-US')+' continuous windows. '+db.nominees.toLocaleString('en-US')+' nominees. The director grouped events using movement, timing and light, then found three paths through different groups. The titles came afterward.')
  add('h3','Inspect a transition')
  add('p','Hold a frame or tap a numbered cut. Twins compares both takes in phase. Splice plays them in real time. Source reveals the unframed images and crop marks. The dot follows the center of motion after subtracting the camera estimate.')
  add('p','Tap Track for local vectors, heat, original drift and clean footage. The curves compare residual speed at six samples per second. A tick is one sixth of a second.')
  add('p','Swipe to audition other takes of equal length. Tap Flow, Light or Pulse to sort the shortlist. Tap the same measure again for the combined ranking. Undo restores the previous cut. Edits last until reload. Save the edit list for source citations and framing.')
  add('p','The sound is mechanical Foley driven by the picture. Alternate takes and comparisons are silent.')
  add('a','Watch '+titles[mode]+' as MP4').href=mode+'.mp4'
  add('a','Process & checks').href='method.html'
  add('a','Temporal twins').href='../'
 }else{
  let [a,b]=pair(),w=b.why
  add('h3',message(w)[0])
  add('p','Local fit '+(100*w.total).toFixed(1)+' points. The graph also scores distinct sources, event quality and affinity with a family of related movements.')
  add('pre',labels.map((n,i)=>n.padEnd(16)+(100*w.rel[i]).toFixed(0).padStart(4)+' × '+db.weights[i]+' = '+(100*w.rel[i]*db.weights[i]).toFixed(1)).join('\n'))
  add('p','The cut compares the last and first half seconds. Light allows an inversion. Contrast rewards changes of texture, brightness, camera travel and motion spread.')
  if(results.length>1){
   let other=results[option?0:1],diff=w.rel.map((v,i)=>100*(v-other.why.rel[i])*db.weights[i])
   let k=diff.map(Math.abs).indexOf(Math.max(...diff.map(Math.abs)))
   add('h3',option?'Against the current take':'Against the first alternative')
   add('p',labels[k]+' makes the largest difference. It '+(diff[k]>0?'adds ':'costs ')+Math.abs(diff[k]).toFixed(1)+' points. Without this factor the local fits would be '+(100*w.total-100*w.rel[k]*db.weights[k]).toFixed(1)+' and '+(100*other.why.total-100*other.why.rel[k]*db.weights[k]).toFixed(1)+'.')
  }
  for(let [i,e] of [a,b].entries()){
   let r=meta(e)
   add('h3',(i?'In · ':'Out · ')+r.title)
   add('p',[r.credit,r.year].filter(Boolean).join(' · ')||'Credit unavailable')
   add('pre','Clip '+(e.t/6).toFixed(3)+' – '+((e.t+e.d)/6).toFixed(3)+' s\nArchive start '+(r.origin+e.t/6).toFixed(3)+' s\nCamera '+cam(e).toFixed(2)+' px/tick · Crop '+(1/e.track[0][2]).toFixed(2)+'×')
   for(let [title,url] of [['Record',r.link],['Clip',r.url+'#t='+e.t/6],['Rights',r.rights]])if(/^https?:/.test(url||'')){let el=add('a',title);el.href=url;el.target='_blank';el.rel='noopener'}
  }
  add('h3','Inside the search')
  add('p','The first pass looked for a path of exactly 40 seconds. Each phone shortlist starts with up to 12 distinct other sources, screened against all three films. It reranks after edits using 58% neighbor fit, 22% event quality and 20% affinity with this film’s group.')
  if(b.after)add('p','The following cut scores '+Math.round(100*b.after.total)+'. Neighbor fit gives it 20% and this cut 80%.')
 }
 $('dialog').onclose=()=>{if(was)reviewing?startReview():play()}
 $('dialog').showModal();$('dialog').scrollTop=0
}
function wire(){
 for(let v of [L,R])v.addEventListener('seeked',()=>{if(reviewing&&!pending&&results.length)pane(phase)})
 $('wide').onclick=()=>{
  if(!reviewing||!results.length)return
  wide=!wide;$('wide').classList.toggle('active',wide);set('wide',wide?'Framed':'Source');pane(phase)
 }
 for(let [id,fn] of Object.entries({info:()=>info(false),source:()=>info(true),done:()=>$('dialog').close(),play:toggle,sound:()=>{sound=!sound;controls();if(!playing)play()},overlay:()=>{overlay=!overlay;controls();update(clock())},inspect:()=>inspect(nearest(clock())),close:()=>leave(),prevcut:()=>step(-1),nextcut:()=>step(1),minus:()=>change(option-1),plus:()=>change(option+1),reset:()=>change(0),swap:()=>leave(true),side:()=>audition(true),join:()=>audition(false),wait:()=>audition(sync),loop:()=>running?stopReview():startReview(),layer:()=>{if(!results.length||pending)return;layer=(layer+1)%layers.length;set('layer',layers[layer]);pane(phase)}}))$(id).onclick=fn
 $('big').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}}
 $('undo').onclick=()=>{
  let a=history.pop();edits[a.mode][a.j]=a.old;if(edits[a.mode][a.j+1])edits[a.mode][a.j+1].why=a.why
  pick(a.mode,false);jump(starts[a.j]-.7,true)
  set('hint','Previous take restored.')
 }
 document.querySelectorAll('[data-cut]').forEach((el,i)=>el.onclick=()=>{
  pick(i)
  const url=new URL(location.href)
  url.searchParams.delete('shot');url.searchParams.set('film','ABC'[i])
  window.history.replaceState({},'',url)
 })
 drag($('frames'));drag($('screen'),true)
 let moving=false,back=false,x
 $('seek').onpointerdown=()=>{back=playing;pause()}
 $('seek').oninput=e=>jump(+e.target.value/1000*duration,false)
 $('seek').onchange=()=>{if(back)play();back=false}
 $('reviewSeek').onpointerdown=()=>{moving=running;stopReview()}
 $('reviewSeek').oninput=e=>{if(!pending)seekReview(+e.target.value/1000)}
 $('reviewSeek').onchange=()=>{if(moving)startReview();moving=false}
 $('twins').onpointerdown=e=>{x=e.clientX;$('twins').setPointerCapture(e.pointerId)}
 $('twins').onpointerup=e=>{let dx=e.clientX-x;if(Math.abs(dx)>30)change(option-Math.sign(dx));else $('loop').click()}
 $('download').onclick=()=>{
  let target=seq
  let a=document.createElement('a'),body={version:2,film:titles[mode],fps:24,events:target.map((e,i)=>({atFrame:Math.round(24*starts[i]),frames:e.d*4,clipIn:e.t/6,clipOut:(e.t+e.d)/6,source:meta(e),sourceAspect:e.aspect||null,track6Hz:e.track,trackUnits:'112x84, crop center x y, fraction, focal x y spread, confidence, camera dx dy scale rotation, residual speed, camera support, residual dx dy, texture, mean absolute change, pan speed. Residual and pan speed use 80x60 pixels per tick.',audio:e.custom?'silent':'synthetic Foley',evidence:i?why(target[i-1],e):null}))}
  a.href=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));a.download='Schism-'+titles[mode]+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 document.onkeydown=e=>{
  if($('dialog').open||e.target.tagName==='INPUT'||e.target.tagName==='BUTTON')return
  if(e.key==='Escape'&&reviewing)leave()
  if(e.key===' '){e.preventDefault();reviewing?$('loop').click():toggle()}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){let n=e.key==='ArrowRight'?1:-1;reviewing?change(option+n):jump(clock()+n/24,false)}
 }
 document.onvisibilitychange=()=>{if(document.hidden){pause();stopReview()}}
}
async function start(){
 [db,base]=await Promise.all(['index.json','cuts.json?v=4'].map(x=>fetch(x).then(r=>r.json())))
 for(let cut of base){let t=0;for(let e of cut){e.at=t;t+=segment(e)}}
 edits=structuredClone(base);wire()
 let q=new URLSearchParams(location.search)
 pick(Math.max(0,['A','B','C'].indexOf(q.get('film'))),false);render()
 const shot=Number(q.get('shot'))
 if(Number.isInteger(shot)&&shot>=1&&shot<=seq.length)jump(starts[shot-1],false)
}
start().catch(err=>{console.error(err);set('status','Archive unavailable · reload');$('status').onclick=()=>location.reload()})
