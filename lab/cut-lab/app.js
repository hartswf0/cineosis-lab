'use strict';
const $=s=>document.getElementById(s), ctx=s=>$(s).getContext('2d'),clamp=C.clamp,
 els=['loop','all','rate','mute','prev','next','cutno','pic','snd','less','more','roll','suggest','original','trial','undo','details','menu'],
 Y='#ffdf28', W='#fff', K='#101010', cyan='#60ffff',mono='ui-monospace,Consolas,monospace';
let d,film='',i=1,edits=[],zero=[],mode='flow',soundMode=false,orig=false,mix=0,historyList=[],roi=null,preview=null,cur=0,speed=1,mute=false,ready=false,run=null,serial=0,abort=null,ac=null,source=null,gain=null,guides=[],timer,buffering=false,drawQueued=false,mark=0,raf=0;
const a=()=>orig?zero:edits,delay=()=>orig?0:mix,at=()=>d.events[i].at+a()[i],fAt=f=>C.frame(d,a(),f),tc=f=>[Math.floor(f/1440),Math.floor(f/24)%60,Math.floor(f)%24].map(x=>('0'+x).slice(-2)).join(':'),signed=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):'0', k2=v=>v.toFixed(2);
function toast(s,n=2600){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,n)}
function press(id,x){$(id).setAttribute('aria-pressed',String(!!x))}
function sizeCanvas(id){
 const c=$(id),b=c.getBoundingClientRect(),r=Math.min(window.devicePixelRatio||1,2.5),w=Math.max(1,b.width*r|0),h=Math.max(1,b.height*r|0);
 if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 return [c.getContext('2d'),w,h,r];
}
function loadStatus(s,ratio,canCancel){
 $('veil').hidden=false;$('retry').hidden=true;$('cancel').hidden=!canCancel;$('message').textContent=s;$('load').hidden=false;
 if(ratio==null)$('load').removeAttribute('value');else $('load').value=ratio;
}
function storage(){return 'icaro-v3-'+d.hash}
function save(){
 if(!d||d.local||!ready)return;
 try{localStorage.setItem(storage(),JSON.stringify({edits,mix,i}))}catch{}
}
function getData(key,path,signal){
 return fetch('./'+key+'/'+path,{signal}).then(r=>{if(!r.ok)throw Error('Cannot read '+path+' ('+r.status+')');return r});
}
function makeSound(raw){
 const v=new DataView(raw);
 if(v.getUint32(0)!==0x52494646||v.getUint16(22,true)!==2||v.getUint16(34,true)!==16)throw Error('Invalid mix');
 let p=12;while(p<raw.byteLength-8&&v.getUint32(p)!==0x64617461){const n=v.getUint32(p+4,true);p+=8+n+(n%2)}
 const length=v.getUint32(p+4,true)/4,rate=v.getUint32(24,true),pcm=new Int16Array(raw,p+8,2*length);
 const b=new AudioBuffer({numberOfChannels:2,length,sampleRate:rate});
 for(let c=0;c<2;c++){let ch=b.getChannelData(c);for(let j=0;j<length;j++)ch[j]=pcm[2*j+c]/32768}
 return b;
}
function dispose(){
 if(!d)return;
 for(let item of d.cache?.values()||[])item.image?.close?.();
 if(d.rail?.src?.startsWith('blob:'))URL.revokeObjectURL(d.rail.src);
 d=null;
}
function establish(data,key){
 dispose();d=data;film=key;zero=d.events.map(()=>0);edits=zero.slice();mix=0;historyList=[];orig=false;roi=null;preview=null;soundMode=false;
 i=({H:6,A:5,B:4,C:3})[key]||1;
 try{
  let s=!d.local&&JSON.parse(localStorage.getItem(storage()));
  if(s&&C.valid(d,s.edits)&&Number.isInteger(s.mix)&&Math.abs(s.mix)<=12){edits=s.edits;mix=s.mix;i=clamp(s.i|0,1,edits.length-1)}
 }catch{}
 if(key==='local'){
  let opt=$('film').querySelector('[value=local]');if(!opt){opt=new Option('My clip','local');$('film').add(opt,4)}opt.textContent=d.name.slice(0,40);
 }else $('film').querySelector('[value=local]')?.remove();
 $('film').value=key;cur=at();ready=true;els.forEach(id=>$(id).disabled=false);$('veil').hidden=true;sync(true);
}
async function openFilm(key){
 if(key==='file'){$('film').value=film||'H';$('file').click();return}
 if(key==='local'||!['H','A','B','C'].includes(key))return;
 stop();save();ready=false;const token=++serial;
 abort?.abort();abort=new AbortController();const signal=abort.signal;
 $('film').value=key;els.forEach(id=>$(id).disabled=true);loadStatus('Opening film…',0);
 try{
  const meta=await (await getData(key,'film.json',signal)).json();
  const getFile=async (p)=>(await getData(key,p,signal)).arrayBuffer();
  let rail=new Image();rail.src='./'+key+'/rail.jpg';
  let pull=async()=>{
   const n=meta.index.at(-1),data=new Uint8Array(n),chunk=1750000;
   let off=0,part=0;
   const worker=async()=>{
    while(part*chunk<n){
     const id=part++,start=id*chunk,raw=await getFile('frames-'+id+'.bin');
     if(raw.byteLength!==Math.min(chunk,n-start))throw Error('Incomplete frames');
     data.set(new Uint8Array(raw),start);off+=raw.byteLength;
     if(token===serial)loadStatus(meta.name+'  /  '+Math.round(100*off/n)+'%',off/n)
    }
   };
   await Promise.all([worker(),worker(),worker()]);
   if(off!==n)throw Error('Incomplete film');return data.buffer;
  };
  const [raw,snd,flow]=await Promise.all([pull(),getFile('mix.wav'),getFile('flow.bin'),rail.decode()]);
  if(token!==serial)return;
  Object.assign(meta,{raw,rail,flow:new Uint8Array(flow),cache:new Map(),buffer:makeSound(snd)});
  if(meta.flow.length!==meta.events.reduce((n,e)=>n+e.src.length*960,0))throw Error('Analysis size mismatch');
  establish(meta,key);
 }catch(err){
  if(signal.aborted||token!==serial)return;
  $('message').textContent=String(err.message||err);$('retry').hidden=false;$('load').hidden=true;
 }
}
function refresh(){if(drawQueued)return;drawQueued=true;requestAnimationFrame(()=>{drawQueued=false;if(ready)draw()})}
function packet(id) {
 if(d.local)return d.images[id];
 let page=Math.floor(id/8),item=d.cache.get(page);
 if(item){item.hot=++mark;return item.image}
 const data=d,t={hot:++mark};d.cache.set(page,t);
 const blob=new Blob([new Uint8Array(data.raw,data.index[page],data.index[page+1]-data.index[page])],{type:'image/jpeg'});
 const get=()=>{let x=new Image();x.src=URL.createObjectURL(blob);return x.decode().then(()=>{URL.revokeObjectURL(x.src);return x})};
 const pending=window.createImageBitmap?createImageBitmap(blob).catch(get):get();
 pending.then(image=>{
  if(d!==data||data.cache.get(page)!==t){image.close?.();return}
  t.image=image;
  if(data.cache.size>19){
   const cold=[...data.cache.entries()].filter(([k,q])=>q.image&&k!==page).sort((a,b)=>a[1].hot-b[1].hot);
   while(cold.length&&data.cache.size>19){let [k,q]=cold.shift();q.image?.close?.();data.cache.delete(k)}
  }
  if(!run)refresh();
 }).catch(()=>{if(data===d)toast('Frame decode failed. Showing proxy.')});
 return null;
}
function shot(g,id,x,y,w,h,small=false){
 if(d.local){g.drawImage(d.images[id],x,y,w,h);return}
 let src=small?null:packet(id);
 if(src)g.drawImage(src,id%4*d.width,(id>>2)%2*d.height,d.width,d.height,x,y,w,h);
 else g.drawImage(d.rail,id%32*72,Math.floor(id/32)*54,72,54,x,y,w,h);
}
function audioOn(){
 if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();gain=ac.createGain();gain.connect(ac.destination)}catch{toast('Web Audio unavailable');return false}}
 if(ac.state!=='running')ac.resume().catch(()=>toast('Tap Sound to enable audio.'));
 gain.gain.value=mute?0:1;return true;
}
function quiet(){
 if(source){try{source.stop();source.disconnect()}catch{}source=null}
}
function audible(f,n=0.075,rate=1,fade=true){
 quiet();if(!ac||!d.buffer||mute)return;
 const t=ac.currentTime;let s=(f-delay())/24,sec=Math.min(n+(s<0?s:0),d.buffer.duration-Math.max(0,s));
 if(sec<=0)return;
 const src=ac.createBufferSource();src.buffer=d.buffer;source=src;src.playbackRate.value=rate;
 let env=ac.createGain(),when=t+Math.max(0,-s)/rate,end=when+sec/rate;
 src.connect(env);env.connect(gain);
 let ramp=Math.min(fade ? .006 : .002,(end-when)*.25);
 env.gain.setValueAtTime(0,when);env.gain.linearRampToValueAtTime(1,when+ramp);env.gain.setValueAtTime(1,end-ramp);env.gain.linearRampToValueAtTime(0,end);
 src.onended=()=>{env.disconnect();if(source===src)source=null};
 src.start(when,Math.max(0,s),sec);
}
function clock(){return ac&&ac.state==='running'?ac.currentTime:performance.now()/1000}
function windowAt(){
 // Same time interval for both edit decisions. Widen the audition around the original cut.
 const f=d.events[i].at,N=d.frames;return [Math.max(0,f-30),Math.min(N,f+36)];
}
function resetClock(f){
 if(!run)return;
 if(!d.local)for(let k of [0,4,10,17])packet(fAt(f+k>=run.end?run.start:f+k).id);
 run.base=f;run.wall=performance.now()/1000;run.audio=!!(ac&&ac.state==='running');run.sound=run.audio?ac.currentTime:null;cur=Math.floor(f);
 audible(f,(run.end-f)/24,speed,false);
}
function timerStep(){
 if(!run||!ready)return;
 const t=run.audio?ac.currentTime-run.sound:performance.now()/1000-run.wall;
 let f=Math.floor(run.base+t*24*speed);
 let wrapped=false;
 if(f>=run.end){
  if(!run.loop){cur=d.frames-1;stop();preview=cur;sync();return}
  f=run.start;resetClock(f);wrapped=true;
 }
 if(wrapped||f!==cur){
  cur=f;
  if(!run.loop){let next=nearest(f);if(i!==next){i=next;sync(false,true)}}
  paintScreen();paintTrack();$('time').textContent=tc(cur);
  if(!d.local)for(let k of [4,10,17])packet(fAt(cur+k>=run.end?run.start:cur+k).id);
 }
 raf=requestAnimationFrame(timerStep);
}
function stop(){cancelAnimationFrame(raf);quiet();run=null}
function play(loop,from){
 if(!ready)return;audioOn();
 if(run&&run.loop===loop&&from==null){const was=run.loop;stop();preview=was?null:cur;sync();return}
 stop();let [start,end]=loop?windowAt():[0,d.frames];
 let startF=from??(loop?start:(preview!=null&&preview<d.frames-1?preview:0));
 if(!loop)i=nearest(startF);
 preview=null;run={loop,start,end};resetClock(clamp(startF,start,end-1));sync();raf=requestAnimationFrame(timerStep);
}
function restart(){if(!run)return;resetClock(clamp(cur,run.start,run.end-1))}
function nearest(f){
 let j=1,delta=Infinity;
 for(let k=1;k<a().length;k++){let v=Math.abs(f-(d.events[k].at+a()[k]));if(v<delta){delta=v;j=k}}
 return j;
}
function choose(j){
 if(!ready)return;
 let was=run?.loop;stop();preview=null;roi=null;i=clamp(j,1,edits.length-1);cur=at();save();sync(true);
 if(was)play(true);
}
function listen(f){
 if(run)stop();preview=cur=clamp(Math.round(f),0,d.frames-1);sync();
 if(!mute&&audioOn())audible(cur,.10);
}
function capture(){return {a:edits.slice(),mix,i}}
function record(old){
 if(old.mix===mix&&old.a.every((x,j)=>x===edits[j]))return;
 historyList.push(old);if(historyList.length>80)historyList.shift();save();$('undo').disabled=false;
}
function switchEdit(v){
 if(!ready)return;let was=orig;orig=v;
 if(preview!=null&&!run)preview=null;
 if(run&&was!==orig&&(mix!==0))restart();
 sync();
}
function setValue(z,write=true){
 if(run&&!run.loop)stop();
 const old=capture(),prevDelay=delay();
 orig=false;preview=null;
 if(soundMode)mix=clamp(Math.round(z),-12,12);else edits[i]=clamp(Math.round(z),...C.range(d,edits,i));
 if(!run)cur=at();if(write)record(old);
 if(run&&prevDelay!==delay())restart();
 sync();
}
function undo(){
 let q=historyList.pop();if(!q)return;
 edits=q.a;mix=q.mix;i=q.i;orig=false;preview=null;save();if(run?.loop){[run.start,run.end]=windowAt();resetClock(run.start)}else restart();sync();
}
function analyze(){
 const p=C.pair(d,a(),i,roi);let claim;
 const {L,R}=p;
 if(!L.samples||!R.samples)claim='One frame. No motion pair.';
 else if(L.speed<.15&&R.speed<.15)claim='Both sides hold still';
 else if(L.speed<.15)claim='Stillness breaks into motion';
 else if(R.speed<.15)claim='Motion comes to rest';
 else if(!p.both)claim='Movement splits directions';
 else if(p.angle<=30)claim='Direction carries through';
 else if(p.angle>=140)claim='Direction reverses';
 else claim='Motion turns '+p.angle+'°';
 if(mode==='heat')claim=(!L.samples||!R.samples)?'No pair on one side':Math.abs(R.delta-L.delta)<1?'Similar light change':R.delta>L.delta?'More change after the cut':'More change before the cut';
 if(mode==='predict')claim=L.samples?'Where would motion go?':'No prior motion to project';
 const speedText=s=>s.samples?k2(s.speed):'—';
 let evidence=(roi?'Region  ·  ':'')+(p.both?p.angle+'° apart   ·   ':'')+speedText(L)+' out   /   '+speedText(R)+' in   px/f';
 if(mode==='heat')evidence='Mean light change   '+(L.samples?L.delta.toFixed(1):'—')+' / '+(R.samples?R.delta.toFixed(1):'—')+' of 255';
 if(mode==='predict')evidence=L.samples?'Dashed boxes project three frames ahead.':'Try a longer outgoing shot.';
 if(mode==='image')evidence=roi?'Comparing the same region in both frames.':'Tap to isolate a region. Drag to scrub.';
 $('claim').textContent=claim;$('evidence').textContent=evidence;
 return p;
}
const icons={
 play:'<svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path d="M4 2 18 10 4 18z"/></svg>',
 pause:'<svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path d="M3 2h5v16H3zM12 2h5v16h-5z"/></svg>',
 speaker:s=>'<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" fill="none"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/>'+(s?'<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>':'<path d="M15 8l7 8m-7 0 7-8"/>')+'</svg>'
};
function sync(recut=false,skip=false){
 if(!ready)return;
 if(!skip){
  $('loop').innerHTML=(run?.loop?icons.pause:icons.play)+(run?.loop?'Pause':'Loop cut');
  $('all').textContent=run&&!run.loop?'Pause':'Play film';$('rate').textContent=speed+'×';
  $('mute').innerHTML=icons.speaker(d.buffer&&!mute);$('mute').setAttribute('aria-label',!d.buffer?'No audio':mute?'Enable sound':'Mute sound');$('mute').disabled=!d.buffer;
  press('original',orig);press('trial',!orig);press('pic',!soundMode);press('snd',soundMode);
  $('snd').disabled=!d.buffer;$('clear').hidden=!roi;
  for(let b of $('modes').children)b.setAttribute('aria-pressed',String(mode===b.dataset.view));
 }
 $('prev').disabled=i===1;$('next').disabled=i===d.events.length-1;
 $('cutno').textContent='Cut '+i+' / '+(d.events.length-1);
 $('time').textContent=tc(run?cur:preview??at());$('undo').disabled=!historyList.length;
 let [lo,hi]=soundMode?[-12,12]:C.range(d,edits,i),v=soundMode?delay():a()[i];
 $('value').textContent=signed(v)+' f  /  '+signed(Math.round(v*1000/24))+' ms';
 let slider=$('roll');slider.min=lo;slider.max=hi;slider.value=clamp(v,lo,hi);
 slider.setAttribute('aria-label',soundMode?'Shift whole mix in frames':'Shift picture cut in frames');
 slider.disabled=lo===hi;$('less').disabled=v<=lo;$('more').disabled=v>=hi;
 $('hint').textContent=orig?'Editing returns to My edit.':soundMode?(mix===0?'Shift sound across the film.':mix<0?'Whole mix plays earlier.':'Whole mix plays later.'):!v?'Drag the cut. Sound stays put.':v===lo||v===hi?'End of available frames.':v>0?'Outgoing shot holds longer.':'Incoming shot starts earlier.';
 $('suggest').textContent=soundMode?'Zero mix':'Find match';
 analyze();if(!skip)draw();
}
function draw(){paintScreen();paintTrack()}
const colorFor=(x,y)=>'hsl('+((360+Math.atan2(y,x)*180/Math.PI+50)%360)+' 100% 69%)';
function overlay(g,x,y,w,h,fr,kind,last=false,projection=false){
 let start=fr.id;
 if(kind==='image'&&!roi)return;
 if(!last&&fr.rel===0)return;
 if(last&&fr.rel>=fr.e.src.length-1)return;
 let field=fr.id+(last?1:0);
 g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();
 const sx=w/16,sy=h/12,line=Math.max(1,w/285);
 for(let r=0;r<12;r++)for(let c=0;c<16;c++){
  let b=C.block(d.flow,field,c,r),mag=Math.hypot(b.vx,b.vy);
  const X=(c+.5)*sx,V=(r+.5)*sy;
  const ok=C.contains(c,r,roi);
  if(!ok){g.fillStyle='#0006';g.fillRect(c*sx,r*sy,sx+.4,sy+.4);continue}
  if(kind==='heat'&&b.delta>=3){
   g.fillStyle='hsla('+clamp(55-b.delta,0,55)+' 100% 50% / '+Math.min(.88,.14+b.delta/72)+')';g.fillRect(c*sx,r*sy,sx+.5,sy+.5);
  }
  if((kind==='flow'||kind==='predict')&&b.texture>=4&&mag>.16){
   const mult=kind==='predict'?3:1.6,amp=Math.min(sx*(kind==='predict'?3:1.35),mag*mult*sx/8+sx*.21);
   const dx=b.vx*amp/mag,dy=b.vy*amp/mag;
   const tipX=X+dx,tipY=V+dy;
   const len=Math.min(sx*.23,amp*.42);
   if(projection){
    if(mag<.5||(r+c)%2!==0)continue;
    const p=Math.min(3*mag*sx/8,4*sx);
    g.setLineDash([line*3,line*2]);g.lineWidth=1.5*line;g.strokeStyle=Y;
    g.strokeRect(X+p*b.vx/mag-sx*.43,V+p*b.vy/mag-sy*.43,sx*.86,sy*.86);continue;
   }
   g.beginPath();g.moveTo(X,V);g.lineTo(tipX,tipY);g.lineTo(tipX-len*(b.vx+b.vy*.7)/mag,tipY-len*(b.vy-b.vx*.7)/mag);
   g.moveTo(tipX,tipY);g.lineTo(tipX-len*(b.vx-b.vy*.7)/mag,tipY-len*(b.vy+b.vx*.7)/mag);
   g.lineCap='round';g.strokeStyle='#000c';g.lineWidth=line*3.2;g.stroke();g.strokeStyle=colorFor(b.vx,b.vy);g.lineWidth=line*1.55;g.stroke();
  }
 }
 if(roi){g.setLineDash([]);g.lineWidth=2*line;g.strokeStyle=Y;g.strokeRect((roi.x-1)*sx,(roi.y-1)*sy,sx*3,sy*3)}
 g.restore();
}
function paintScreen(){
 const [g,w,h,r]=sizeCanvas('stage'),pair=!run&&preview==null;
 g.fillStyle='#080808';g.fillRect(0,0,w,h);guides=[];
 const margin=Math.round(2*r),bound=at(),T=pair?2:1,cell=(w-(T-1)*margin)/T;
 let ww=Math.min(cell,h*4/3),hh=ww*.75;
 const p=C.pair(d,a(),i,roi);
 for(let j=0;j<T;j++){
  const frame=pair?(j?p.inc:p.out):fAt(run?cur:preview);
  const x=(w-ww*T-margin*(T-1))/2+j*(ww+margin),y=(h-hh)*.5;
  shot(g,frame.id,x,y,ww,hh);
  guides.push({x:x/w,y:y/h,w:ww/w,h:hh/h,f:frame.f});
  if(!run||run.loop){
   let first=frame.f===frame.e.at+a()[frame.i],single=frame.e.frames+(a()[frame.i+1]||0)-a()[frame.i]===1;
   if(!single)overlay(g,x,y,ww,hh,frame,mode,first);
   if(mode==='predict'&&!single){
    if(!pair||j===0)overlay(g,x,y,ww,hh,frame,mode,first,true);
    if(pair&&j&&p.before>1)overlay(g,x,y,ww,hh,p.out,mode,false,true);
   }
  }
 }
 if(pair){
  g.fillStyle=Y;g.fillRect((w-margin)/2,(h-hh)/2,margin,hh);
  $('side1').textContent='OUT  /  '+(p.out.e.year||'A');$('side2').textContent='IN  /  '+(p.inc.e.year||'B');
  $('edge1').textContent='F '+(bound-1);$('edge2').textContent='F '+bound;
 }else{
  $('side1').textContent=run&&!run.loop?'':(run?'LOOP':'SCRUB')+'  /  '+(orig?'ORIGINAL':'EDIT');
  $('side2').textContent='';$('edge1').textContent='';$('edge2').textContent='';
 }
}
function paintTrack(){
 let [g,w,h,r]=sizeCanvas('filmbar'),N=d.frames,sel=at(),x0=sel/N*w;
 const toF=f=>Math.round(f/N*w);
 g.fillStyle='#111';g.fillRect(0,0,w,h);
 const a1=a();let now=run?cur:preview??sel;
 const [s,e]=windowAt();let left=toF(s),right=toF(e);
 for(let j=0;j<d.events.length;j++){
  let seg=d.events[j],from=seg.at+a1[j],to=j+1===a1.length?N:d.events[j+1].at+a1[j+1],x=toF(from),end=toF(to);
  if(x===end)continue;
  g.save();g.beginPath();g.rect(x,0,end-x,h);g.clip();
  let n=Math.max(1,Math.round((end-x)/(h*1.33)));
  for(let k=0;k<n;k++){
   let cx=x+(end-x)*(k+.5)/n,sz=Math.max((end-x)/n,h*4/3);
   g.save();g.beginPath();g.rect(x+(end-x)*k/n,0,(end-x)/n,h);g.clip();
   shot(g,fAt(Math.floor(from+(to-from)*(k+.5)/n)).id,cx-sz/2,(h-sz*.75)/2,sz,sz*.75,true);g.restore();
  }
  g.restore();g.fillStyle=K;g.fillRect(x,0,r,h);
 }
 g.fillStyle='#0009';g.fillRect(0,0,left,h);g.fillRect(right,0,w-right,h);
 g.lineWidth=2*r;g.strokeStyle=Y;g.strokeRect(left+r,r,Math.max(1,right-left-2*r),h-2*r);
 g.fillStyle=Y;g.fillRect(x0-r,0,r*2,h);
 if(run||preview!==null){g.fillStyle=W;g.fillRect(toF(now)-r,0,r*2,h)}
 ;[g,w,h,r]=sizeCanvas('track');
 g.fillStyle='#121212';g.fillRect(0,0,w,h);
 const detail=span(),scale=w/(detail*2),start=d.events[i].at-detail,fx=f=>(f-start)*scale;
 const audioH=Math.max(h*.28,Math.min(h*.4,32*r)),th=h-audioH,per=Math.max(1,Math.round(th*1.26/scale));
 const clX=fx(sel),ins=fx(d.events[i].at);
 // Each tile is sampled within the interval it represents. Keep two-frame shots.
 for(let j=0;j<d.events.length;j++){
  const from=Math.max(start,d.events[j].at+a1[j]),to=Math.min(start+detail*2,j+1===a1.length?N:d.events[j+1].at+a1[j+1]);
  if(to<=from)continue;
  const col=Math.ceil((to-from)/per);
  for(let k=0;k<col;k++){
   const width=(to-from)/col*scale,x=fx(from)+k*width;
   let z=clamp(Math.floor(from+(k+.5)*(to-from)/col),from,to-1);
   if(j===i-1&&k===col-1)z=sel-1;
   if(j===i&&k===0)z=sel;
   const id=fAt(z).id,sw=Math.max(width,th*4/3);
   g.save();g.beginPath();g.rect(x,0,width,th);g.clip();
   shot(g,id,x+(width-sw)*.5,(th-sw*.75)*.5,sw,sw*.75,true);g.restore();
   g.fillStyle='#0009';g.fillRect(x,0,r,th);
  }
  g.fillStyle=W;g.fillRect(fx(from),0,r,th);
 }
 g.fillStyle='#202020';g.fillRect(0,th,w,audioH);
 const mid=th+audioH/2;
 for(let f=start;f<start+detail*2;f++){
  let mag=(d.wave[f-delay()]||0)/255;
  g.fillStyle=soundMode?Y:'#e5e5e5';
  let m=Math.max(.8*r,mag*audioH*.46);
  g.fillRect(fx(f)+.1*scale,mid-m,Math.max(1,scale*.8),m*2);
  if(f%6===0){g.fillStyle='#aaa';g.fillRect(fx(f),th,r,r*4)}
 }
 if(!orig&&((soundMode&&mix)||(!soundMode&&edits[i]))){
  g.setLineDash([4*r,3*r]);g.strokeStyle=W;g.lineWidth=1.5*r;g.beginPath();g.moveTo(ins,0);g.lineTo(ins,h);g.stroke();g.setLineDash([]);
 }
 let marker=soundMode?ins+delay()*scale:clX;
 g.fillStyle='#000b';g.fillRect(marker-3*r,0,6*r,h);g.fillStyle=Y;g.fillRect(marker-1.6*r,0,3.2*r,h);
 g.beginPath();g.moveTo(marker-9*r,0);g.lineTo(marker+9*r,0);g.lineTo(marker,11*r);g.fill();
 if(soundMode){g.fillStyle=W;g.fillRect(clX-r,0,2*r,th)}
 if(run||preview!==null){g.fillStyle=W;g.fillRect(fx(now)-r,0,2*r,h)}
}
function span(){let stretch=Math.max(6,Math.max(...C.range(d,edits,i).map(Math.abs))+4,soundMode?16:0);return stretch}
function drag(el,begin,move,end,cancel){
 let block=null;
 function pos(e){let b=el.getBoundingClientRect();return {x:clamp((e.clientX-b.left)/b.width,0,1),y:clamp((e.clientY-b.top)/b.height,0,1),w:b.width,h:b.height}}
 el.addEventListener('pointerdown',e=>{
  if(!ready||block||e.button!==0)return;el.setPointerCapture(e.pointerId);e.preventDefault();audioOn();
  let p=pos(e);block={start:p,id:e.pointerId,moved:false};begin?.(block,p);
 });
 el.addEventListener('pointermove',e=>{
  if(!block||e.pointerId!==block.id)return;
  let p=pos(e);if(!block.moved&&Math.hypot((p.x-block.start.x)*p.w,(p.y-block.start.y)*p.h)<4)return;
  block.moved=true;move(block,p);
 });
 el.addEventListener('pointerup',e=>{if(!block||block.id!==e.pointerId)return;let t=block;block=null;end?.(t,pos(e))});
 el.addEventListener('pointercancel',()=>{if(block)cancel?.(block);block=null});
}
function scrubToBar(p){return clamp(Math.round(p.x*d.frames),0,d.frames-1)}
drag($('filmbar'),null,(b,p)=>{const f=scrubToBar(p),n=nearest(f);if(n!==i)roi=null;i=n;listen(f)},(b,p)=>{if(!b.moved)choose(nearest(scrubToBar(p)));else {quiet();save()}});
drag($('stage'),(b,p)=>{
 b.box=guides.find(q=>p.x>=q.x&&p.x<=q.x+q.w&&p.y>=q.y&&p.y<=q.y+q.h);
 b.from=run?cur:preview??b.box?.f??at();
 b.long=setTimeout(()=>{if(!b.moved){b.held=true;if(run&&!run.loop||preview!=null){let target=nearest(b.from);if(target!==i){i=target;roi=null}}info()}},540);
},(b,p)=>{clearTimeout(b.long);if(!b.held)listen(b.from+Math.round(48*(p.x-b.start.x)))},(b,p)=>{
 clearTimeout(b.long);if(b.held)return;
 if(b.moved){quiet();return}
 if(run){const was=run.loop;stop();if(!was)i=nearest(cur);preview=null;sync();return}
 if(!b.box){preview=null;sync();return}
 let x=clamp(Math.floor((p.x-b.box.x)/b.box.w*16),1,14),y=clamp(Math.floor((p.y-b.box.y)/b.box.h*12),1,10);
 roi=roi&&roi.x===x&&roi.y===y?null:{x,y};
 preview=null;sync();
},b=>clearTimeout(b.long));
drag($('track'),(b,p)=>{
 if(run&&!run.loop){stop();preview=null;sync()}b.old=capture();b.span=span();b.v=soundMode?delay():a()[i];b.roll=Math.abs((p.x-.5-b.v/(b.span*2))*p.w)<24;
 b.f=d.events[i].at;
},(b,p)=>{
 if(b.roll){setValue(b.v+Math.round((p.x-b.start.x)*b.span*2),false);if(!run)audible(at(),.07)}
 else listen(b.f+Math.floor((p.x-.5)*b.span*2));
},(b,p)=>{
 if(b.roll){if(!b.moved){stop();preview=null;sync()}else record(b.old)}
 else if(!b.moved)listen(b.f+Math.floor((p.x-.5)*b.span*2));
 if(b.moved&&!run)quiet();
},b=>{if(b.roll){edits=b.old.a;mix=b.old.mix;restart();sync()}});
let previous=null;
$('roll').onpointerdown=()=>{if(ready){if(run&&!run.loop){stop();preview=null;sync()}previous=capture();audioOn()}};
$('roll').oninput=()=>{if(!ready)return;setValue(+$('roll').value,!previous);if(!run&&ac)audible(at(),.08)};
function releaseRange(){if(previous){record(previous);previous=null}}
$('roll').onpointerup=releaseRange;$('roll').onpointercancel=releaseRange;$('roll').onchange=releaseRange;
$('pic').onclick=()=>{soundMode=false;sync()};$('snd').onclick=()=>{if(!d.buffer)return;soundMode=true;sync()};
function step(delta){setValue((soundMode?delay():a()[i])+delta)}
$('less').onclick=()=>step(-1);$('more').onclick=()=>step(1);
$('undo').onclick=undo;$('prev').onclick=()=>choose(i-1);$('next').onclick=()=>choose(i+1);
$('loop').onclick=()=>play(true);$('all').onclick=()=>play(false);
$('mute').onclick=()=>{mute=!mute;audioOn();if(run)restart();sync()};
$('rate').onclick=()=>{speed=speed===1 ? .5 : speed===.5 ? .25 : 1;restart();sync()};
$('original').onclick=()=>switchEdit(true);$('trial').onclick=()=>switchEdit(false);
$('modes').onclick=e=>{let b=e.target.closest('button');if(!ready||!b)return;mode=b.dataset.view;
 if(run&&!run.loop){stop();preview=null}sync()};
$('clear').onclick=()=>{roi=null;sync()};
$('film').onchange=()=>openFilm($('film').value);
$('retry').onclick=()=>openFilm($('film').value);
$('file').onchange=async()=>{
 let files=[...$('file').files].slice(0,2);$('file').value='';
 if(!files.length)return;
 const token=++serial;stop();save();ready=false;abort?.abort();abort=new AbortController();audioOn();
 els.forEach(id=>$(id).disabled=true);$('film').disabled=true;
 try{
  const data=await localMovie(files,ac,abort.signal,(s,t)=>loadStatus(s,t,true));
  if(token!==serial)return;establish(data,'local');toast(data.note,4600);
 }catch(e){
  if(d){ready=true;els.forEach(id=>$(id).disabled=false);$('veil').hidden=true;sync();if(!abort.signal.aborted)toast(e.message,4500)}
  else{openFilm('H');toast(e.message)}
 }finally{$('film').disabled=false}
};
$('cancel').onclick=()=>abort?.abort();
function el(tag,t,cls){let b=document.createElement(tag);if(t!=null)b.textContent=t;if(cls)b.className=cls;return b}
function show(h){
 stop();preview=null;sync();$('heading').textContent=h;$('contents').replaceChildren();
 if(!$('sheet').open)$('sheet').showModal();$('contents').scrollTop=0;
}
function add(tag,t,cls){let x=el(tag,t,cls);$('contents').append(x);return x}
function action(t,func,cls){let b=add('button',t,cls);b.onclick=()=>{$('sheet').close();func()};return b}
function link(t,url){let x=add('a',t);x.href=url;x.target='_blank';x.rel='noopener noreferrer';return x}
function sample(id){
 const b=document.createElement('canvas');b.width=72;b.height=54;shot(b.getContext('2d'),id,0,0,72,54,true);let pic=el('img');pic.alt='';pic.src=b.toDataURL('image/jpeg');return pic
}
$('close').onclick=()=>$('sheet').close();
$('sheet').onclick=e=>{if(e.target===$('sheet')){$('sheet').close()}};
$('cutno').onclick=()=>{
 show('Cuts in '+d.name);
 for(let j=1;j<d.events.length;j++){
  const f=d.events[j].at+a()[j];let node=action('',()=>choose(j),'item'+(j===i?' active':''));
  node.append(el('span',('0'+j).slice(-2)),sample(fAt(f-1).id),sample(fAt(f).id),el('span',tc(f)));
 }
 $('contents').querySelector('.active')?.scrollIntoView({block:'nearest'});
};
function direction(v,ok){
 if(!v.samples)return 'No pair';
 if(!ok)return v.speed<.15?'Still':'Mixed';
 return ['Right','Down-right','Down','Down-left','Left','Up-left','Up','Up-right'][(Math.round(Math.atan2(v.dy,v.dx)*4/Math.PI)+8)%8];
}
function info(){
 show('Cut '+i+'   /   '+tc(at()));let p=analyze();
 add('h3',$('claim').textContent);
 if(roi)add('p','Both measurements use the same 3 × 3 region, centered on column '+(roi.x+1)+', row '+(roi.y+1)+'.');
 let tab=add('table');
 function row(...cols){const tr=el('tr');for(let c of cols)tr.append(el(tab.children.length?'td':'th',c));tab.append(tr)}
 const num=(s,v)=>s.samples?v:'—';
 row('Screen motion','Out','In');row('Direction',direction(p.L,p.okL),direction(p.R,p.okR));
 row('Speed, px/frame',...[p.L,p.R].map(s=>num(s,k2(s.speed))));
 row('Changing area',...[p.L,p.R].map(s=>num(s,Math.round(100*s.active)+'%')));
 row('Light change / 255',...[p.L,p.R].map(s=>num(s,s.delta.toFixed(1))));
 row('Frame pairs',p.L.samples,p.R.samples);
 row('Source frame',...[p.out,p.inc].map(f=>f.src===-1?'Black':f.src));
 row('Screen frames',p.before,p.after);
 add('p',p.both?'The mean motion turns '+p.angle+'°. An angle near zero means the movements point the same way.':'A single angle would conceal weak or conflicting motion. Each side needs a clear direction.');
 if(!d.local&&(p.inc.e.why||p.inc.e.reason))add('small','EDITOR’S NOTE ON THE ORIGINAL CUT');
 if(!d.local&&(p.inc.e.why||p.inc.e.reason))add('p',p.inc.e.why||p.inc.e.reason);
 add('h3','How to read the picture');
 add('p','Flow marks point in the estimated direction. Longer marks mean faster movement. Yellow is right, green down, blue left and pink up. Heat highlights changes in brightness. A camera move also moves the image.');
 add('p','Predict carries each strong outgoing motion forward by three frames at constant velocity. The dashed boxes are projected positions. Look for where the next shot departs from them.');
 add('p',d.local?'Local estimates use block matching on 128 × 96 grayscale samples.':'Dense optical flow uses Farnebäck on 128 × 96 grayscale images. Each arrow represents an 8 × 8 cell. Texture and change weight the speed estimate.');
 add('p','The readout uses up to five frame pairs inside each shot. The picture shows the closest pair. At the splice, a single frame gives no direction. These are screen estimates, never codec vectors or a judgment of quality.');
 action('Show source records',sources);
 action('Export motion data',tensor);
}
$('details').onclick=info;
function sources(){
 show('Source records');
 let {out,inc}=analyze();
 for(let [name,v] of [['OUT',out],['IN',inc]]){
  let e=v.e;add('small',name+'   /   FRAME '+v.f);
  add('h3',[e.title,e.year].filter(Boolean).join(' · '));
  if(e.credit)add('p',e.credit);
  if(e.source)link('Archive record',e.source);
  if(e.rights)link('Catalog rights record',e.rights);
  if(!d.local&&e.sha256)add('small','SHA-256  '+e.sha256);
  if(v.src!==-1)add('p',(d.local?'Local sample ':'Source frame ')+v.src+' · '+(v.src/e.sourceFPS).toFixed(3)+' s into clip.'+(e.mirror?' Mirrored.':' Orientation preserved.'));
 }
 add('p',d.audio);if(!d.local)add('small','Cineosis Lab catalog. Source credits and rights labels follow the catalog. The mixes use synthesized sounds.');
}
function download(obj,name){
 const blob=new Blob([JSON.stringify(obj,null,1)],{type:'application/json'});
 const x=el('a');x.href=URL.createObjectURL(blob);x.download=name;document.body.append(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(x.href),30000)
}
function tensor(){
 const limits=windowAt(),data=[];
 for(let f=limits[0];f<limits[1];f++){
  let z=fAt(f),start=z.e.at+a()[z.i]===f,fields=[];
  for(let y=0;y<12;y++)for(let x=0;x<16;x++)if(C.contains(x,y,roi)){
   const t=C.block(d.flow,z.id,x,y);fields.push([x,y,...(start?[null,null,null]:[t.vx,t.vy,t.delta]),t.luma,t.texture])
  }
  data.push({frame:f,source:z.src,shot:z.i,reset:start,fields});
 }
 download({film:d.name,version:1,fps:24,cut:at(),region:roi,grid:[16,12],pixels:[128,96],method:d.local?'SAD block matching':'Farneback',columns:['col','row','dx','dy','mean absolute luma difference','mean luma','texture'],units:'Pixels per sample. First frame of each shot has null motion.',data},'ICARO-cut-'+i+'-motion.json')
}
function exportEdl(){
 download({title:d.name,editor:'ICARO',version:1,source:d.hash||'Local input',fps:24,totalFrames:d.frames,proxySHA256:d.proxy,mix:d.audio,mixSHA256:d.soundSHA256,mixOffsetFrames:mix,audioRule:'Positive offset delays entire mix. Pad with silence and truncate to picture duration.',sampleSources:d.origins||undefined,rolls:edits,events:C.timeline(d,edits,mix)},'ICARO-'+film+'-edit.json');
}
function menu(){
 show('Cut Lab');
 if(!d.local){
  const reference=d.events[i-1];
  if(reference.id)action('Match the outgoing clip in the archive',()=>location.href='../match/?id='+encodeURIComponent(reference.id));
 }
 action('All Cineosis shots',()=>location.href='../archive/');
 action('Search by flow, heat or composition',()=>location.href='../match/');
 action('Open one or two local videos',()=>$('file').click());
 add('small','One video uses up to 12 seconds and makes a jump cut around a change. Two use up to 6 seconds each with trim space. Files stay in this browser. Sound decoding needs a supported file under 64 MB and 150 seconds.');
 action('How to use the editor',help);
 action('Inspect this cut',info);
 action('Source records',sources);
 action('Export my edit · JSON',exportEdl);
 action('Export motion data · JSON',tensor);
 action('Reset this cut',()=>{soundMode=false;setValue(0)});
 action('Reset film and mix',()=>{let old=capture();edits=zero.slice();orig=false;mix=0;roi=null;record(old);sync()});
 add('small','Original is always preserved. Exports contain frame decisions and measurements. They do not contain footage.');
 if(!d.local)link('Open the original Schism wall','https://hartswf0.github.io/cineosis-lab/lab/schism/motion/#wall');
}
$('menu').onclick=menu;
function help(){
 show('Working a cut');
 const notes=[
  ['Watch','Loop cut plays the same time window around the splice. Play film screens the full sequence with the overlays hidden. Tap the film to return to the frame pair.'],
  ['Move','Drag the yellow line in the lower strip or use − and +. Each step is 1/24 second. The two neighboring shots trade time. Mix moves the entire soundtrack, including its waveform.'],
  ['Inspect','Tap a detail in either frame. The same region is isolated on both sides. Hold the image for the measurements. The upper strip is the full film, the lower strip is a magnified view.'],
  ['Compare','Find match offers other cut positions ranked by motion direction, location and speed. Switch between Original and My edit as the loop plays. Undo restores the previous move.'],
  ['Navigate','Tap a cut in the narrow strip. Open the cut number to reach very short shots. Drag across either strip to scrub with sound.'],
  ['Keys','Space loops. J and L select cuts. Left and right roll by one frame. O and E compare versions. Z undoes.'],
  ['Your files','Open up to two videos. One video proposes a boundary at its strongest sampled change. Your local frame numbers refer to the 24 fps samples. Browser support determines whether the audio can be decoded.']
 ];
 for(let [h,t]of notes){add('h3',h);add('p',t)}
}
$('suggest').onclick=()=>{
 if(soundMode){setValue(0);return}
 const options=C.choices(d,edits,i,roi);show('Other timings');
 if(!options.length){add('p','No timing here has two visible frames on both sides.');return}
 let chosen=[];
 for(let x of options)if(chosen.every(t=>Math.abs(t.z-x.z)>=3)&&x.z!==edits[i]&&chosen.length<3)chosen.push(x);
 if(!chosen.length){add('p','Moving this cut would leave a shot without a motion pair. Use the frame controls to try a one-frame shot.');return}
 add('p','Tap a timing to hear it in the loop. The picture moves and the soundtrack stays in place.');
 for(let x of chosen){
  let p=x.p;
  let b=action('',()=>{setValue(x.z);play(true)},'item');
  b.append(sample(p.out.id),sample(p.inc.id),el('span',signed(x.z)+' f   ·   '+(p.both?p.angle+'° apart':(p.R.speed>p.L.speed?'Speeds up':'Slows down'))));
 }
 add('small',options.length+' measurable positions. Ranked by direction, overlap of moving areas and speed continuity. Different rhythms may work better. Undo reverses each trial.');
};
document.addEventListener('keydown',e=>{
 if(!ready||$('sheet').open||e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
 const f={' ':()=>play(true),j:()=>choose(i-1),l:()=>choose(i+1),arrowleft:()=>step(-1),arrowright:()=>step(1),o:()=>switchEdit(true),e:()=>switchEdit(false),z:undo,escape:()=>{stop();preview=null;sync()}}[e.key.toLowerCase()];
 if(f){e.preventDefault();f()}
});
window.addEventListener('resize',refresh);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready){save();stop();preview=null;sync()}});
window.addEventListener('pagehide',()=>{stop();save()});
openFilm(new URL(location.href).searchParams.get('film')?.match(/^[HABC]$/)?.[0]||'H');
