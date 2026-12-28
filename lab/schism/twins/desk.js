'use strict'
const $=s=>document.getElementById(s),film=$('film'),L=$('left'),R=$('right'),other=$('override')
const set=(id,v)=>$(id).textContent=v,show=(id,v)=>$(id).hidden=!v
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),pad=n=>String(n).padStart(2,'0')
const names=['Flow','Form','Pulse'],layers=['Flow','Heat','Drift','Clean']
let db,base,edits,mode=0,seq=[],starts=[],duration=0,active=0,playing=false,sound=false,overlay=false
let reviewing=false,j=1,option=0,results=[],sync=true,running=false,layer=0,focus=0
let explorer=null,anchor=null,worker,ready=false,total=0,req=0,ticket=0,history=[],resume=false,pausedAt=0
let span=0,phase=0,pending=false
const meta=e=>db.clips[e.i],segment=e=>e.d/6, media=e=>e.custom?meta(e).url:mode+'.mp4'
const stamp=e=>e.custom?e.t/6:e.at
const current=()=>seq[active]?.custom?other:film
const same=(a,b)=>a.i===b.i&&a.t===b.t&&a.d===b.d
function status(){
 set('status',ready?db.clips.length.toLocaleString('en-US')+' clips · '+total.toLocaleString('en-US')+' events':ready===false?'Indexing motion…':'Search offline · retry')
}
function initWorker(){
 ready=false;status();worker?.terminate();worker=new Worker('search.js?v=2')
 worker.onerror=fail
 worker.onmessage=({data:d})=>{
  if(d.type==='error')return fail()
  if(d.type==='ready'){
   total=d.n;ready=true;status()
   if(explorer)runAnchor()
   return
  }
  if(!reviewing||d.id!==req)return
  if(d.seed){
   if(!explorer)return
   results=d.list;anchor=d.e;option=0;show('wait',false);evidence();audition(true);return
  }
  results=[{...seq[j],why:d.why,after:d.after},...d.list.filter(v=>!same(v,seq[j])).map(v=>({...v,custom:true}))]
  if(option>=results.length)option=0
  evidence()
 }
 worker.postMessage({db})
 if(reviewing&&!explorer)search()
}
function fail(){ready=null;status();if(reviewing)set('rank','Offline · tap status to retry')}
$('status').onclick=()=>{if(ready==null)initWorker()}
function runAnchor(){
 if(!explorer)return
 let {i,t,d}=explorer
 let r=db.clips[i]
 anchor=null;option=0;stopReview();pending=true;ticket++
 set('cutid',(t/6).toFixed(1)+'–'+((t+d)/6).toFixed(1)+' s')
 $('prevcut').disabled=t<=0;$('nextcut').disabled=t+d>=r.len
 $('prevcut').setAttribute('aria-label','Earlier source interval')
 $('nextcut').setAttribute('aria-label','Later source interval')
 set('wait',ready===true?'Matching frames…':'Opening motion index…');show('wait',true)
 set('option','Finding twins');set('rank',(r.title||'Untitled').slice(0,26));set('finding','Searching the archive')
 set('explain','Both pictures will loop together. Shift the source interval with the arrows above.')
 $('swap').disabled=$('loop').disabled=$('side').disabled=$('join').disabled=$('layer').disabled=$('minus').disabled=$('plus').disabled=$('reset').disabled=$('source').disabled=true
 $('meters').replaceChildren()
 if(ready===true)worker.postMessage({seed:true,id:++req,i,t,d,m:focus})
}
function browse(i,at){
 if(i<0)return
 pause();reviewing=true;focus=0
 let d=Math.min(15,db.clips[i].len)
 if(d<4){reviewing=false;set('hint','This source is too short to compare.');return}
 explorer={i,d,t:clamp(Math.round(at*6)-Math.floor(d/2),0,db.clips[i].len-d)}
 show('normal',false);show('detail',true);show('screen',false);show('glass',true)
 set('close','← Films');set('reset','Top');set('swap','Follow this take');set('download','Save pair ↓')
 $('archive').href='../motion/?clip='+meta(explorer).id+'#wall';runAnchor()
}
function step(n){
 if(!explorer)return openCut(j+n)
 explorer.t=clamp(explorer.t+n*9,0,meta(explorer).len-explorer.d)
 runAnchor()
}
function search(){
 results=[seq[j]];option=0
 worker.postMessage({id:++req,a:seq[j-1],b:seq[j],c:seq[j+1],ban:seq.map(e=>e.i),m:focus})
 evidence()
}
function setup(){
 seq=edits[mode]
 starts=[];duration=0
 for(let e of seq){starts.push(duration);duration+=segment(e)}
 set('duration',duration.toFixed(2))
 document.querySelectorAll('[data-cut]').forEach((b,i)=>b.classList.toggle('active',i===mode))
 $('frames').replaceChildren();$('cuts').replaceChildren()
 seq.forEach((e,i)=>{
  let el=document.createElement('span')
  if(e.custom){el.style.background='#ff522c';el.textContent='ALT';el.style.padding='6px'}
  else{el.style.backgroundImage='url('+mode+'.jpg)';el.style.backgroundSize='400% 700%';el.style.backgroundPosition='33.33% '+i*100/6+'%'}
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
 pause();mode=m;setup();active=0;focus=m
 film.poster=m+'-cover.jpg'
 if(film.getAttribute('src')!==m+'.mp4')film.src=m+'.mp4'
 jump(0,autoplay);preload()
}
function controls(){
 set('play',playing?'II':'▶︎');show('big',!playing)
 set('sound',sound?'Sound on':'Sound off');film.muted=!sound
 $('overlay').classList.toggle('active',overlay)
 set('overlay',overlay?'Clean':'Flow');show('live',overlay)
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
 if(overlay)draw('live',seq[active],frac,0)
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
 v.onended=()=>{if(playing&&v===current()){if(active+1<seq.length)jump(starts[active+1],true);else pause()}}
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
function draw(id,e,x,style){
 let canvas=$(id),w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d')
 ctx.clearRect(0,0,w,h)
 if(style===3||!e.motion)return
 const pos=clamp(x)*Math.max(0,e.d-1),k=Math.floor(pos),a=e.motion[k],b=e.motion[Math.min(k+1,e.d-1)]
 const v=p=>a[p]+(b[p]-a[p])*(pos-k)
 for(let i=0;i<12;i++){
  let X=(i%4+.5)*w/4,Y=(Math.floor(i/4)+.5)*h/3
  let q=v(38+i)
  if(style===1){let power=clamp(v(50+i)*5);ctx.fillStyle='rgba(255,76,16,'+power*.72+')';ctx.fillRect(X-w/8,Y-h/6,w/4,h/3);continue}
  if(q<.16)continue
  let dx=v(14+i)-(style===2?0:v(0)),dy=v(26+i)-(style===2?0:v(1))
  let len=Math.hypot(dx,dy)
  if(len<.24)continue
  ctx.save();ctx.translate(X,Y);ctx.rotate(Math.atan2(dy,dx));ctx.globalAlpha=.52+q*.48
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
 pausedAt=clock();resume=playing;pause();reviewing=true;focus=mode
 show('normal',false);show('detail',true);show('screen',false);show('glass',true)
 $('desk').scrollTop=0
 openCut(k)
}
function openCut(k){
 j=clamp(k,1,seq.length-1);set('cutid','Cut '+pad(j)+' / 06')
 $('prevcut').disabled=j===1;$('nextcut').disabled=j===6
 search();audition(true)
}
function leave(replace=false){
 if(!reviewing)return
 if(explorer&&replace){let e=results[option];explorer={i:e.i,t:e.t,d:e.d};$('archive').href='../motion/?clip='+meta(e).id+'#wall';runAnchor();return}
 if(explorer){
  explorer=anchor=null
  for(let id of ['loop','side','join','layer','source'])$(id).disabled=false
  set('close','← Film');set('reset','Current');set('swap','Use this take');set('download','Edit list ↓')
  $('prevcut').setAttribute('aria-label','Previous transition');$('nextcut').setAttribute('aria-label','Next transition')
  window.history.replaceState?.({},'',location.pathname)
 }
 stopReview();reviewing=false;req++;ticket++
 for(let v of [L,R]){v.removeAttribute('src');v.load()}
 show('normal',true);show('detail',false);show('screen',true);show('glass',false)
 if(replace){
  history.push({mode,j,old:seq[j],why:seq[j+1]?.why});seq[j]={...results[option]}
  if(seq[j+1])seq[j+1].why=results[option].after
  setup();set('hint','Take replaced. Undo restores the previous edit.')
 }
 jump(replace?starts[j]-Math.min(1,segment(seq[j-1])):pausedAt,replace||resume)
}
function message(why){
 let {rel:r,negative,conf,energy,speed}=why
 let p=why.w.slice(0,3).map((w,i)=>w*r[i]),k=p.indexOf(Math.max(...p))
 let profile=x=>x[1]>Math.max(x[0],x[2])?'peak in the middle':x[1]<Math.min(x[0],x[2])?'dip in the middle':x[0]<x[2]?'gather speed':'slow down'
 let text=['The movement carries',negative?'Light and dark trade places':'The framing rhymes','The timing rhymes'][k]
 if(r[k]<.25)text='A loose correspondence'
 let detail=[r[0]>.35?'Local vectors point similar ways across the two takes.':'The local directions diverge.',
 (negative?'Inverted':'Shared')+' light and dark regions '+(r[1]>.48?'stay in similar positions.':'line up only loosely.'),
 profile(energy[0])===profile(energy[1])?'Both takes '+profile(energy[0])+'.':'The changes in speed align only partly.'][k]
 let tail=conf<.23?'Little reliable flow at the join.':why.dir<-.15?'Motion reverses at the join.':why.dir>.35?'Direction holds at the join.':'Direction weakens at the join.'
 if(k===0&&r[0]>.25){
  let e=pair(),x=0,y=0
  for(let a of e)for(let tick of a.motion){x+=tick[4]/a.d;y+=tick[5]/a.d}
  if(Math.hypot(x,y)>.18){
   let word=['right','down-right','down','down-left','left','up-left','up','up-right'][(Math.round(Math.atan2(y,x)*4/Math.PI)+8)%8]
   detail='Shared flow leans '+word+' after drift correction.'
  }
 }
 if(k===0&&r[0]>.35){
  let values=pair().map(e=>e.motion.reduce((s,t)=>s+t[7],0)/e.d)
  if(values.every(v=>v<-.35)||values.every(v=>v>.35)){
   text=values[0]<0?'Both frames pull inward':'Both frames open outward'
   let ratio=Math.abs(values[1]/values[0])
   if(ratio>1.25)text=values[0]<0?'The inward pull grows':'The outward push grows'
   if(ratio<.8)text=values[0]<0?'The inward pull eases':'The outward push eases'
   detail='Radial flow '+values.map(v=>(v>0?'+':'')+v.toFixed(2)).join(' to ')+' px per sample.'
   if(negative&&r[1]>.5)tail='Light and dark reverse.'
  }
 }
 if(k===2&&r[2]>.5){
  if(energy.every(e=>e[0]>e[1]&&e[1]>e[2]))text='Both movements slow'
  if(energy.every(e=>e[0]<e[1]&&e[1]<e[2]))text='Both movements build'
  detail='Speed by third, '+energy.map(e=>e.map(v=>v.toFixed(1)).join(' / ')).join(' and ')+'.'
  tail='Pixels per sample.'
  if(energy.every(e=>e[0]>e[1]&&e[1]>e[2])){
   const drops=energy.map(e=>Math.round(100*(1-e[2]/e[0])))
   const reset=speed[1]-speed[0]
   text=reset>.5?'Speed returns at the cut':'Both movements slow'
   detail='Speed falls '+drops[0]+'% and '+drops[1]+'% from first third to last.'
   tail='At the cut, '+speed.map(q=>q.toFixed(1)).join(' to ')+' px/sample.'
  }
 }
 
 if(k===1&&r[1]>.5){
  text=negative?'Light and dark trade places':r[2]>.72?'Framing and pace align':r[2]<.15?'Framing holds as pace shifts':'The framing rhymes'
  detail=(negative?'Inverted':'Shared')+' contrast scores '+Math.round(r[1]*100)+' across three phases.'
 }
 return [text,detail+' '+tail]
}
function evidence(){
 let v=results[option],why=v.why
 set('kind',names[focus]+' · '+(why?.relaxed?'Check for edits':sync?'Phase sync':'Real time'))
 if(explorer)set('option','Twin '+(option+1)+' of '+results.length);else set('option',option?'Take '+option+' of '+(results.length-1):'Current cut')
 set('rank',results.length>1?(explorer?'Local fit '+(why.total*100).toFixed(1):option?'Local fit '+(why.total*100).toFixed(1)+' / was '+(results[0].why.total*100).toFixed(1):'Swipe the picture for other takes'):ready===null?'Tap status to retry':'Finding alternatives…')
 for(let id of ['minus','plus'])$(id).disabled=results.length<2
 for(let id of ['loop','side','join','layer','source'])$(id).disabled=false
 $('swap').disabled=(!explorer&&!option)||pending;$('reset').disabled=!option
 $('meters').replaceChildren()
 if(!why)return
 let [heading,explanation]=message(why)
 if(option){
  const baseline=results[0].why
  let changes=names.map((label,i)=>({label,delta:Math.round(why.rel[i]*100)-Math.round(baseline.rel[i]*100)})).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))
  let [best,second]=changes,alternate=changes.find(x=>x.delta*best.delta<0)||second
  heading=best.delta?best.label+(best.delta>0?' gains ':' loses ')+Math.abs(best.delta)+(Math.abs(best.delta)===1?' point':' points'):'The three scores hold'
  let delta=(v)=>v>0?'+'+v:String(v)
  let next=results[0].after&&v.after?' Next join '+delta(Math.round((v.after.total-results[0].after.total)*100))+' points.':''
  explanation=alternate.label+' '+delta(alternate.delta)+' against the '+(explorer?'top match.':'current take.')+next
 }
 set('finding',heading);set('explain',explanation)
 names.forEach((name,i)=>{
  let b=document.createElement('button'),n=Math.round(why.rel[i]*100)
  b.innerHTML=name+' <span>'+n+'</span><i style="--w:'+Math.abs(n)+'%"></i>'
  b.classList.toggle('chosen',focus===i);b.classList.toggle('negative',n<0)
  b.title='Rank alternatives by '+name.toLowerCase()
  b.onclick=()=>{if(focus===i)return;focus=i;if(explorer)return runAnchor();search();audition(sync)}
  $('meters').append(b)
 })
}
function stopReview(){
 running=false;L.pause();R.pause();set('loop','Play');$('loop').setAttribute('aria-label','Play comparison')
}
function pair(){return [anchor||seq[j-1],results[option]]}
function change(n){
 if(results.length<2||explorer&&!anchor)return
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
 let top=Math.max(.3,...a.motion.map(q=>q[8]),...b.motion.map(q=>q[8]))
 ;[a,b].forEach((e,i)=>{
   let X=w*.5*i+12,W=w*.5-24,Y=h-6
   g.fillStyle='#fff';g.font='bold 23px monospace';g.fillText('MOTION  /  '+segment(e).toFixed(2)+'s',X,21)
   g.beginPath();g.moveTo(X,Y)
   e.motion.forEach((q,k)=>g.lineTo(X+W*k/(e.d-1),Y-q[8]/top*(h-39)))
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
 draw('ol',a,u/segment(a),layer);draw('or',b,v/segment(b),layer)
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
  let timer=setTimeout(()=>end(false),16000)
  function end(ok){clearTimeout(timer);v.onseeked=v.onloadedmetadata=v.onerror=v.oncanplay=null;ok?resolve():reject()}
  v.cancelLoad?.();v.cancelLoad=()=>{clearTimeout(timer);resolve()}
  v.onerror=()=>end(false)
  let target=stamp(e)
  v.onseeked=()=>{if(Math.abs(v.currentTime-target)<.12)end(true)}
  v.oncanplay=()=>{if(!v.seeking&&Math.abs(v.currentTime-target)<.12)end(true)}
  function seek(){if(v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-target)<.013)end(true);else v.currentTime=target}
  if(v.getAttribute('src')!==media(e)){v.onloadedmetadata=seek;v.src=media(e)}
  else if(v.readyState>=1)seek();else v.onloadedmetadata=seek
 })
}
async function audition(isSync){
 sync=isSync;stopReview();const key=++ticket
 let [a,b]=pair();span=sync?Math.min(4*Math.min(segment(a),segment(b)),Math.max(segment(a),segment(b))):segment(a)+segment(b)
 $('twins').classList.toggle('spliced',!sync)
 $('side').classList.toggle('active',sync);$('join').classList.toggle('active',!sync)
 set('la','OUT FROM '+(a.t/6).toFixed(2)+'s');set('lb','IN FROM '+(b.t/6).toFixed(2)+'s')
 pending=true;phase=0;evidence();pane(0)
 set('wait','Finding frames');show('wait',false)
 let timer=setTimeout(()=>{if(key===ticket&&pending)show('wait',true)},260)
 try{
  await Promise.all([loadAt(L,a),loadAt(R,b)])
  if(key!==ticket)return
  pending=false;show('wait',false);evidence();startReview()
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
 set('title',sources?(explorer?'Twin':'Cut '+pad(j))+' / Evidence':'Schism / Temporal twins')
 if(!sources){
  add('p',db.clips.length+' clips · '+db.parents+' source records · '+db.count.toLocaleString('en-US')+' motion intervals. Each transfer was decoded end to end. The scanner samples six times per second.')
  add('h3','Three independent paths')
  add('p','Flow rewards local movement in the same direction. Form compares light and shadow, including inversions. Pulse tracks changes in speed. Each path searches ahead and excludes repeated sources. Titles are added after scoring.')
  add('h3','Read a cut')
  add('p','Hold the image or tap a numbered cut. Twins stretches the shorter take to compare phases. Splice plays the two at normal speed. Both comparisons are silent. Swipe sideways for other takes. Tap a metric to search again with different weights.')
  add('p','Flow arrows subtract estimated camera drift. Drift shows screen motion. Heat shows pixel changes. Weak vectors are hidden. Arrows are enlarged for visibility.')
  add('p','The curves under the images show motion strength. Both use the same scale. The white ticks mark equivalent moments.')
  add('p','Scores run from −100 to 100, not probabilities. A negative value indicates opposing movement or timing. Form uses absolute correlation. Open Evidence for all seven contributions.')
  add('p','The three films use newly synthesized mechanical Foley. Replacements play muted. Edits remain here until reload. Save your edit list to retain sources and exact timing.')
  add('a','Motion wall').href='../motion/#wall'
  add('p','');add('a','Method & checks').href='method.html'
 }else{
  let [a,b]=pair(),w=b.why
  for(let [i,e] of [a,b].entries()){
   let r=meta(e)
   add('h3',(i?'In · ':'Out · ')+r.title)
   add('p',[r.credit,r.year].filter(Boolean).join(' · ')||'Credit unavailable')
   add('pre','Clip '+(e.t/6).toFixed(3)+' – '+((e.t+e.d)/6).toFixed(3)+' s\nArchive start '+(r.origin+e.t/6).toFixed(3)+' s\nSpeed by third '+w.energy[i].map(x=>x.toFixed(2)).join(' / '))
   for(let [title,url] of [['Record',r.link],['Clip',r.url+'#t='+e.t/6],['Rights',r.rights]])if(/^https?:/.test(url||'')){let el=add('a',title);el.href=url;el.target='_blank';el.rel='noopener'}
  }
  if(w){
   if(w.relaxed)add('p','Check for an internal edit. This pair includes a transfer with unusually frequent changes, screened a second time against its own typical movement.')
   add('h3','What drove this match')
   add('pre',['Flow','Form','Pulse','Heat & speed','Join','Activity','Relations'].map((n,i)=>n.padEnd(14)+Math.round(w.rel[i]*100).toString().padStart(4)+' × '+w.w[i].toFixed(2)+' = '+(w.rel[i]*w.w[i]*100).toFixed(1)).join('\n')+'\n\nLocal fit '+(100*w.total).toFixed(1))
   add('p','Motion at the join changes from '+w.speed[0].toFixed(2)+' to '+w.speed[1].toFixed(2)+' pixels per sample on the 80 × 60 grid. Mean flow reliability on the weaker side is '+Math.round(100*w.conf)+'%.')
   if(w.opposition){
    add('h3','Opposing edges')
    add('p','Positive values mean the two sides spread apart. Negative values mean they approach. These are image measurements, including camera zoom.')
    add('pre',['Horizontal','Vertical'].map((label,k)=>label+'     early   middle   late\n'+w.opposition.map((ph,h)=>(h?'In      ':'Out     ')+ph.map(z=>z[k].toFixed(2).padStart(8)).join('')).join('\n')).join('\n\n'))
   }
   if(results.length>1){
    let rival=option?results[0]:results[1]
    let dif=w.rel.map((v,i)=>(v-rival.why.rel[i])*w.w[i]*100)
    let k=dif.map(Math.abs).indexOf(Math.max(...dif.map(Math.abs)))
    add('h3',option?(explorer?'Against the top match':'Against the current take'):'Against the first alternative')
    add('p',['Local flow','Framing','Timing','Heat and speed','The join','Activity','Spatial relations'][k]+' makes the largest difference. It '+(dif[k]>=0?'adds ':'costs ')+Math.abs(dif[k]).toFixed(1)+' points. Without this factor the local scores would be '+(100*w.total-100*w.rel[k]*w.w[k]).toFixed(1)+' and '+(100*rival.why.total-100*rival.why.rel[k]*w.w[k]).toFixed(1)+'.')
   }
   if(b.after)add('p','The next join scores '+(100*b.after.total).toFixed(1)+'. Alternatives weight this join at 80% and the following one at 20%.')
   add('p','The film also considers earlier shots, duration and returns. A better local fit can lose in the full sequence.')
  }
 }
 $('dialog').onclose=()=>{if(was)reviewing?startReview():play()}
 $('dialog').showModal();$('dialog').scrollTop=0
}
function wire(){
 for(let [id,fn] of Object.entries({info:()=>info(false),source:()=>info(true),done:()=>$('dialog').close(),play:toggle,sound:()=>{sound=!sound;controls();if(!playing)play()},overlay:()=>{overlay=!overlay;controls();update(clock())},inspect:()=>inspect(nearest(clock())),close:()=>leave(),prevcut:()=>step(-1),nextcut:()=>step(1),minus:()=>change(option-1),plus:()=>change(option+1),reset:()=>change(0),swap:()=>leave(true),side:()=>audition(true),join:()=>audition(false),wait:()=>explorer&&!anchor?runAnchor():audition(sync),loop:()=>running?stopReview():startReview(),layer:()=>{layer=(layer+1)%4;set('layer',layers[layer]);pane(phase)}}))$(id).onclick=fn
 $('big').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}}
 $('undo').onclick=()=>{
  let a=history.pop();edits[a.mode][a.j]=a.old;if(edits[a.mode][a.j+1])edits[a.mode][a.j+1].why=a.why
  pick(a.mode,false);jump(starts[a.j]-.7,true)
  set('hint','Previous take restored.')
 }
 document.querySelectorAll('[data-cut]').forEach((el,i)=>el.onclick=()=>pick(i))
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
  if(explorer&&!anchor)return
  let target=explorer?pair():seq
  let a=document.createElement('a'),body={version:1,film:names[mode],fps:24,events:target.map((e,i)=>({atFrame:explorer?(i?anchor.d*4:0):Math.round(24*starts[i]),frames:e.d*4,clipIn:e.t/6,clipOut:(e.t+e.d)/6,source:meta(e),audio:e.custom?'silent':'synthetic Foley',evidence:e.why}))}
  a.href=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));a.download='Schism-'+names[mode]+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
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
 [db,base]=await Promise.all(['index.json','cuts.json'].map(x=>fetch(x).then(r=>r.json())))
 for(let cut of base){let t=0;for(let e of cut){e.at=t;t+=segment(e)}}
 edits=structuredClone(base);wire();pick(0,false);render();initWorker()
 let q=new URLSearchParams(location.search)
 if(q.has('clip'))browse(db.clips.findIndex(r=>r.id===q.get('clip')),Number(q.get('at'))||0)
}
start().catch(err=>{console.error(err);set('status','Archive unavailable · reload');$('status').onclick=()=>location.reload()})
