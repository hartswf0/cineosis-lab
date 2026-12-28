'use strict';
const $=s=>document.getElementById(s),m=Motion,{clamp}=m;
const url=new URL(location.href),param=url.searchParams;
const names=['Picture','Flow','Heat','Shape','Timing','Mix','Relative'];
const expl=['CLIP compares the frame and three moments.','CLIP compares the arrows. Tap A to follow one area.','CLIP compares where and when pixels change.','CLIP compares outlines and three tones.','Compares direction, speed, rhythm and position.','Keep the timing. Look for a different picture.','Tracks the center relative to the edges.'];
const Y='#ffdf28',K='#101010',W='#fff',cyan='#66eeee';
let offsets,db,rows,worker,field,images=new Map(),loaded=[],board=[],version=0,serial=0,hits=[],rects=[],timeline,drag=null,busy=true;
let q=0,lens=1,rank=0,beat=false,cell=-1,at=6,view='pair',priorView='pair',splice=18,enter=null;
let play=!matchMedia('(prefers-reduced-motion: reduce)').matches,frame=0,t0=0,drawn=-1,stored=[],trail=[],notice,ready=false,showing=false;
let ac=null,bank=null,sound=false,soundSource=null,clock=0,noise=new Map(),lastGrain=0;
const shelfKey='icaro-find-cut-v1',entry=()=>hits[rank],B=()=>entry()?.i,windowOf=()=>m.span(entry(),q,beat,at,splice,enter,view==='cut');
function text(id,t){$(id).textContent=t}
function pressed(id,on){$(id).setAttribute('aria-pressed',String(on))}
function toast(t,n=2400){clearTimeout(notice);text('toast',t);$('toast').hidden=false;notice=setTimeout(()=>$('toast').hidden=true,n)}
function el(tag,txt,cls){let a=document.createElement(tag);if(txt!=null)a.textContent=txt;if(cls)a.className=cls;return a}
function add(tag,txt,cls){let a=el(tag,txt,cls);$('body').append(a);return a}
function action(txt,fn,cls){let a=add('button',txt,cls);a.onclick=fn;return a}
function link(txt,url){let a=add('a',txt);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
function show(t){if(!$('dialog').open){showing=play;pause();$('dialog').showModal()}text('title',t);$('body').replaceChildren();$('body').scrollTop=0}
const closeSheet=()=>{$('dialog').close()};
$('close').onclick=closeSheet;
$('dialog').onclose=()=>{if(showing&&!document.hidden){if(busy)play=true;else start(frame)}showing=false};
function fail(e){busy=true;stopSound();document.querySelector('main').inert=false;$('veil').hidden=false;text('veil','Could not open this pair. Tap to retry.');$('veil').onclick=()=>location.reload();console.warn(e)}
// Frame sheets and the CLIP input board travel in one byte range per shot.
const pairs=new Map();
async function decodePack(path){
 const id=Number(path.split('/')[1].split('.')[0]),jpg=path.endsWith('.jpg');
 const [pack,start,web,board]=offsets[id],end=start+web+board;
 if(!pairs.has(id)){
  const promise=fetch('film/'+pack+'.bin',{headers:{Range:'bytes='+start+'-'+(end-1)}}).then(async r=>{
   if(!r.ok)throw Error('Clip '+id+' / '+r.status);
   const data=await r.arrayBuffer();
   const chunk=data.byteLength===web+board?data:data.slice(start,end);
   if(chunk.byteLength!==web+board)throw Error('Incomplete clip '+id);
   return chunk
  }).catch(e=>{pairs.delete(id);throw e});
  pairs.set(id,promise);
  if(pairs.size>8)pairs.delete(pairs.keys().next().value)
 }
 const raw=await pairs.get(id),im=new Image();
 const url=URL.createObjectURL(new Blob([jpg?raw.slice(web):raw.slice(0,web)],{type:jpg?'image/jpeg':'image/webp'}));
 try{im.src=url;await im.decode();return im}finally{URL.revokeObjectURL(url)}
}
function img(path){
 if(images.has(path)){let v=images.get(path);images.delete(path);images.set(path,v);return v}
 const val=decodePack(path).catch(e=>{images.delete(path);throw e});
 images.set(path,val);
 if(images.size>12)images.delete(images.keys().next().value);
 return val
}
async function file(name,type='json'){
 let a=await fetch('./'+name);if(!a.ok)throw Error(name+' '+a.status);return a[type]()
}
function snap(){return {q,lens,tune,rank,beat,at,cell,splice,enter,view,b:B(),start:entry()?.start}}
function urlOf(s){
 const u=new URL('./',location.href);
 for(let k of ['q','lens','rank','splice','view'])u.searchParams.set(k,s[k]);
 if(s.enter!=null)u.searchParams.set('enter',s.enter);
 if(s.tune!=null&&!s.beat)u.searchParams.set('tune',s.tune);
 if(s.beat){u.searchParams.set('at',s.at);u.searchParams.set('cell',s.cell)}
 return u
}
let syncURL=0;
function setURL(){
 if(syncURL)clearTimeout(syncURL);
 const replace=()=>{try{history.replaceState(null,'',urlOf(snap()))}catch{}};
 if(drag)syncURL=setTimeout(replace,180);else replace()
}
const key=s=>[s.q,s.b,s.beat?s.at:0,s.beat?s.start:0,s.beat?12:36,s.splice,s.enter??s.splice].join('/');
function restore(s){
 q=s.q;lens=s.lens;tune=s.tune??null;rank=s.rank;at=s.at;cell=s.cell;beat=s.beat;view=s.view;splice=s.splice;enter=s.enter??null;
 search(rank)
}
const active=()=>!busy&&loaded.length===2&&entry()&&timeline;
function remember(){if(active()){trail.push(snap());if(trail.length>80)trail.shift()}}
function source(i){
 remember();q=i;rank=0;beat=false;cell=-1;at=6;splice=18;enter=null;view='pair';frame=0;
 search()
}
function chooseLens(k){
 const hold=active()&&!beat?frame:0;
 tune=null;lens=k;rank=0;beat=false;cell=-1;at=6;splice=18;enter=null;
 search(0,hold)
}
function selectBeat(a,r){
 const t=clamp(Math.round(a),0,12);
 if(!beat){splice=6;enter=null}
 at=t;cell=r;beat=true;view='pair';search()
}
function busyStart(message){
 busy=true;stopSound();$('veil').hidden=false;$('veil').onclick=null;text('veil',message);
 $('rail').inert=true;
}
function search(want=0,hold=0){
 if(!ready)return;
 ++version;++serial;
 busyStart(beat?'Finding the gesture…':'Loading pair…');
 for(const b of $('lens').children)b.setAttribute('aria-pressed',String(!beat&&+b.dataset.mode===lens));
 $('back').disabled=!trail.length;
 if(!beat&&tune!=null){pressed('tune',true);tuneSearch(want,hold);return}
 if(!beat){
  receive(rows[q].near[lens].map(i=>({i,start:0})),want,hold);return
 }
 const ask={q,at,cell,version};
 workerWanted=want;
 if(worker)worker.postMessage(ask);
 else {
  const token=version;
  setTimeout(()=>{if(token===version)receive(m.search(field,rows,q,at,cell),want)},0)
 }
}
let workerWanted=0;
function receive(list,want=0,hold=0){
 if(!list.length){
  toast('Too little motion here. Try another second or area.',3500);
  beat=false;cell=-1;splice=18;enter=null;view='pair';search(0,at*2+5);return
 }
 hits=list;rank=clamp(want,0,hits.length-1);fillRail();loadPair(rank,hold)
}
function tile(i,label=''){
 const b=el('button',null,'tile'),im=el('i');
 im.style.backgroundPosition=(i%36*100/35)+'% '+(Math.floor(i/36)*100/29)+'%';
 b.setAttribute('aria-label',(label?label+'  ':'')+rows[i].title);
 b.title=rows[i].title;b.append(im);
 if(label)b.append(el('span',label));return b
}
function fillRail(){
 $('rail').replaceChildren(...hits.map(({i},j)=>{
  const b=tile(i,String(j+1).padStart(2,'0'));b.onclick=()=>loadPair(j,view==='cut'?0:frame);return b
 }));
 $('rail').scrollTo(0,0)
}
async function loadPair(n,hold=0){
 const token=++serial;rank=n;const i=q,j=B();
 busyStart('Loading pair…');timeline=windowOf();loaded=[];board=[];
 for(let [k,x]of Array.from($('rail').children).entries()){
  x.classList.toggle('active',k===rank);x.setAttribute('aria-pressed',String(k===rank));
  if(k===rank){
   const rail=$('rail'),br=rail.getBoundingClientRect(),bt=x.getBoundingClientRect();
   if(bt.left<br.left||bt.right>br.right)rail.scrollLeft+=bt.left-br.left;
   if(bt.top<br.top||bt.bottom>br.bottom)rail.scrollTop+=bt.top-br.top;
  }
 }
 $('all').href='../archive/?id='+rows[i].id+'&mode=picture';
 text('aTitle',rows[i].title);text('bTitle',rows[j].title);
 text('result',beat?'Gesture':tune!=null?'Tuned mix':names[lens]+' matches');
 text('where',(rank+1)+' / '+hits.length);
 try{
  const a=await Promise.all([i,j].map(v=>img('film/'+v+'.webp')));
  if(token!==serial)return;
  loaded=a;busy=false;frame=clamp(hold,0,timeline.len-1);
  $('veil').hidden=true;$('rail').inert=false;document.querySelector('main').inert=false;
  setURL();update();start(frame,play);
  const p=[i,j].map(v=>img('film/'+v+'.jpg'));
  Promise.all(p).then(v=>{if(token===serial){board=v;draw()}}).catch(()=>{if(token===serial&&view==='inspect')toast('Analysis image missing')});
  if(hits[n+1])img('film/'+hits[n+1].i+'.webp').catch(()=>{});
 }catch(e){if(token===serial)fail(e)}
}
function update(){
 if(!active())return;
 text('play',play?'Pause':'Play');
 text('splice',view==='cut'?'See pair':'Play cut');
 pressed('splice',view==='cut');pressed('evidence',view==='inspect');
 text('evidence',view==='inspect'?'Picture':'Inspect');
 text('beat',beat?'Full 3 sec':'Find 1 sec');pressed('beat',beat);
 text('reason',beat?(cell<0?'Whole frame':'Area '+(cell+1))+' · Drag yellow band to change time.':tune!=null?'Motion fixed · picture weight '+tune:rows[q].level<.19&&[1,2,4,5].includes(lens)?'Little motion in A. Shape or Picture may work better.':expl[lens]);
 const saved=stored.some(v=>key(v)===key(snap()));
 pressed('keep',saved);text('keep',saved?'Kept':'Keep cut');text('total',stored.length);
 $('reset').hidden=!(cell>=0||splice!==timeline.width/2||enter!=null);
 text('guidance',view==='cut'?'Drag top exit or bottom entry':view==='inspect'?(lens===6&&!beat?'Mean relative motion':beat||lens===4?'Vectors · 6 samples/sec':lens===5?'Flow · Heat · Shape':'CLIP input · three phases'):beat?'Tap A to change area':'Tap A to match an area');
 $('strip').setAttribute('aria-valuemax',String(timeline.len-1));
 $('strip').setAttribute('aria-label',view==='cut'?'Move splice in frames':beat?'Move the one-second search in shot A':'Scrub both films');
 $('audio').setAttribute('aria-label',sound?'Mute':'Enable sound');pressed('audio',sound);
 $('wave').setAttribute('d',sound?'M15 7q4 4 0 8M18 4q7 7 0 14':'M16 8l6 6m0-6-6 6');
}
function setup(id){
 const c=$(id),b=c.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);
 if(c.width!==Math.round(b.width*ratio)||c.height!==Math.round(b.height*ratio)){c.width=Math.round(b.width*ratio);c.height=Math.round(b.height*ratio)}
 const ctx=c.getContext('2d',{alpha:false});ctx.setTransform(ratio,0,0,ratio,0,0);
 ctx.fillStyle='#080808';ctx.fillRect(0,0,b.width,b.height);ctx.imageSmoothingQuality='high';
 return [ctx,b.width,b.height]
}
function fit(x,y,w,h,ar=4/3){
 const W=Math.min(w,h*ar),H=W/ar;return {x:x+(w-W)/2,y:y+(h-H)/2,w:W,h:H}
}
function shot(c,i,f,r){
 const j=clamp(f,0,35);
 c.drawImage(loaded[i],j%6*192,(j/6|0)*144,192,144,r.x,r.y,r.w,r.h)
}
function evidence(c,i,r){
 const im=board[i];if(!im)return;
 if(lens===5){
  const w=r.w/2;
  for(let k=0;k<4;k++)c.drawImage(im,160*((k+1)%4),0,160,160,r.x+(k%2)*w,r.y+(k>>1)*w,w,w)
 }else c.drawImage(im,lens*160,0,160,160,r.x,r.y,r.w,r.h)
}
function markCell(c,r,col){
 if(cell<0)return;
 c.strokeStyle=col;c.lineWidth=2.5;c.strokeRect(r.x+(cell%4)*r.w/4+1,r.y+(cell/4|0)*r.h/3+1,r.w/4-2,r.h/3-2)
}
function vectors(c,i,f,r){
 const p=m.ptr(i,f>>1);
 c.fillStyle='rgba(0,0,0,.5)';c.fillRect(r.x,r.y,r.w,r.h);
 if(lens===6&&!beat){
  c.strokeStyle='white';c.lineWidth=1.4;c.strokeRect(r.x+r.w/6,r.y+2*r.h/9,r.w*2/3,r.h*5/9)
 }
 c.strokeStyle=Y;c.lineWidth=1.5;c.lineCap='round';
 for(let k=0;k<12;k++){
  let dx=field[p+k],dy=field[p+k+12];
  if(lens===6&&!beat){
   if(k===5){
    dx=rows[i].relative[0];dy=rows[i].relative[1]
   }else continue
  }
  const len=Math.hypot(dx,dy);
  const x=r.x+(lens===6&&!beat?.5:(k%4+.5)/4)*r.w,y=r.y+((k/4|0)+.5)*r.h/3;
  if(len<.09){c.fillStyle=W;c.fillRect(x-1,y-1,2,2);continue}
  const t=Math.atan2(dy,dx),s=Math.min(len*.09,.11)*r.w;
  const X=x+s*Math.cos(t),Z=y+s*Math.sin(t);
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Z);
  for(let v of [-.55,.55]){c.moveTo(X,Z);c.lineTo(X-5*Math.cos(t+v),Z-5*Math.sin(t+v))}
  c.stroke()
 }
}
function draw(){
 if(!active())return;
 const [c,w,h]=setup('film');if(w<1||h<1)return;
 const {a,b,len,cut}=timeline,inspection=view==='inspect',isCut=view==='cut',isDiagram=inspection&&!beat&&lens!==4&&lens!==6;
 const ratio=isDiagram?1:4/3,vertical=w/h<ratio,space=3;
 rects=[];const first=frame<cut;
 for(let i=0;i<2;i++){
  const f=(i?b:a)+frame;
  if(isCut&&i!==Number(!first))continue;
  let r;
  if(isCut)r=fit(0,0,w,h);
  else if(vertical){
   const size=Math.min(w/ratio,(h-space)/2);r=fit(0,h/2+(i?space/2:-size-space/2),w,size,ratio);
  }else {
   const size=Math.min((w-space)/2,h*ratio);r=fit(w/2+(i?space/2:-size-space/2),0,size,h,ratio);
  }
  rects[i]=r;
  if(isDiagram&&board.length)evidence(c,i,r);
  else {
   shot(c,i,f,r);
   if(inspection&&!isDiagram)vectors(c,i?B():q,f,r);
   if(!isCut)markCell(c,r,i?cyan:Y)
  }
 }
 drawn=frame;drawStrip();
 text('clock',isCut?'A '+cut+' · B '+timeline.incoming:beat?'A '+(a/12).toFixed(2)+' · B '+(b/12).toFixed(2):'F '+String(frame+1).padStart(2,'0')+' / '+len);
 $('strip').setAttribute('aria-valuenow',String(isCut?cut:frame));
}
function drawStrip(){
 const [c,w,h]=setup('strip'),{a,b,len,cut}=timeline;
 const editing=view==='cut',f=editing?timeline.width:36;
 const count=Math.min(f,Math.max(6,Math.round(w/(h*.68))));
 for(let i of [0,1]){
  const y=i*h/2,off=i?timeline.originB:a;
  for(let k=0;k<count;k++){
   const x=k*w/count;
   shot(c,i,(editing?off:0)+Math.round((k+.5)*f/count-.5),{x,y,w:w/count+.4,h:h/2-1})
  }
  let x0=(editing?(i?timeline.incoming:0):off)*w/f,x1=(editing?(i?f:cut):off+len)*w/f;
  c.fillStyle='rgba(0,0,0,.73)';c.fillRect(0,y,x0,h/2);c.fillRect(x1,y,w-x1,h/2);
  if(!editing&&beat){
   c.strokeStyle=i?cyan:Y;c.lineWidth=2;c.strokeRect(x0+1,y+1,x1-x0-2,h/2-2);
  }
  if(editing){
   const line=(i?timeline.incoming:cut)*w/f;c.fillStyle=i?cyan:Y;c.fillRect(Math.max(0,line-2),y,4,h/2);
   c.beginPath();c.moveTo(line-8,y);c.lineTo(line+8,y);c.lineTo(line,y+9);c.fill();
   if(i!==Number(frame>=cut))continue;
  }
  let x=((editing?(i?timeline.incoming-cut:0):off)+frame+.5)*w/f;
  c.fillStyle=editing?W:i?cyan:Y;c.fillRect(x-1,y,2,h/2);
 }
 if(drag?.kind==='offset'){
  c.strokeStyle=Y;c.lineWidth=3;
  c.strokeRect(drag.at*w/18+1.5,1.5,w/3-3,h/2-3)
 }
}
// Sound follows the playback sample clock. Only the reviewed speech/effects slots use source sound.
function soundTag(i){return rows[i].voice!=null?'Source':rows[i].silent?'Motion Foley':'Level Foley'}
function bufferFor(i){
 if(noise.has(i))return noise.get(i);
 const b=ac.createBuffer(1,72000,24000),pcm=b.getChannelData(0);
 if(rows[i].voice!=null&&bank){
  const wave=bank.getChannelData(0),off=rows[i].voice;
  for(let j=0;j<pcm.length;j++)pcm[j]=wave[Math.min(wave.length-1,Math.floor((off+j/24000)*bank.sampleRate))];
 }else{
  const r=rows[i],pr=m.profile(field,i),peak=Math.max(...pr,.1);
  let seed=467*(i+1),r1=0,r2=0,high=0;
  for(let j=0;j<pcm.length;j++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   const rnd=seed/2147483648-1;
   let t=j/3000,z=Math.floor(t),phase=t-z;
   const v=r.silent?pr[Math.floor(j/4000)]/peak:r.r[z]/255;
   const imp=r.silent?Math.max(0,v-(pr[Math.max(0,(j/4000|0)-1)]/peak)):r.t[z]/255;
   const x=(.09*v+.24*imp*imp*Math.exp(-phase*9))*rnd;
   high=high*.62+x*.38;
   const u=high+.975*r1-.034*r2;
   r1=u;r2+=u;
   pcm[j]=clamp(r1*.36+high*.24,-.69,.69)
  }
 }
 if(noise.size>=9)noise.delete(noise.keys().next().value);
 noise.set(i,b);return b
}
function stopSound(){if(soundSource){try{soundSource.stop()}catch{}soundSource.disconnect();soundSource=null}}
function soundForLoop(tl=timeline,id=q,id2=B(),which=view){
 const {len,cut,a,b}=tl;
 const s=ac.createBuffer(2,len*2000,24000),x=bufferFor(id).getChannelData(0),y=bufferFor(id2).getChannelData(0);
 for(let ch=0;ch<2;ch++){
  const p=s.getChannelData(ch);
  for(let j=0;j<p.length;j++){
   const u=x[j+2000*a],v=y[j+2000*b],near=Math.min(j,p.length-1-j,which==='cut'?Math.abs(cut*2000-j):1e5);
   p[j]=Math.min(1,near/120)*(which==='cut'?(j<2000*cut?u:v):ch===0?.72*u+.18*v:.18*u+.72*v)
  }
 }
 return s
}
function schedule(one=false){
 stopSound();if(!active()||!sound||!ac||(!play&&!one))return;
 soundSource=ac.createBufferSource();soundSource.buffer=soundForLoop();soundSource.loop=!one;
 const offset=frame/12;
 if(!one){
  soundSource.connect(ac.destination);clock=ac.currentTime+.022;
  soundSource.start(clock,offset);return
 }
 const g=ac.createGain(),now=ac.currentTime,dt=Math.min(.09,timeline.len/12-offset);
 g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(.85,now+.005);g.gain.setValueAtTime(.85,now+dt-.01);g.gain.linearRampToValueAtTime(0,now+dt);
 soundSource.connect(g).connect(ac.destination);soundSource.start(now,offset,dt)
}
$('audio').onclick=async()=>{
 if(!active())return;
 if(sound){sound=false;stopSound();start(frame,play);return}
 try{
  ac??=new (window.AudioContext||window.webkitAudioContext)();
  await ac.resume();
  if(!bank){const ab=await file('../schism/motion/voices.mp3','arrayBuffer');bank=await ac.decodeAudioData(ab);if(Math.abs(bank.duration-48)>.02)throw Error('Audio duration')}
  sound=true;start(frame,true);toast('A · '+soundTag(q)+'     B · '+soundTag(B()))
 }catch{sound=false;toast('Could not open the sound bank.')}
};
let baseFrame=0;
function start(f=0,go=true){
 if(!active())return;
 play=go;baseFrame=frame=clamp(f,0,timeline.len-1);update();schedule();t0=performance.now();draw()
}
function pause(){play=false;stopSound();text('play','Play')}
function tick(t){
 if(active()&&play){
  const diff=sound&&ac&&soundSource?Math.max(0,ac.currentTime-clock):Math.max(0,(t-t0)/1000);
  frame=(baseFrame+Math.floor(diff*12))%timeline.len;
  if(frame!==drawn)draw()
 }
 requestAnimationFrame(tick)
}
function scrub(f,live=true){
 if(!active())return;
 pause();frame=clamp(Math.floor(f),0,timeline.len-1);draw();
 if(live&&sound&&performance.now()-lastGrain>60){lastGrain=performance.now();schedule(true)}
}
function roll(f,live=false,incoming=false){
 if(!active())return;
 if(incoming)enter=clamp(Math.round(f),0,timeline.width-1);
 else {enter??=splice;splice=clamp(Math.round(f),1,timeline.width-1)}
 timeline=windowOf();update();setURL();
 if(live)scrub(splice-(incoming?0:1));else start(Math.max(0,splice-6),true)
}
function toggle(){if(play)pause();else start(frame)}
function screen(v){
 if(!active())return;
 view=v;timeline=windowOf();update();setURL();start(v==='cut'?0:frame,v==='cut'||play);
 if(sound&&v==='cut')toast('A · '+soundTag(q)+'     B · '+soundTag(B()))
}
$('play').onclick=toggle;
$('splice').onclick=()=>screen(view==='cut'?'pair':'cut');
$('evidence').onclick=()=>{if(view!=='inspect'){priorView=view;screen('inspect')}else screen(priorView)};
$('beat').onclick=()=>{if(!active())return;if(beat){beat=false;cell=-1;splice=18;enter=null;search()}else selectBeat(frame/2-3,-1)};
$('reset').onclick=()=>{if(!active())return;if(cell>=0)selectBeat(at,-1);else {enter=null;splice=timeline.width/2;timeline=windowOf();setURL();start(0,play)}};
$('pass').onclick=()=>{if(active())loadPair((rank+1)%hits.length,view==='cut'?0:frame)};
$('lens').onclick=e=>{if(e.target.dataset.mode!==undefined&&ready)chooseLens(+e.target.dataset.mode)};
$('follow').onclick=()=>{if(active())source(B())};
$('random').onclick=()=>{if(!ready)return;let k;do{k=Math.floor(Math.random()*rows.length)}while(rows[k].level<.45||k===q);source(k)};
$('back').onclick=()=>{if(trail.length)restore(trail.pop())};
function xy(e){
 const b=e.currentTarget.getBoundingClientRect();
 return [clamp(e.clientX-b.left,0,b.width),clamp(e.clientY-b.top,0,b.height),b.width,b.height]
}
function touch(e,down){
 const [x,y,w,h]=xy(e);
 if(drag.kind==='move'){roll(x/w*timeline.width,true,drag.y>=h/2);return}
 if(drag.kind==='offset'){
  drag.at=clamp(Math.round((x/w)*18)-3,0,12);frame=clamp(Math.floor((x/w)*36)-2*at,0,11);draw();
  text('clock','A '+(drag.at/6).toFixed(2)+' s');return
 }
 if(drag.kind==='film'){
  if(Math.hypot(x-drag.start,y-drag.y)<6&&!drag.moved)return;
  drag.moved=true;clearTimeout(drag.timer);
  scrub(drag.frame+(x-drag.start)*timeline.len/w)
 }else scrub(x/w*timeline.len)
}
for(let id of ['strip','film']){
 const c=$(id);
 c.oncontextmenu=e=>e.preventDefault();
 c.onpointerdown=e=>{
  if(!active()||!e.isPrimary||e.button!==0)return;
  const [x,y]=xy(e);c.setPointerCapture(e.pointerId);
  drag={kind:id==='film'?'film':view==='cut'?'move':beat?'offset':'scrub',start:x,y,frame,go:play,at,view};
  if(id==='film'){
   drag.timer=setTimeout(()=>{
    if(!drag||drag.moved||!active())return;
    drag.held=true;view='inspect';timeline=windowOf();start(Math.min(frame,timeline.len-1),play)
   },360);
  }else {pause();touch(e,true)}
 };
 c.onpointermove=e=>{if(drag&&e.isPrimary&&c.hasPointerCapture(e.pointerId)&&!drag.held)touch(e,false)};
 c.onpointerup=e=>{
  if(!e.isPrimary||!drag)return;
  const d=drag;clearTimeout(d.timer);drag=null;
  if(!active())return;
  if(d.held){view=d.view;timeline=windowOf();start(d.frame,d.go);return}
  if(d.kind==='offset'){if(d.go)play=true;selectBeat(d.at,cell);return}
  if(d.kind==='move'){start(Math.max(0,splice-6),true);return}
  if(d.kind==='film'&&!d.moved){
   let a=rects[0];let x=(d.start-(a?.x??0))/a?.w,y=(d.y-(a?.y??0))/a?.h;
   if(view==='pair'&&x>=0&&x<1&&y>=0&&y<1){
    selectBeat(beat?at:frame/2-3,(y*3|0)*4+(x*4|0));return
   }
   toggle();return
  }
  if(d.go)start(frame)
 };
 c.onpointercancel=()=>{if(!drag)return;clearTimeout(drag.timer);view=drag.view;timeline=windowOf();let go=drag.go;drag=null;start(frame,go)}
}
document.onkeydown=e=>{
 if($('dialog').open||!active()||/INPUT|SELECT/.test(e.target.tagName)||e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.key===' '){if(e.target.tagName==='BUTTON')return;e.preventDefault();toggle();return}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();let s=e.key==='ArrowLeft'?-1:1;
  if(view==='cut')roll(e.shiftKey?timeline.incoming+s:splice+s,true,e.shiftKey);
  else if(beat&&e.target===$('strip'))selectBeat(at+s,cell);
  else scrub(frame+s);return
 }
 if(e.key==='n')$('pass').click();if(e.key==='k')$('keep').click();if(e.key==='c')$('splice').click();if(e.key==='i')$('evidence').click();
};
window.addEventListener('resize',()=>requestAnimationFrame(draw));
document.onvisibilitychange=()=>{if(document.hidden)pause()};
function locator(i,role){
 const r=rows[i];add('h3',role+' · '+r.title+(r.year?' ('+r.year+')':''));
 add('p',(r.credit||'Creator unlisted')+' · '+soundTag(i)+(r.voice==null?' (synthesized)':' audio'));
 const f=r.f;add('small','Clip '+i+' · frames '+f[0]+'–'+f.at(-1)+' at '+Number(r.fps.toFixed(3))+' fps · '+r.id);
 link('Search all Cineosis','../archive/?id='+r.id+'&mode=picture');link('Full motion','../archive/?id='+r.id+'&mode=motion');link('Archive record',r.source);link('Rights record',r.rights);
 action('Search from here',()=>{closeSheet();source(i)});
}
function about(){
 if(!ready)return;
 show('Match a gesture');
 add('p','Choose a way to match A. Watch the alternatives in B. Press Play cut to hear and see one splice. Drag the yellow exit on top and the blue entry below. Keep the cut or try another.');
 action('Try three example edits',examples,'main');
 link('Watch the 30-second study','study.mp4');link('EDL and source records','study.json');
 add('h3','Try a smaller question');
 add('p','Tap a detail in A. A yellow box marks the weighted area. Move the yellow band on the strip to search a different second. B’s blue band follows the best time match in that film. Full 3 sec restores the original search.');
 add('p','Hold the image for the evidence. In Flow, arrow color encodes travel direction. In Heat, red marks early changes, green the middle and blue the end. Shape reduces the picture to tonal masses. Inspect shows smaller copies of the images CLIP received. Timing uses signed motion vectors.');
 add('h3','What moves with respect to what?');
 add('p','Flow often retrieves camera motion. Relative subtracts the average movement along the edges from the center. Its white box and yellow arrow show the area and its net travel. Pans, cuts, zooms or a subject filling the frame can still mislead it.');
 add('p','On 61 clips with steady central movement relative to their edges, the top match traveled within 45° on 4 Flow searches and 31 Relative searches. This test informed the new method. It measures direction in this sample. It cannot judge a cut.');
 link('Cross-film check','cross-check.json');
 add('p','Sound starts muted. With sound on, A leans left and B right. The cut plays one at a time. Sixteen reviewed excerpts use recorded audio. All others use noise shaped by their audio levels or motion. There is no generated score.');
 add('h3','What was searched');
 add('p','Each of 1,080 clips contributes one 36-frame sample from 449 source records. They play at 12 fps. Short shots may be stretched. Motion is measured at 6 Hz. Each list keeps one entry per other source. Titles, years and spoken words stay outside the search.');
 add('p','The four image searches use OpenAI CLIP ViT-B/32 with quantized CPU layers. Timing compares the ordering of regional movement. Mix emphasizes time and reduces picture similarity. The picture slider opens a separate adjustable search on compressed measurements.');
 add('p','In a forward versus reverse control on 24 active excerpts, Picture chose forward 12 times, Shape 16, Heat 19, Flow 23 and Timing 24. The shots kept the same middle frame. This tests sensitivity to direction. A successful splice still needs your eye.');
 link('Direction test data','direction.json');link('Cut Lab','../cut-lab/');link('Cineosis Lab','../');link('All 36,840 shots','../archive/');
 if(active()){locator(q,'A');locator(B(),'B');action('Export this cut',()=>download([snap()]))}
 add('small','Space plays. N steps through candidates. I inspects. C auditions a cut. K keeps it. Use the left and right keys to scrub or to roll a cut.');
}
function examples(){
 show('Three example edits');
 const picks=[
  [535,5,0,21,21,'Hands to machines','Mix · rank 1. Follow the diagonal down. Watch the machine continue the line of workers.'],
  [633,5,0,31,6,'Static to confetti','Mix · rank 1. Keep the push into the television. The motorcade begins earlier in its own shot.'],
  [0,1,1,17,14,'Blink to wheel','Flow · rank 2. The circles rhyme. Compare the direction of the gaze and the vehicle.']
 ];
 for(const [i,l,r,c,e,label,why] of picks){
  action(label,()=>{remember();closeSheet();showing=true;play=true;restore({q:i,lens:l,rank:r,at:6,cell:-1,beat:false,view:'cut',splice:c,enter:e})},'main');add('p',why)
 }
 add('small','The search returned the candidates. The example choices and cut frames were selected editorially.')
}
function archive(){
 if(!ready)return;
 show('Motion clips · '+rows.length.toLocaleString('en-US'));
 link('Watch the 30-second study','study.mp4');
 const jump=link('Search the full archive · 36,840 shots','../archive/');jump.target='_self';
 const out=link('Find shots like A across the Lab','../archive/?id='+rows[q].id+'&mode=picture');out.target='_self';
 action('Example edits',examples,'main');let input=add('input');input.type='search';input.placeholder='Filter by film, year or clip number';input.setAttribute('aria-label','Filter archive');
 let stat=add('small'),wall=add('div',null,'gallery');
 function fill(){
  let value=input.value.toLowerCase().trim(),n=0,frag=document.createDocumentFragment();
  rows.forEach((r,i)=>{
   if(value&&!(r.title+' '+(r.year||'')).toLowerCase().includes(value)&&String(i)!==value)return;
   let x=tile(i,String(i));x.onclick=()=>{closeSheet();source(i)};frag.append(x);n++
  });
  wall.replaceChildren(frag);stat.textContent=n+' clips · Tap to set A'
 }
 input.oninput=fill;fill()
}
function persist(){
 text('total',stored.length);
 try{localStorage.setItem(shelfKey,JSON.stringify(stored))}catch{toast('Saved only in this tab. Export before leaving.')}
 if(active())update()
}
function keep(){
 if(!active())return;
 const s=snap(),k=stored.findIndex(x=>key(x)===key(s));
 if(k>=0){stored.splice(k,1);toast('Removed from Kept')}else{stored.push(s);toast('Cut saved on this device')}
 persist()
}
function download(list){
 let pos=0;
 const cuts=list.map(s=>{
  const hit={i:s.b,start:s.start},range=m.span(hit,s.q,s.beat,s.at,s.splice,s.enter);
  const edit={search:s,link:urlOf({...s,view:'cut'}).href,mode:s.beat?'one second':s.tune!=null?'contrast':names[s.lens],events:[]};
  for(let part of range.parts){
   let r=rows[part.id],n=part.to-part.from;
   edit.events.push({start:pos,endExclusive:pos+n,id:r.id,clipSHA256:r.sha,referenceMP4SHA256:r.proxy,credit:r.credit,title:r.title,year:r.year,rights:r.rights,source:r.source,sourceInSeconds:r.shotIn,sourceFPS:r.fps,sourceFrames:r.f.slice(part.from,part.to),previewRange:[part.from,part.to],mirror:false,audio:soundTag(part.id)});
   pos+=n
  }
  return edit
 });
 const record={version:1,title:'ICARO Match',fps:12,frames:pos,temporalIndex:db.id,clipEmbeddings:db.clipEmbeddingsSHA256,encoder:db.encoder,cuts};
 const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));a.download='ICARO-Matches.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function shelf(){
 show('Kept cuts');
 if(!stored.length){add('p','Keep a pair to save the two source ranges and the splice on this device.');return}
 action('Play all',screenKept,'main');action('Export cuts · JSON',()=>download(stored));
 for(const [i,s] of stored.entries()){
  const line=add('div',null,'pin');
  for(const k of [s.q,s.b]){
   const x=tile(k);x.onclick=()=>{remember();closeSheet();restore({...s,view:'cut'});play=true};line.append(x);
  }
  let div=el('div');div.append(el('strong',(i+1)+' · '+(s.beat?'Gesture':s.tune!=null?'Contrast':names[s.lens])),el('small','Cut at '+s.splice+'f'));line.append(div);
  let del=el('button','Remove');del.onclick=()=>{stored.splice(i,1);persist();shelf()};line.append(del)
 }
 if(active())action('Export this pair only',()=>download([snap()]));
}
let reelToken=0,playingReel=false;
async function screenKept(){
 show('Kept cuts');
 const token=++reelToken;playingReel=true;
 const note=add('p','Opening…'),movie=add('canvas');movie.width=576;movie.height=432;movie.style.width='100%';
 action('Stop',()=>{playingReel=false;++reelToken;stopSound();shelf()});
 const ctx=movie.getContext('2d');
 const staged=s=>Promise.all([s.q,s.b].map(i=>img('film/'+i+'.webp')));
 try{
  let pair=staged(stored[0]);
  for(let j=0;j<stored.length;j++){
   const s=stored[j],ims=await pair;if(token!==reelToken)return;
   if(j+1<stored.length)pair=staged(stored[j+1]);
   const L=m.span({i:s.b,start:s.start},s.q,s.beat,s.at,s.splice,s.enter);
   note.textContent='Cut '+(j+1)+' / '+stored.length+' · '+(sound?soundTag(s.q)+' / '+soundTag(s.b):'Sound off');
   let clockAt=0;
   if(sound){
    stopSound();soundSource=ac.createBufferSource();soundSource.buffer=soundForLoop(L,s.q,s.b,'cut');soundSource.connect(ac.destination);clockAt=ac.currentTime;soundSource.start(clockAt);
   }
   await new Promise(resolve=>{
    let begin=performance.now();
    function showFrame(now){
     if(token!==reelToken){resolve();return}
     const f=Math.max(0,Math.floor((sound?ac.currentTime-clockAt:(now-begin)/1000)*12));
     if(f>=L.len){resolve();return}
     const k=Number(f>=L.cut),z=(k?L.b:L.a)+f;
     ctx.drawImage(ims[k],z%6*192,Math.floor(z/6)*144,192,144,0,0,movie.width,movie.height);
     requestAnimationFrame(showFrame)
    }
    showFrame(begin)
   });
   if(token!==reelToken)return
  }
  playingReel=false;shelf()
 }catch(e){note.textContent='Could not open this saved pair.'}
}
$('dialog').addEventListener('close',()=>{if(playingReel){playingReel=false;++reelToken;stopSound();if(play)start(frame)}});
$('choose').onclick=archive;$('left').onclick=archive;
$('right').onclick=()=>{if(active()){show('Source records');locator(q,'A');locator(B(),'B');action('Export this cut',()=>download([snap()]))}};
$('keep').onclick=keep;$('saved').onclick=shelf;$('info').onclick=about;
let tune=null,matrix=null,scored=null,scoredID=-1;
async function tuneSearch(want,hold){
 const current=version;
 try{
  matrix??=await file('tune.bin','arrayBuffer');if(version!==current)return;
  if(scoredID!==q){scored=Contrast.measure(matrix,rows,q);scoredID=q}
  receive(Contrast.rank(scored,tune),want,hold)
 }catch(e){if(version===current)fail(e)}
}
function adjust(){
 if(!ready)return;
 show('Keep the motion');
 add('p','Pull left for a different picture. Pull right for a similar one. Direction, region and timing keep the same weights.');
 const range=add('input');range.type='range';range.min=-100;range.max=100;range.step=5;range.value=tune??-40;range.setAttribute('aria-label','Picture attraction');
 let status=add('p','Loading visual index…'),tiles=add('div',null,'gallery');
 const use=v=>{tune=+range.value;lens=5;beat=false;cell=-1;splice=18;enter=null;closeSheet();search(v)};
 let btn=action('Try this mix',()=>use(0),'main');btn.disabled=true;
 const change=()=>{
  let c=+range.value;status.textContent=c<0?'Different picture · '+(-c):c>0?'Similar picture · '+c:'Picture weight off';
  const candidate=Contrast.rank(scored,c);
  tiles.replaceChildren(...candidate.slice(0,10).map(({i},j)=>{
   let t=tile(i,String(j+1));t.onclick=()=>use(j);return t
  }));btn.disabled=false
 };
 range.disabled=true;
 fileIfNeeded().then(()=>{range.disabled=false;change();range.oninput=change}).catch(()=>status.textContent='Unable to load the visual index.')
}
async function fileIfNeeded(){matrix??=await file('tune.bin','arrayBuffer');if(scoredID!==q){scored=Contrast.measure(matrix,rows,q);scoredID=q}}
$('tune').onclick=adjust;
async function init(){
 try{
  const result=await Promise.all([file('index.json'),file('time.bin','arrayBuffer'),file('relative.json'),file('offsets.json')]);
  offsets=result[3];
  db=result[0];rows=db.rows;field=m.unpack(result[1],rows.length);
  try{
   worker=new Worker('find-worker.js');
   worker.onerror=e=>{worker?.terminate();worker=null;if(beat&&busy)search(workerWanted)};
   worker.onmessage=e=>{if(e.data.version===version){if(e.data.error)fail(Error(e.data.error));else receive(e.data.found,workerWanted)}};
   worker.postMessage({groups:rows.map(r=>r.g),buffer:result[1]},[result[1]])
  }catch{worker=null}
  const rel=result[2];
  if(rel.near.length!==rows.length)throw Error('Missing relative vectors');
  for(let i=0;i<rows.length;i++){rows[i].near.push(rel.near[i]);rows[i].relative=rel.mean[i];rows[i].stable=rel.coherence[i]}
  try{stored=JSON.parse(localStorage.getItem(shelfKey)||'[]').filter(s=>rows[s.q]&&rows[s.b]&&s.splice>0&&s.splice<(s.beat?12:36))}catch{}
  text('total',stored.length);
  function num(name,fallback,l,h){return param.has(name)?clamp(Number(param.get(name))|0,l,h):fallback}
  let id=param.get('id'),target=rows.findIndex(r=>r.id===id);
  if(id&&target<0){location.replace('../archive/?id='+encodeURIComponent(id)+'&mode=picture');return}
  q=target>=0?target:num('q',535,0,rows.length-1);
  lens=num('lens',5,0,6);rank=num('rank',0,0,17);
  beat=param.has('at');at=num('at',6,0,12);cell=num('cell',-1,-1,11);
  tune=beat?null:num('tune',null,-100,100);
  splice=num('splice',beat?6:(q===535?21:18),1,beat?11:35);
  enter=num('enter',null,0,beat?11:35);
  view=['pair','cut','inspect'].includes(param.get('view'))?param.get('view'):'pair';
  ready=true;requestAnimationFrame(tick);search(rank)
 }catch(e){fail(e)}
}
init();
