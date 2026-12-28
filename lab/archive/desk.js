'use strict';
const $=id=>document.getElementById(id),n=x=>x.toLocaleString('en-US'),api=CineosisArchive;
const qs=new URLSearchParams(location.search),modes=['browse','picture','motion','schism'];
let catalog,motion,worker,q,mode=modes.includes(qs.get('mode'))?qs.get('mode'):'browse';
let group=Number(qs.get('g')??-1),rights=qs.get('rights')||'all',only=qs.get('only')||'all';
let at=Math.max(0,Number(qs.get('t'))|0),pos=0,list=[],rank=0,seq=0,timer,note,trail=[],selection=qs.get('b'),order=[],hot=new Map();
let playing=false,run=0,idle=0,dragPlay=false,resumeSearch=false;
const panes=[$('a'),$('b')].map(el=>({el,img:el.querySelector('img'),v:el.querySelector('video'),msg:el.querySelector('em'),title:el.querySelector('span')}));
const B=()=>mode==='browse'?null:list[rank]?.[0],track=i=>motion?.lookup.get(i),kin=()=>mode==='motion'||mode==='schism';
const shot=k=>catalog.shot(k),num=x=>Number(x).toFixed(2),active=()=>panes.filter(p=>!p.el.hidden&&p.s);
const useMotion=async()=>motion||(motion=await api.motion());
const message=(txt,delay=3100)=>{clearTimeout(note);$('message').textContent=txt;$('message').hidden=false;note=setTimeout(()=>$('message').hidden=true,delay)};
const getText=()=> $('query').value.trim();
function sync(){
 const u=new URL('compare.html',location.href);u.searchParams.set('id',shot(q).id);
 if(mode!=='browse')u.searchParams.set('mode',mode);
 if(B()!=null)u.searchParams.set('b',shot(B()).id);
 if(mode==='picture'&&['flow','heat','shape'].includes(qs.get('from')))u.searchParams.set('from',qs.get('from'));
 if(getText())u.searchParams.set('q',getText());
 if(group>=0)u.searchParams.set('g',group);
 if(only!=='all')u.searchParams.set('only',only);
 if(rights!=='all')u.searchParams.set('rights',rights);
 if(kin())u.searchParams.set('t',at);
 history.replaceState(null,'',u);const visual=new URL('./',location.href);visual.search=u.search;visual.searchParams.set('view','focus');if(u.searchParams.has('from'))visual.searchParams.set('mode',u.searchParams.get('from'));$('spatial').href=visual
}
function save(){
 trail.push({q,mode,at,group,only,rights,text:getText(),b:B()!=null?shot(B()).id:null});
 if(trail.length>60)trail.shift();$('back').disabled=false
}
function reset(){group=-1;rights='all';only='all';$('query').value=''}
function stop(){
 playing=false;run++;cancelAnimationFrame(idle);for(const {v}of panes){v.pause();v.playbackRate=1}
 $('play').textContent='Play'
}
function display(p,k){
 if(k==null){p.el.hidden=true;p.v.pause();return}
 const s=shot(k);p.el.hidden=false;
 if(p.s?.k===k){if(!p.v.hasAttribute('src')&&p.img.naturalWidth)p.msg.textContent='';return}
 p.v.pause();p.v.onloadeddata=p.v.onloadedmetadata=p.v.onplaying=p.v.onerror=null;p.el.classList.remove('live');p.msg.textContent='';
 p.s=s;p.v.removeAttribute('src');p.v.load();p.remote=false;
 p.img.onerror=()=>{if(s.poster&&p.img.src!==s.poster)p.img.src=s.poster;else p.msg.textContent='Still unavailable'};
 p.img.alt=s.title;p.img.fetchPriority='high';p.img.src=s.thumb;p.title.textContent=s.title;p.title.title=s.title;
}
function bounds(p){
 const s=p.s,v=p.v,t=track(s.k);
 const end=isFinite(v.duration)?v.duration:s.duration||((t?.len||36)/6);
 const start=kin()?((p===panes[0]?at:list[rank]?.[1]||0)+(t?.origin||0))/6:
  mode==='picture'?Math.max(0,Math.min(end-3,(s.moment||0)-1.5)):0;
 return [Math.min(Math.max(0,end-.08),start),end]
}
function loopLen(){return Math.max(.05,Math.min(kin()?1:mode==='picture'?3:Infinity,...active().map(p=>{const [x,y]=bounds(p);return y-x})))}
function seek(value){
 pos=Math.max(0,Math.min(.9999,value));
 for(const p of active()){
  const v=p.v;if(v.readyState>=1){const t=bounds(p)[0]+pos*loopLen();if(Math.abs(v.currentTime-t)>.013)v.currentTime=t}
 }
 clock()
}
function clock(){
 const start=bounds(panes[0])[0],d=loopLen();
 if(!kin()){$('time').value=Math.round(pos*1000);wave()}
 $('clock').textContent=num(start+(kin()?0:pos*d))+' s';
 $('time').setAttribute('aria-valuetext',kin()?'Match '+num(start)+' to '+num(start+1)+' seconds':num(start+pos*d)+' seconds')
}
function prepare(p){
 if(p.v.hasAttribute('src')&&!p.v.error)return;
 const v=p.v,s=p.s,src=s.clip||s.video;
 if(!src){p.msg.textContent='Study still only';return}
 const open=url=>{
  v.preload='auto';
  p.msg.textContent='Loading…';v.src=url;v.muted=true;v.playsInline=true;
  v.onloadedmetadata=()=>{if(s!==p.s)return;v.currentTime=bounds(p)[0]+pos*loopLen()};
  v.onloadeddata=()=>{if(s!==p.s)return;p.el.classList.add('live');p.msg.textContent=''};
  v.onplaying=()=>{if(s===p.s){p.el.classList.add('live');p.msg.textContent=''}};
  v.onerror=()=>{
   if(s!==p.s||v.getAttribute('src')!==url)return;
   if(url===s.clip&&s.video){open(s.video);if(playing)v.play().catch(()=>{});return}
   p.el.classList.remove('live');p.msg.textContent='Clip unavailable';stop()
  };
 };
 open(src)
}
async function start(){
 if(playing)return;
 if(active().some(p=>!p.s.clip&&!p.s.video)){message('Only a still is available for this shot. Open Source to inspect it.');return}
 playing=true;const token=++run,all=active();$('play').textContent='Pause';
 const jobs=all.map(p=>{prepare(p);if(p.v.readyState>=1)p.v.currentTime=bounds(p)[0]+pos*loopLen();return p.v.play()});
 try{
  await Promise.all(jobs);
  if(token!==run)return;
  // Lock both decoders at the entry, including on loop wraps. Repeated seeks
  // during playback produce a visible stutter for long-GOP source material.
  const align=async()=>{
   all.forEach(p=>{p.v.pause();p.v.playbackRate=1});seek(pos);
   await Promise.all(all.map(({v})=>v.seeking?new Promise(resolve=>{
    const finish=()=>{clearTimeout(id);v.removeEventListener('seeked',finish);resolve()};
    const id=setTimeout(finish,4500);v.addEventListener('seeked',finish,{once:true});
   }):null));
   if(token!==run)return;
   await Promise.all(all.map(p=>p.v.play()))
  };
  await align();
  if(token!==run)return;
  const step=()=>{
   if(!playing||token!==run)return;
   const len=loopLen(),a=panes[0],dt=a.v.currentTime-bounds(a)[0];
   if(all.some(p=>p.v.ended)||dt>=len-.012){
    pos=0;align().then(()=>{if(token===run)idle=requestAnimationFrame(step)}).catch(()=>{if(token===run)stop()});return
   }else if(dt>=0){
    pos=Math.min(1,dt/len);
    if(all.length===2){
     const p=panes[1],v=p.v,t=bounds(p)[0]+dt;
     if(!v.seeking&&!a.v.seeking&&v.readyState>=2){
      const delta=t-v.currentTime;
      if(Math.abs(delta)>.24){align().then(()=>{if(token===run)idle=requestAnimationFrame(step)}).catch(()=>{if(token===run)stop()});return}
      const rate=Math.abs(delta)<.025?1:Math.max(.9,Math.min(1.1,1+delta*.65));
      if(Math.abs(v.playbackRate-rate)>.01)v.playbackRate=rate
     }
    }
    clock()
   }
   idle=requestAnimationFrame(step)
  };step()
 }catch(e){if(token===run){stop();message('Could not play this pair. Try the next shot or open Source.');for(const p of all)if(p.msg.textContent==='Loading…')p.msg.textContent='Retry play'}}
}
function toggle(){playing?stop():start()}
function wave(){
 const c=$('wave'),ctx=c.getContext('2d'),t=track(q),w=c.width,h=c.height;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#ffdf28';
 if(kin()&&t){ctx.fillRect(w*at/t.len,0,Math.max(7,6*w/t.len),h)}
 else{ctx.fillRect(0,0,w*pos,h)}
 ctx.fillStyle='#444';
 if(t){
  const a=motion.raw;
  for(let j=0;j<t.len;j++){
   const i=(t.off+j)*9,size=Math.min(56,2+.20*(a[i]+Math.abs(a[i+3])+Math.abs(a[i+4])+a[i+8]));
   ctx.fillRect(w*j/t.len,(h-size)*.5,Math.max(1,w/t.len-2),size)
  }
 }else for(let j=0;j<40;j++)ctx.fillRect(w*j/40,24,1,16)
}
function pair(go=false){
 stop();pos=0;const b=B(),a=shot(q),trackA=track(q);
 display(panes[0],q);display(panes[1],b);
 const valid=b!=null||mode==='browse';
 $('heading').textContent=mode==='browse'?a.group+' · '+(a.year||'Undated'):kin()?'One second':mode==='picture'&&qs.has('from')?'Compare clips':'Picture match';
 $('use').textContent=mode==='browse'?'Find similar':'Use B as A';$('use').disabled=!valid;
 $('next').textContent=mode==='browse'?'Next shot':'Next B';$('next').disabled=list.length<2;
 $('match').href=a.match>=0?'../match/?id='+a.id:'../match/';
 $('match').textContent=a.match>=0?'Match':'ICARO';
 $('match').title=a.match>=0?'Open A in Match':'Open the 1,080-clip Match collection';
 $('cue').textContent=kin()&&b!=null?'A '+num(bounds(panes[0])[0])+' s  /  B '+num(bounds(panes[1])[0])+' s  ·  Drag to search':mode==='picture'?'Compare three seconds · silent':trackA?'Motion measured · silent preview':a.video||a.clip?'Picture search · silent preview':'Study still · source linked';
 $('time').max=kin()&&trackA?Math.max(0,trackA.len-7):1000;$('time').value=kin()?at:0;
 $('time').disabled=!a.video&&!a.clip;$('play').disabled=active().some(p=>!p.s.clip&&!p.s.video);
 seek(0);wave();sync();paint();
 if(go&&!$('play').disabled)start()
}
let cols=1,rowH=80,cellW=100;
function layout(){
 if(!$('tiles'))return;
 const w=$('tiles').clientWidth;
 cols=Math.max(3,Math.floor(w/(w<470?94:126)));
 cellW=w/cols;rowH=Math.round(cellW*.74);
 $('space').style.height=Math.ceil(list.length/cols)*rowH+'px';paint()
}
function reveal(){if(rank<0)return;const y=Math.floor(rank/cols)*rowH,el=$('tiles');if(y<el.scrollTop||y+rowH>el.scrollTop+el.clientHeight)el.scrollTop=y}
function paint(){
 if(!catalog||!$('tiles'))return;
 const el=$('tiles'),top=el.scrollTop,from=Math.max(0,Math.floor(top/rowH)-1)*cols,to=Math.min(list.length,(Math.ceil((top+el.clientHeight)/rowH)+1)*cols);
 for(const [j,node]of hot)if(j<from||j>=to||node.dataset.k!==String(list[j]?.[0])){node.remove();hot.delete(j)}
 for(let j=from;j<to;j++){
  const k=list[j][0];let tile=hot.get(j);
  if(!tile){
   const s=shot(k),im=document.createElement('img');
   tile=document.createElement('button');tile.className='tile';tile.dataset.k=k;
   tile.setAttribute('aria-label',s.title+' · '+(s.year||'Undated')+' · '+s.group);tile.title=tile.getAttribute('aria-label');
   tile.onclick=()=>choose(j);
   im.alt='';im.loading='lazy';im.fetchPriority='low';im.decoding='async';im.onerror=()=>{if(s.poster&&im.src!==s.poster)im.src=s.poster;else tile.classList.add('failed')};if(s.match<0)im.src=s.thumb;
   if(s.match>=0){
    const m=s.match;
    im.removeAttribute('src');im.onerror=null;im.src=api.absolute('../schism/motion/mini.webp');
    im.style.cssText='width:3600%;height:3000%;max-width:none;position:absolute;left:'+(-100*(m%36))+'%;top:'+(-100*Math.floor(m/36))+'%;object-fit:fill'
   }
   tile.append(im);const cap=document.createElement('span');cap.textContent=s.year||'n.d.';tile.append(cap);
   if(track(k)){const m=document.createElement('i');m.textContent=s.match>=0?'M+':'M';tile.append(m)}
   $('space').append(tile);hot.set(j,tile)
  }
  const selected=k===(mode==='browse'?q:B());tile.classList.toggle('selected',selected);tile.setAttribute('aria-pressed',String(selected));
  Object.assign(tile.style,{left:(j%cols)*cellW+'px',top:Math.floor(j/cols)*rowH+'px',width:cellW-3+'px',height:rowH-3+'px'})
 }
 $('where').textContent=list.length? n(Math.min(list.length,Math.floor(top/rowH)*cols+1))+' / '+n(list.length):''
}
function choose(j){
 if(!list[j])return;
 const go=playing;save();rank=j;
 if(mode==='browse'){q=list[rank][0];at=0}
 pair(go);reveal()
}
function render(results,evaluated=null){
 list=results;
 const want=mode==='browse'?q:catalog.byId.get(selection);
 // Keep a chosen ICARO candidate even when another shot from its film
 // wins the one-per-source picture comparison.
 if(mode==='picture'&&['flow','heat','shape'].includes(qs.get('from'))&&want!=null&&want!==q&&
   !getText()&&group===-1&&rights==='all'&&only==='all'&&!list.some(x=>x[0]===want)){
  const f=catalog.family[catalog.rows[want][1]];
  const off=list.findIndex(x=>catalog.family[catalog.rows[x[0]][1]]===f);
  if(off>=0)list.splice(off,1);
  list.unshift([want,0,0,null])
 }
 rank=Math.max(0,list.findIndex(x=>x[0]===want));selection=null;
 if(mode==='browse'&&list.length&&list[rank][0]!==q){q=list[rank][0];at=0}
 $('stat').textContent=list.length?(mode==='browse'?n(list.length)+(list.length===1?' shot':' shots'):n(list.length)+' films · '+n(evaluated)+' shots'):'No matches · clear filters';
 $('tiles').scrollTop=0;layout();pair(resumeSearch&&results.length>0);resumeSearch=false;reveal()
}
async function search(){
 const token=++seq;clearTimeout(timer);
 stop();$('stage').dataset.mode=mode;for(const e of document.querySelectorAll('[data-m]'))e.setAttribute('aria-pressed',String(e.dataset.m===mode));
 const query=getText(),filtered=rights!=='all'||group!==-1||only!=='all';
 $('filters').classList.toggle('on',filtered);$('clear').hidden=!filtered&&!query;
 $('stat').textContent=mode==='browse'?'Finding shots…':kin()?'Comparing motion…':'Loading picture index…';
 const f=$('tiles');f.inert=true;$('next').disabled=$('use').disabled=true;
 try{
  if(kin()||only==='motion')await useMotion();if(token!==seq)return;
  if(kin()&&!track(q)){mode='picture';message('A has picture data only. Choose an M tile for motion.');return search()}
  if(kin())at=Math.min(at,track(q).len-7);
  if(mode==='browse'){
   const valid=catalog.filter(query,group,rights,k=>only==='motion'?!!track(k):only==='match'?catalog.rows[k][9]>=0:true);
   const yes=new Set(valid);render(order.filter(k=>yes.has(k)).map(k=>[k]));f.inert=false;return
  }
  display(panes[0],q);display(panes[1],null);
  if(!worker){worker=new Worker('search.js');worker.onmessage=({data:d})=>{
   if(d.seq!==seq)return;f.inert=false;if(d.error){failure(d.error);return}
   render(d.results,d.evaluated)
  };worker.onerror=()=>{worker.terminate();worker=null;failure('Search worker unavailable')}}
  worker.postMessage({seq:token,mode,q,at,query,group,rights,only})
 }catch(e){failure(e.message)}
}
function failure(reason){$('stat').textContent='Search failed';$('tiles').inert=false;message(reason,5500)}
function pickMode(m){
 if(!catalog)return;
 if((m==='motion'||m==='schism')&&!track(q)&&motion){
  show('Choose a moving shot');add('p','A has no measured movement. Keep this picture and find a visually similar shot with motion, or browse all measured clips.');
  button('Find similar motion-ready shots',()=>{save();reset();only='motion';mode='picture';search()});
  button('Browse measured clips',()=>{save();reset();only='motion';mode='browse';search()});return
 }
 if(m!==mode)save();
 if(mode==='browse'&&m!=='browse'){$('query').value='';if(group===4)group=-1}
 if(!kin()&&(m==='motion'||m==='schism'))at=Math.max(0,Math.round(bounds(panes[0])[0]*6+pos*loopLen()*6)-3);
 mode=m;search()
}
function show(title){
 stop();$('sheetTitle').textContent=title;$('body').replaceChildren();if(!$('sheet').open)$('sheet').showModal();$('body').scrollTop=0
}
function add(tag,t){const el=document.createElement(tag);if(t!=null)el.textContent=t;$('body').append(el);return el}
function link(t,u){
 if(!u||!/^(https?:|\.\.\/|\.\/)/.test(u))return;
 const a=add('a',t);a.href=u;return a
}
function button(t,f){const b=add('button',t);b.onclick=()=>{$('sheet').close();f()};return b}
function records(){
 show('Source records');
 if(kin()&&B()!=null){
  const describe=k=>{
   const s=track(k),i=k===q?at:list[rank][1];let x=0,y=0,dx=0,dy=0;
   for(let j=1;j<=6;j++){
    const o=(s.off+i+j)*9,raw=motion.raw,sc=motion.meta.scale,f=motion.meta.floor;
    const value=d=>f[d]*Math.sinh(sc[d]*raw[o+d]);
    x+=value(3);y+=value(4);dx+=value(1);dy+=value(2)
   }
   const dir=(X,Y)=>Math.hypot(X,Y)<.55?'still':['right','down-right','down','down-left','left','up-left','up','up-right'][(Math.round(4*Math.atan2(Y,X)/Math.PI)+8)%8];
   return 'center '+dir(x,y)+' · edges '+dir(dx,dy)
  };
  add('h3','What moved in this second');
  add('p','A · '+describe(q));add('p','B · '+describe(B()));
  add('small','Center is measured relative to the edges.'+(mode==='schism'?' Schism penalizes close picture matches.':''))
 }
 for(const [i,p]of active().entries()){
  const s=p.s,t=track(s.k),start=bounds(p)[0];
  add('h3',(i?'B · ':'A · ')+s.title);add('p',[s.year,s.group,s.genre,s.creator||s.director].filter(Boolean).join(' · '));
  add('small',s.id+'\n'+(s.start==null?'Reel time unknown':'Reel '+num(s.start)+' s')+' · Clip +'+num(start)+' s'+(s.duration!=null?' · '+num(s.duration)+' s total':''));
  if(t)add('small','6 Hz · '+t.len+' samples · '+(s.match>=0?'ICARO and full motion':'full motion')+'\nSHA-256 '+t.sha);
  add('p',s.license?'Candidate license from the Lab attribution table. Verify the record before reuse.':'No license on file. Review before reuse.');
  if(s.record)link('Possible source · '+(s.found||'Archive.org'),s.record);
  if(s.license)link('License record',s.license);
  if(s.page&&s.page!==s.record)link('Source page',s.page);
  if(s.video)link('Original clip',s.video);
  link('Inspect in Cineosis Lab','../?shot='+s.id+'#wall');
  if(s.match>=0){link('ICARO Match · with sound','../match/?id='+s.id);link('Schism · tracked action','../schism/twins/?clip='+s.id+'&at='+num(start))}
  button('Set as A',()=>{save();q=s.k;at=Math.round(start*6);reset();search()})
 }
 button('Export shot records',()=>{
  const data={revision:catalog.meta.revision,mode,mirror:false,query:getText(),shots:active().map(p=>({...p.s,windowSeconds:bounds(p)[0],track:track(p.s.k)||null}))};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='cineosis-shots.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 })
}
function filters(){
 show('Filter the archive');
 const select=(label,values,current)=>{
  const l=add('label',label),s=add('select');s.id='filter-'+$('body').children.length;l.htmlFor=s.id;
  for(const [k,t] of values)s.add(new Option(t,k));s.value=current;return s
 };
 const f=select('Collection',[[-1,'All collections'],...catalog.meta.groups.map((g,i)=>[i,g+' · '+n(catalog.meta.counts[i])])],group);
 const a=select('Coverage',[['all','All shots'],['motion','Measured motion · M'],['match','ICARO Match · M+']],only);
 const r=select('Source record',[['all','Any rights status'],['pd','Public domain or CC0 label'],['by','CC BY label'],['review','Missing or uncertain attribution']],rights);
 add('p','Rights filters use the Lab’s source matches. Check attribution and terms before reuse.');
 button('Apply filters',()=>{save();group=+f.value;rights=r.value;only=a.value;search()}).className='primary';
 button('Clear all',()=>{save();reset();search()})
}
function about(){
 show('Cineosis Archive');
 add('h3',n(catalog.meta.n)+' shots · '+n(catalog.meta.sources)+' source folders');
 add('p','Browse by title, year, creator or shot ID. Select A, then choose Picture. Each result comes from another film. Tap Next B to compare or Use B as A to follow a chain.');
 add('p','Picture compares 512-dimensional CLIP images. Motion compares one second of movement at a time. Drag the yellow band to change the question. Schism keeps the movement and penalizes similar pictures.');
 if(motion)add('p','M marks '+n(motion.meta.clips)+' clips with measured motion. The search tests up to '+n(motion.meta.windows)+' overlapping windows at 6 Hz. The camera estimate comes from the edges. Zoom, grain or a crowded border can mislead it.');
 add('p','M+ opens one of '+n(catalog.meta.match)+' deeper ICARO studies with Flow, Heat, Shape, Timing and Relative searches, sound and a cut editor. The full archive uses silent previews. Media availability depends on the source host.');
 link('Watch the 30-second study','../match/study.mp4');link('ICARO Match','../match/');link('Cut Lab · four films','../cut-lab/');link('Schism wall','../schism/#wall');link('Cineosis Lab','../');link('Index and checks','./method.html');
}
function bind(){
 $('query').value=qs.get('q')||'';
 $('query').oninput=()=>{clearTimeout(timer);timer=setTimeout(search,175)};
 $('query').onkeydown=e=>{if(e.key==='Enter'){$('query').blur();clearTimeout(timer);search()}};
 $('clear').onclick=()=>{save();reset();search()};$('filters').onclick=filters;$('record').onclick=records;$('about').onclick=about;$('done').onclick=()=>$('sheet').close();
 $('back').onclick=()=>{if(!trail.length)return;const s=trail.pop();({q,mode,at,rights,only,group}=s);$('query').value=s.text;selection=s.b;$('back').disabled=!trail.length;search()};
 $('new').onclick=()=>{save();const ids=mode==='browse'&&list.length?list.map(r=>r[0]):Array.from(motion?.lookup.keys()||order);q=ids[Math.floor(Math.random()*ids.length)];at=0;search()};
 $('use').onclick=()=>{if(mode==='browse'){pickMode('picture');return}if(B()!=null){save();q=B();at=list[rank][1];search()}};
 $('next').onclick=()=>{if(list.length>1)choose((rank+1)%list.length)};
 $('copy').onclick=async()=>{sync();try{await navigator.clipboard.writeText(location.href);message('Link copied')}catch{show('Share this search');add('small',location.href)}};
 for(const b of document.querySelectorAll('[data-m]'))b.onclick=()=>pickMode(b.dataset.m);
 for(const p of panes)p.el.onclick=toggle;$('play').onclick=toggle;
 $('tiles').onscroll=()=>requestAnimationFrame(paint);
 new ResizeObserver(layout).observe($('tiles'));
 $('time').onpointerdown=()=>{dragPlay=playing;stop()};
 $('time').oninput=()=>{
  stop();if(kin()){
   at=+$('time').value;pos=0;wave();clock();if(!panes[0].v.src)prepare(panes[0]);seek(0);
   clearTimeout(timer);timer=setTimeout(search,150)
  }else{for(const p of active())prepare(p);seek(+$('time').value/1000);wave()}
 };
 $('time').onchange=()=>{if(kin()){clearTimeout(timer);resumeSearch=dragPlay;search()}else if(dragPlay)start();dragPlay=false};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 document.onkeydown=e=>{if($('sheet').open||e.target.matches('input,select,button,a'))return;if(e.code==='Space'){e.preventDefault();toggle()}if(e.key==='ArrowRight')$('next').click();if(e.key==='ArrowLeft'&&rank>0)choose(rank-1)}
}
async function init(){
 try{
  $('stage').inert=true;catalog=await api.open();
  // Interleave folders on the first screen. Keep original row IDs for all searches.
  const groups=new Map();for(const [k,r] of catalog.rows.entries()){
   const f=catalog.films[r[1]][0];if(!groups.has(f))groups.set(f,[]);groups.get(f).push(k)
  }
  const preferred=[535,0,633,672,1,673].map(k=>catalog.byMatch[k]);
  const initial=new Set(preferred.map(k=>catalog.films[catalog.rows[k][1]][0]));
  for(const k of catalog.byMatch){const r=catalog.rows[k],src=catalog.films[r[1]][0];if(!initial.has(src)&&r[7]&2){preferred.push(k);initial.add(src)}if(preferred.length===24)break}
  const used=new Set(preferred);
  order=preferred.slice();
  const buckets=Array.from(groups.values());
  for(let i=0;i<Math.max(...buckets.map(v=>v.length));i++)for(const a of buckets)if(i<a.length&&!used.has(a[i]))order.push(a[i]);
  q=catalog.byId.get(qs.get('id'))??order[0];if(qs.has('id')&&!catalog.byId.has(qs.get('id')))message('Unknown shot ID. Showing the archive.');
  bind();display(panes[0],q);$('stage').inert=false;
  useMotion().then(()=>{hot.clear();$('space').replaceChildren();paint();wave();if(mode==='browse'&&track(q))$('cue').textContent='Motion measured · silent preview'}).catch(()=>message('Motion unavailable. Picture search is still available.'));
  search()
 }catch(e){failure(e.message);$('cue').textContent='Reload to try again.'}
}
init();
