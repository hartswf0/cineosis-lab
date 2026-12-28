'use strict';
const $=s=>document.getElementById(s),api=CineosisArchive,qs=new URLSearchParams(location.search);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),fmt=n=>n.toLocaleString('en-US');
const svg=k=>'<svg aria-hidden="true"><use href="#'+k+'"/></svg>';
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x};
const icon=(e,k,label)=>{e.innerHTML=svg(k);if(label){e.title=label;e.setAttribute('aria-label',label)}};
const xy=(e,x,y,w,h)=>{const s=e.style;s.left=x+'px';s.top=y+'px';if(w!=null)s.width=w+'px';if(h!=null)s.height=h+'px'};
const brief=k=>{
 const s=shot(k);
 return s.title.replace(/, The$/i,'').replace(/ *\(An Introduction\)$/i,'')+(s.year?' · '+s.year:'')
};
const label=k=>{const s=shot(k);return s.title+(s.year?' · '+s.year:'')};
const layers={picture:'Picture',motion:'Motion',schism:'Schism',flow:'Flow',heat:'Heat',shape:'Shape'};
const tips={picture:'Similar pictures from other films',motion:'Match one second of movement',schism:'Similar movement in different pictures',flow:'Similar directions of travel',heat:'Where and when the picture changes',shape:'Similar outlines and tonal masses'};
const isTime=m=>m==='motion'||m==='schism',isBoard=m=>['flow','heat','shape'].includes(m);
const LS='cineosis-visual-1',reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
let cat,pre,tex=new Map(),book,knn,bridge,tracks,worker,pending=0,found=[],rankEnd=0,tab='explore',level=-1,mode='picture',q,at=0,pins=[],pile=false,stack=0,span=56,zoom=1,trail=[],hot=new Map(),slots=[],peek=-1,toastId,drag,scrollId,shift=false,openMatch=0;
let density=1, ready=false,playing=false,media=null,frame=0,raf=0,token=0,context,voiceBank,sound=false,node=null,startClock=0,seekResume=false,clockFrom=0,pausedFromModal=false;
const shot=k=>cat.shot(k),mi=k=>cat.rows[k][9],track=k=>tracks?.lookup.get(k);
const kin=()=>isTime(mode),board=()=>isBoard(mode);
const coversURL='covers.webp',miniURL='../schism/motion/mini.webp',wall=$('wall'),stage=$('stage'),focus=$('focus'),movie=$('movie');
const now=()=>performance.now()/1000;
function toast(msg,t=2400){clearTimeout(toastId);$('note').textContent=msg;$('note').hidden=false;toastId=setTimeout(()=>$('note').hidden=true,t)}
function kpi(text,busy=false){$('status').textContent=text;$('status').classList.toggle('busy',busy)}
function hint(t){$('cue').textContent=t}
function browserSave(){
 try{localStorage.setItem(LS,JSON.stringify({span,zoom,density,pins:pins.map(p=>({...p,k:cat.rows[p.k][0]}))}))}catch{toast('Kept until this tab closes')}
}
function attrs(e,t){e.title=t;e.setAttribute('aria-label',t)}
function linkFor(k=q,a=at,m=mode,pair=null){
 const u=new URL(pair==null?'./':'compare.html',location.href);
 u.searchParams.set('id',shot(k).id);
 if(pair==null)u.searchParams.set('view','focus');
 u.searchParams.set('mode',pair!=null&&isBoard(m)?'picture':m);
 if(isTime(m))u.searchParams.set('t',a);
 if(pair!=null&&pair>=0){u.searchParams.set('b',shot(pair).id);if(isBoard(m))u.searchParams.set('from',m)}
 return u
}
function sync(){
 history.replaceState(null,'',linkFor());
 $('back').disabled=!trail.length;
 $('saved').textContent=pins.length;
 const yes=pins.some(p=>p.k===q);
 $('save').setAttribute('aria-pressed',yes);attrs($('save'),yes?'Remove this shot from Kept':'Keep this shot');
 $('pile').setAttribute('aria-pressed',pile);attrs($('pile'),pile?'Spread frames back to the edges':'Stack related shots');
 $('compareBtn').disabled=!found.length;
}
function snap(){return {q,at,mode,pins:pins.map(p=>({...p})),level,tab,pile,stack,scroll:wall.scrollTop,span,shift,density}}
function save(){if(!ready)return;trail.push(snap());if(trail.length>60)trail.shift();$('back').disabled=false}
function undo(){
 const s=trail.pop();if(!s)return;stopPeek();cancelDrag();
 ({pins,mode,tab,level,pile,stack,span,shift,density}=s);
 $('span').value=span;browserSave();center(s.q,s.at,false,s.scroll)
}
function pin(k,side=null,y=.5,remove=false){
 save();
 const old=pins.find(a=>a.k===k);pins=pins.filter(p=>p.k!==k);
 if(!remove){
  const seat=side??(pins.filter(a=>a.side==='left').length<=pins.filter(a=>a.side==='right').length?'left':'right');
  pins.unshift({k,side:seat,y:clamp(y,0,1),at:k===q?at:(found.find(a=>a[0]===k)?.[1]||0),mode});
  toast(old?'Moved to the edge':'Kept · '+pins.length,1300)
 }else toast('Removed from Kept',1100);
 browserSave();sync();layout();populate(wall.scrollTop)
}
function fail(e){
 $('table').inert=false;kpi('Could not open archive');hint('Tap to reload');stage.onclick=()=>location.reload();
 console.error(e)
}
async function file(name){
 const r=await fetch(name);
 if(!r.ok)throw Error('Could not read '+name);
 return r.json()
}
async function neighbors(){
 const data=await file('groups.json');
 if(data.revision!==cat.meta.revision||data.groups.flat().length!==cat.rows.length)throw Error('Archive groups changed');
 book=data.groups;
 fetch('bridge.bin').then(async r=>{
  if(!r.ok)return;
  const b=await r.arrayBuffer();
  if(b.byteLength!==4*cat.rows.length)return;
  if(crypto.subtle){
   const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
   if(h!==data.bridgeSHA256)return
  }
  bridge=new Uint16Array(b);if(ready)paintLenses()
 }).catch(()=>{});
 const raw=await fetch('near.bin').then(r=>{if(!r.ok)throw Error('Table unavailable');return r.arrayBuffer()});
 if(raw.byteLength!==2*32*cat.rows.length)throw Error('Table incomplete');
 if(crypto.subtle){
  const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
  if(h!==data.sha256)throw Error('Neighbour table changed')
 }
 knn=new Uint16Array(raw)
}
function imageFor(k,e,what='picture',priority=false){
 const s=shot(k),i=mi(k),idx=tex.get(k);
 const sheet=(url,j,x,y)=>{
  e.style.backgroundImage='url('+url+')';e.style.backgroundSize=(100*x)+'% '+(100*y)+'%';
  e.style.backgroundPosition=(100*(j%x)/(x-1))+'% '+(100*Math.floor(j/x)/(y-1))+'%';
 };
 e.className='art';e.replaceChildren();e.removeAttribute('style');e.dataset.item=k;
 if(isBoard(what)&&i>=0){sheet(what+'.webp',i,36,30);return}
 if(idx!=null){sheet(coversURL,idx,12,Math.ceil(tex.size/12));return}
 if(i>=0){sheet(miniURL,i,36,30);return}
 const img=el('img');img.alt='';img.draggable=false;img.decoding='async';
 img.fetchPriority=priority?'high':'auto';e.classList.add('wait');
 img.onload=()=>{if(img.parentNode===e){img.classList.add('loaded');e.classList.remove('wait')}};
 img.onerror=()=>{
  if(s.poster&&img.src!==s.poster){img.src=s.poster;return}
  if(img.parentNode===e){e.classList.remove('wait');e.classList.add('failed')}
 };
 e.append(img);img.src=s.thumb
}
function art(k,view,priority){let e=el('span');imageFor(k,e,view,priority);return e}
function pick(k,cls,what='picture'){
 const e=el('button',cls);e.dataset.k=k;attrs(e,label(k));e.append(art(k,what,cls==='card'));return e
}
function setCenter(k){
 imageFor(k,$('hero'),'picture',true);
 const img=$('poster'),s=shot(k);img.classList.remove('ready');
 img.onerror=()=>{if(img.src!==s.thumb)return;if(s.poster&&s.poster!==s.thumb)img.src=s.poster};
 img.onload=()=>{if(+$('hero').dataset.item===k)img.classList.add('ready')};
 img.fetchPriority='high';img.src=s.thumb;
 focus.dataset.playing='';focus.classList.remove('evidence');
 $('caption').textContent=brief(k);attrs($('source'),label(k)+' · Source');
 $('focusMsg').textContent='';
}
function grid(w,h,left,right,targets){
 const lines=$('lines');lines.setAttribute('viewBox','0 0 '+w+' '+h);
 const seg=Math.max(3,Math.round((right-left)/34)),b=Math.max(5,Math.round(left/18));
 let d='',base='',accent='';const f=v=>Math.round(v*10)/10;
 for(let i=1;i<seg;i++){const x=left+(right-left)*i/seg;d+='M'+f(x)+' 0V'+h}
 for(let j=0;j<2;j++){
  const edge=j?right:left;
  accent+='M'+f(edge)+' 0V'+h;
  for(let i=1;i<b;i++){
   const x=edge+(j?1:-1)*(left*(1-(1-i/b)**2));d+='M'+f(x)+' 0V'+h
  }
 }
 const nr=Math.max(4,Math.round(h/35));
 for(let row=1;row<nr;row++){
  const y=row*h/nr;
  for(let j=0;j<=44;j++){
   let x=w*j/44,yy=y;
   const l=x<left,dist=l?(left-x)/left:(x-right)/left;
   if(dist>0){
    let toward=targets[l?0:1];
    const warpfactor=toward!=null?.8:.18;
    yy=y+((toward??h/2)-y)*warpfactor*Math.pow(dist,2.3)
   }
   base+=(j===0?'M':'L')+f(x)+' '+f(yy)
  }
 }
 lines.innerHTML='<path opacity=".5" d="'+d+'"/><path opacity=".65" d="'+base+'"/><path class="boundary" d="'+accent+'"/>'
}
function layout(){
 if(q==null)return;
 const w=stage.clientWidth,h=stage.clientHeight;
 const cap=h<158?22:h<231?24:30,margin=h<158?4:h<245?24:34;
 const cw=Math.floor(Math.min(w*span/100,(h-2*margin-cap)*4/3,w-99));
 const ch=Math.floor(cw*.75),left=(w-cw)/2,ct=(h-ch-cap)/2;
 if(cw<20)return;
 xy($('primary'),left,ct,cw,ch+cap);$('primary').style.gridTemplateRows='1fr '+cap+'px';
 const spaceX=left-14,tiers=spaceX>=150?2:1;
 const dense=tiers===2||h>450,rowsN=density===1?(h<222?2:dense?4:3):Math.min(h<250?4:7,Math.floor(h/44));
 $('density').textContent=density+'×';
 let rects=[],active=[],targets=[null,null],taken=new Set([q]);
 const n=rowsN*tiers,edge=Math.min(left*.1,8);
 for(let j=0;j<2;j++){
  const side=j?'right':'left',stored=pins.filter(p=>p.side===side).slice(0,Math.min(3,n-1));
  const usable=density===2?h-52:h;
  const fit=Math.min(spaceX,(usable-18)/rowsN*1.15),wide=tiers===2?Math.min(.566*spaceX,fit):fit;
  let cells=[];
  for(let col=0;col<tiers;col++){
   const size=Math.min(wide*(col?.64:1),(h-15)/rowsN*1.13);
   const pos=col?edge+size/2:Math.max(edge+size/2,left-10-size/2);
   const rows=rowsN;
   const gap=(usable-size*.75*rows)/(rows+1);
   for(let i=0;i<rows;i++){
    const cy=(h-usable)/2+(size*.75+gap)*(i+1)-size*.375;
    cells.push({cx:j?w-pos:pos,cy,z:size,j,side,tier:col})
   }
  }
  for(let i=0;i<stored.length;i++){
   const p=stored[i],cell=cells.filter(c=>c.k==null).sort((a,b)=>Math.abs(a.cy-p.y*h)-Math.abs(b.cy-p.y*h)+(b.tier-a.tier)*5)[0];
   if(!cell)break;cell.k=p.k;cell.saved=true;taken.add(p.k);
   if(!i)targets[j]=cell.cy
  }
  rects.push(...cells)
 }
 const normal=rects.filter(x=>x.k==null).sort((a,b)=>a.tier-b.tier||Math.abs(a.cy-h/2)-Math.abs(b.cy-h/2)||a.j-b.j);
 const choices=found.filter(a=>!taken.has(a[0]));
 // Keep the initial neighbors ranked. Shift the cells that need the network
 // to the outer edge until the first locally backed results are visible.
 if(q===pre.seed&&mode==='picture'&&stack===0&&tab!=='results'){
  const head=choices.splice(0,Math.min(24,choices.length));
  const packed=([k])=>tex.has(k)||mi(k)>=0;
  choices.unshift(...head.filter(packed),...head.filter(x=>!packed(x)))
 }
 normal.forEach((c,i)=>{const r=choices[(stack+i)%choices.length];if(r&&i<choices.length)c.k=r[0]});
 grid(w,h,left-5,w-left+5,targets);
 const existing=new Map([...$('wings').children].map(a=>[+a.dataset.k,a]));
 for(let c of rects){
   if(c.k==null)continue;
   const k=c.k;
   let node=existing.get(k);
   if(!node){node=pick(k,'card');$('wings').append(node)}
   existing.delete(k);node.dataset.pin=!!c.saved;
   attrs(node,(c.saved?'Kept · ':'')+label(k));
   node.classList.toggle('piled',pile&&!c.saved);
   const z=c.z;
   if(pile&&!c.saved){
    const idx=normal.indexOf(c),num=Math.min(choices.length,normal.length),s=Math.min(w*.32,cw*.61);
    const start=(w-(num===1?0:.53*cw))/2,xx=start+(num<2?0:.53*cw*idx/(num-1));
    const yy=ct+ch*.68+Math.abs(idx-(num-1)/2)*1.2;
    xy(node,xx-s/2,yy-s*.375,s,null);node.style.transform='rotate('+((idx-(num-1)/2)*2.5)+'deg)';node.style.zIndex=12+idx;
   }else{
    xy(node,c.cx-z/2,c.cy-z*.375,z,null);
    node.style.transform='';node.style.zIndex='';
   }
   active.push(node)
 }
 existing.forEach(node=>node.remove());slots=active;
 const overflow=pins.length-active.filter(n=>n.dataset.pin==='true').length;
 const keptButton=$('bar').querySelector('[data-tab=kept]');
 keptButton.textContent=overflow>0&&tab!=='kept'?'Kept +'+overflow:'Kept';
 attrs(keptButton,overflow>0?overflow+' more saved shots':'Kept shots');
 if(pile)hint('Swipe the stack · Tap to open');
 else if(kin())hint(seconds().toFixed(2)+' s · Drag the yellow band to search');
 else if(board()&&shift)hint('Tap '+layers[mode]+' again to see the film');
 else if(!track(q)&&bridge)hint('+ Choose a related clip with measurements');
 else hint(w<360?'Tap sides to search · Drag to keep':'Tap sides to search · Hold to peek · Drag to keep')
}
// A zoomable contact sheet. Every archived row belongs to one and only one group.
const lead=[18,45,31,43,71,54,63,119,98,30,48,23,101,66,87,118,20,102,77,70,51,25,109,94];
const order=[...lead,...Array.from({length:120},(_,i)=>i).filter(i=>!lead.includes(i))];
let restoredScroll=null;
let wallCols=4,wallW=0,wallH=0,wallKeys=[],covers=false,scrollMemo={};
const shelfId=()=>tab==='explore'?tab+level:tab;
function populate(y=0){
 if(!cat||!pre)return;
 covers=tab==='explore'&&level<0;
 wallKeys=covers?order.map(i=>pre.cover[i]):tab==='kept'?pins.map(p=>p.k):tab==='results'?found.map(r=>r[0]):book?.[level]||[];
 for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===tab);
 $('up').hidden=level<0||tab!=='explore';
 $('count').textContent=fmt(wallKeys.length);
 $('count').title=covers?'120 groups · 36,840 shots':tab==='results'?'Matches from different films':fmt(wallKeys.length)+' shots';
 $('empty').hidden=!!wallKeys.length;$('empty').replaceChildren();
 if(!wallKeys.length){
  const keep=tab==='kept';
  $('empty').append(el('p','',keep?'Drag a frame to the edge or tap the bookmark.':pending?'Finding frames…':'No frames here.'));
  if(keep){
   const btn=el('button','', 'Keep this shot');btn.onclick=()=>pin(q);$('empty').append(btn)
  }
 }
 hot.clear();$('items').replaceChildren();measureWall(y)
}
function measureWall(y){
 const w=wall.clientWidth;
 if(!w)return;
 const count=Math.max(3,Math.round(w/112));
 wallCols=[Math.max(2,count-1),count,count+2][zoom];
 wallW=w/wallCols;wallH=wallW*.75;
 $('items').style.height=Math.ceil(wallKeys.length/wallCols)*wallH+'px';
 if(y!=null)wall.scrollTop=y;
 paint()
}
function paint(){
 const top=wall.scrollTop,lo=Math.max(0,Math.floor(top/wallH)-1)*wallCols,hi=Math.min(wallKeys.length,(Math.ceil((top+wall.clientHeight)/wallH)+1)*wallCols);
 for(const [j,node] of hot)if(j<lo||j>=hi){if(drag?.target===node)continue;node.remove();hot.delete(j)}
 for(let j=lo;j<hi;j++){
  const k=wallKeys[j];let e=hot.get(j);
  if(!e){
   e=pick(k,'walltile');
   if(covers){
    e.dataset.group=order[j];
    const n=pre.groupSizes[order[j]],tag=el('sup');tag.innerHTML=svg('stack')+n;e.append(tag);
    attrs(e,'Open group of '+n+' · '+label(k))
   }else if(tab==='results'&&board()){
    const d=art(k,mode);d.classList.add('diag');e.append(d)
   }
   e.dataset.j=j;$('items').append(e);hot.set(j,e)
  }
  e.classList.toggle('current',k===q);e.classList.toggle('kept',pins.some(p=>p.k===k));
  xy(e,j%wallCols*wallW+1,Math.floor(j/wallCols)*wallH+1,wallW-2,wallH-2)
 }
}
function openTab(t,y){
 if(tab===t&&y==null){if(t==='explore'&&level>=0){rootGroups();return}wall.scrollTop=0;return}
 scrollMemo[shelfId()]=wall.scrollTop;
 tab=t;populate(y??scrollMemo[shelfId()]??0)
}
function rootGroups(){
 save();level=-1;tab='explore';populate(scrollMemo.exploreApp??0)
}
function focusGroup(i,k){
 if(!book){toast('Opening groups…');return}
 save();scrollMemo.exploreApp=wall.scrollTop;
 level=i;tab='explore';mode='picture';pile=false;stack=0;shift=false;
 center(k,0,false,0)
}
function zoomWall(){
 const j=Math.floor(wall.scrollTop/wallH)*wallCols;
 zoom=(zoom+1)%3;browserSave();measureWall();
 wall.scrollTop=Math.floor(j/wallCols)*wallH;paint()
}
function updateResults(results){
 found=results;
 const count=board()?cat.meta.match:kin()?(tracks?.meta.clips||0):cat.rows.length;
 kpi(layers[mode]+' · '+fmt(count));sync();layout();
 if(tab==='results'){populate(restoredScroll??wall.scrollTop);if(found.length>32)restoredScroll=null}
}
function agent(){
 if(!worker){
  worker=new Worker('visual-worker.js');
  worker.onmessage=({data:d})=>{
   if(d.seq!==pending)return;
   pending=0;
   if(d.error){if(openMatch&&sheet.open){openMatch=0;closeSheet(false)}kpi('Try again');toast(d.error);return}
   if(d.mode==='bridge'){showBridge(d.results);return}
   updateResults(d.results)
  };
  worker.onerror=()=>{pending=0;worker.terminate();worker=null;kpi('Search interrupted');toast('Tap a picture to retry')}
 }
 return worker
}
function ask(m,to){
 const seq=++rankEnd;pending=seq;
 agent().postMessage({mode:m,seq,q,at,to,query:'',group:-1,rights:'all',only:'all'})
}
function neighborsFor(k){
 if(knn)return Array.from(knn.subarray(32*k,32*k+32));
 return k===pre.seed?pre.opening.slice(1):null
}
function search(){
 pending=0;stack=0;found=[];
 const hot=mode==='picture'&&neighborsFor(q);
 if(hot){
  updateResults(hot.map(i=>[i,0]));
  if(tab==='results')loadMore();
 }else{
  kpi('Finding '+layers[mode].toLowerCase()+'…',true);ask(mode);
  layout();sync();if(tab==='results')populate()
 }
}
function loadMore(){
 if(mode!=='picture'||found.length>32||pending)return;
 ask(mode)
}
function modeAllowed(k,m){return isTime(m)?!!track(k):isBoard(m)?mi(k)>=0:true}
function center(k,t=0,changeTab=false,scroll=0){
 stopPeek();stop();token++;q=k;
 if(!modeAllowed(q,mode)){mode='picture';shift=false}
 at=kin()?clamp(Math.round(t),0,(track(k)?.len||7)-7):0;
 if(changeTab){scrollMemo[shelfId()]=wall.scrollTop;tab='results'}
 restoredScroll=tab==='results'&&scroll>0?scroll:null;
 setCenter(k);paintLenses();loadMedia();
 search();populate(scroll);sync();ready=true;
}
function follow(k,fromKept=false,start=null){
 const entry=found.find(r=>r[0]===k),p=fromKept&&pins.find(x=>x.k===k);
 if(k===q&&(!p||p.mode===mode&&p.at===at)){toggle();return}
 save();pile=false;shift=false;
 if(p&&modeAllowed(k,p.mode))mode=p.mode;
 scrollMemo[shelfId()]=wall.scrollTop;
 center(k,start??p?.at??entry?.[1]??0,true,0);
 if(!reduced&&focus.animate)focus.animate([{opacity:.62,transform:'scale(.96)'},{opacity:1,transform:'scale(1)'}],{duration:185})
}
function chooseLens(m){
 if(!ready)return;stopPeek();
 if(!modeAllowed(q,m)){
  openMatch=m;requestBridge(m);return
 }
 if(m===mode&&board()&&found.length){
  stop();shift=!shift;applyBoard();layout();if(tab!=='results')openTab('results');
  toast(shift?'Search view · tap again for film':'Film view',1450);return
 }
 if(m===mode&&!kin()){openTab('results',0);layout();if(!found.length&&!pending)search();else loadMore();return}
 save();const t=kin()?at:Math.round((media?.video?movie.currentTime:frame/12)*6);
 mode=m;shift=board();pile=false;center(q,t,true)
}
function requestBridge(m){
 const b=bridge?.[2*q+Number(!isTime(m))];
 if(b!=null){
  show('Choose a related clip');add('p','Looking for clips with '+layers[m].toLowerCase()+'…');
  const v=add('div',null,'picks');const e=pick(b,'pick');
  e.onclick=()=>{pending=0;closeSheet(false);save();shift=isBoard(m);mode=m;center(b,0,true);if(m==='picture')useSoundFromTap()};v.append(e)
 }else kpi('Finding related clips…',true);
 ask('bridge',m)
}
function showBridge(results){
 kpi(layers[mode]+' · '+fmt(mode==='picture'?cat.rows.length:kin()?tracks.meta.clips:cat.meta.match));
 const lens=openMatch;openMatch=0;
 show('Choose a related clip');
 add('p',lens==='picture'?'Tap a preview to hear it.':'This shot has no '+layers[lens].toLowerCase()+' analysis. These picture matches do. Tap one to search from it.');
 const grid=add('div',null,'picks');
 for(const [k]of results.slice(0,12)){
  const b=pick(k,'pick');
  b.onclick=()=>{closeSheet(false);save();shift=isBoard(lens);mode=lens;center(k,0,true);if(lens==='picture')useSoundFromTap()};
  grid.append(b)
 }
}
function paintLenses(){
 const nav=$('lenses');nav.replaceChildren();
 for(const [m,n]of Object.entries(layers)){
  const btn=el('button');btn.dataset.lens=m;btn.setAttribute('aria-pressed',mode===m);attrs(btn,tips[m]);
  const allowed=modeAllowed(q,m);
  if(!allowed){
   btn.classList.add('limited');attrs(btn,'Choose a related picture with '+n+' analysis');
   const alt=bridge?.[2*q+Number(isBoard(m))];
   if(alt!=null&&(!isTime(m)||tracks)){
    const gate=isTime(m)?el('canvas'):art(alt,m);
    if(isTime(m)){gate.width=160;gate.height=90;movement(gate,track(alt),m==='schism')}
    gate.classList.add('gate');
    attrs(btn,'Choose a related shot · '+n+' preview from '+label(alt));
    btn.append(gate,el('b','',n));btn.onclick=()=>chooseLens(m);nav.append(btn);continue
   }
  }
  if(isTime(m)){
   const cn=el('canvas');cn.width=160;cn.height=90;btn.append(cn);movement(cn,track(q),m==='schism')
  }else{
   const img=allowed?art(q,m):el('span');btn.append(img);
   if(!allowed){
    // Do not present a measurement of another shot as evidence for this one.
    img.removeAttribute('style');img.replaceChildren();img.className='art needed';img.innerHTML=svg('drop')
   }
  }
  btn.append(el('b','',n));btn.onclick=()=>chooseLens(m);nav.append(btn)
 }
}
function movement(c,t,diff){
 const g=c.getContext('2d');g.fillStyle='#151715';g.fillRect(0,0,160,90);
 if(!t){g.strokeStyle='#c9cbc8';g.lineWidth=3;g.setLineDash([4,6]);g.beginPath();g.moveTo(36,68);g.lineTo(118,21);g.stroke();return}
 const a=tracks.raw;
 function path(x,y,color){
  const pts=[[0,0]],p=Math.min(at,t.len-7);
  for(let j=1;j<=6;j++){
   const o=(t.off+p+j)*9;
   pts.push([pts[j-1][0]+a[o+x],pts[j-1][1]+a[o+y]])
  }
  const scale=34/Math.max(55,...pts.flat().map(Math.abs));
  let u=80,v=45;
  for(let j=0;j<pts.length;j++){
   const [sx,sy]=pts[j],nx=80+sx*scale,ny=45+sy*scale;
   g.lineWidth=4;g.strokeStyle=g.fillStyle=color;g.globalAlpha=.34+.66*j/6;g.beginPath();g.moveTo(u,v);g.lineTo(nx,ny);g.stroke();
   g.beginPath();g.arc(nx,ny,j===6?6:3,0,Math.PI*2);g.fill();u=nx;v=ny
  }
 }
 if(diff){g.fillStyle='#444843';g.fillRect(0,0,80,90);g.strokeStyle='#fff';g.beginPath();g.moveTo(80,0);g.lineTo(80,90);g.stroke()}
 path(1,2,'#ecefeb');path(3,4,diff?'#ffda1c':'#52e4db')
}
// Live, reversible film previews. ICARO packs carry a 6 x 6 frame sheet and a CLIP board.
const cache=new Map();
let offsets,metaV,beatTimer,requestMedia=0;
async function pack(i){
 if(cache.has(i))return cache.get(i);
 if(cache.size>=6)cache.delete(cache.keys().next().value);
 const load=(async()=>{
  const [n,off,len,diag]=(await offsets)[i],end=off+len+diag;
  const r=await fetch('../match/film/'+n+'.bin',{headers:{Range:'bytes='+off+'-'+(end-1)}});
  if(!r.ok)throw Error('Preview unavailable');
  let ab=await r.arrayBuffer();
  if(ab.byteLength!==len+diag)ab=ab.slice(off,end);
  if(ab.byteLength!==len+diag)throw Error('Clip incomplete');
  const decode=async(b,t)=>{
   const url=URL.createObjectURL(new Blob([b],{type:t})),img=new Image();
   img.src=url;try{await img.decode();return img}finally{URL.revokeObjectURL(url)}
  };
  const [frames,lenses]=await Promise.all([decode(ab.slice(0,len),'image/webp'),decode(ab.slice(len),'image/jpeg')]);
  return {frames,lenses}
 })().catch(e=>{cache.delete(i);throw e});
 cache.set(i,load);return load
}
function drawClip(g,data,j,x,y,w,h){
 j=clamp(j|0,0,35);g.drawImage(data.frames,j%6*192,Math.floor(j/6)*144,192,144,x,y,w,h)
}
function drawBoard(){
 const canvas=$('film'),ctx=canvas.getContext('2d'),x=['picture','flow','heat','shape'].indexOf(mode);
 if(!media?.lenses||x<1)return;
 ctx.drawImage(media.lenses,x*160,0,160,120,0,0,192,144);focus.dataset.playing='film'
}
function applyBoard(){
 if(!board()||!shift){draw();return}
 if(media?.lenses)drawBoard();
 else{
  const e=$('lenspic'),i=mi(q);
  e.style.backgroundImage='url('+mode+'.webp)';e.style.backgroundSize='3600% 3000%';e.style.backgroundPosition=(i%36*100/35)+'% '+(Math.floor(i/36)*100/29)+'%';
  focus.classList.add('evidence')
 }
}
function seconds(){return kin()?(at+(track(q)?.origin||0))/6:0}
function draw(){
 if(peek>=0)return;
 focus.classList.remove('evidence');
 if(shift&&board()){applyBoard();return}
 if(media?.frames){
  drawClip($('film').getContext('2d'),media,frame,0,0,192,144);focus.dataset.playing='film'
 }else if(media?.video&&movie.readyState>=2)focus.dataset.playing='movie';
 progress()
}
function progress(){
 const x=$('time'),m=+x.max||1;
 if(!kin())x.value=media?.frames?frame:media?.video&&isFinite(movie.duration)?1000*movie.currentTime/movie.duration:0;
 const ratio=+x.value/m;
 $('progress').style.left='calc('+ratio*100+'% - '+3*ratio+'px)';
 const elapsed=kin()?seconds():media?.frames?frame/12:movie.currentTime;
 x.setAttribute('aria-valuetext',elapsed.toFixed(2)+' seconds')
}
function strip(){
 const c=$('strip'),W=c.width=Math.max(268,Math.round(c.clientWidth*2)),H=c.height=76,g=c.getContext('2d'),t=track(q);
 g.fillStyle='#242522';g.fillRect(0,0,W,H);
 if(media?.frames&&!kin()){
  const count=Math.ceil(W/95);
  for(let j=0;j<count;j++)drawClip(g,media,35*j/Math.max(1,count-1),j*W/count,0,W/count-1,H)
 }else if(t){
  if(kin()){g.fillStyle='#ffd723';g.fillRect(W*at/t.len,0,Math.max(9,W*6/t.len),H)}
  const A=tracks.raw,d=W/t.len;
  for(let i=0;i<t.len;i++){
   const k=(t.off+i)*9;const h=Math.min(69,3+.27*(A[k]+Math.abs(A[k+3])+Math.abs(A[k+4])+Math.abs(A[k+8])));
   g.fillStyle=kin()&&i>=at&&i<at+6?'#121310':'#eaeae5';
   g.fillRect(i*d,(H-h)/2,Math.max(1,d-1.5),h)
  }
 }else{
  g.fillStyle='#c3c4bc';
  for(let j=0;j<W;j+=11)g.fillRect(j,j%55===0?14:26,2,j%55===0?48:24)
 }
 $('progress').hidden=kin();progress()
}
function stripLens(){
 strip();
 for(const m of ['motion','schism']){const cn=$('lenses').querySelector('[data-lens="'+m+'"] canvas');if(cn)movement(cn,track(q),m==='schism')}
}
function controls(){
 icon($('run'),playing?'pause':'play',playing?'Pause':'Play');attrs(focus,playing?'Pause shot':'Play shot');
 const available=mi(q)>=0&&!kin()&&!!media?.frames;
 icon($('sound'),sound&&available?'audio':'mute',!available?'About preview sound':sound?'Mute':'Play with sound');
 $('sound').classList.toggle('unavailable',!available);
 $('sound').setAttribute('aria-pressed',available&&sound);
 $('time').disabled=$('run').disabled=!media?.frames&&!shot(q).clip&&!shot(q).video;
 if($('run').disabled)$('focusMsg').textContent='Still only'
}
function loadMedia(){
 const id=++requestMedia;clearTimeout(beatTimer);seekResume=false;frame=0;media=null;
 movie.pause();movie.onloadeddata=movie.onloadedmetadata=movie.onerror=movie.onseeked=movie.onplaying=null;
 movie.removeAttribute('src');movie.load();
 const m=mi(q),isPack=m>=0&&!kin();
 $('time').max=kin()?track(q).len-7:isPack?35:1000;$('time').value=kin()?at:0;
 $('time').setAttribute('aria-label',kin()?'Drag to search another second':'Scrub the shot');
 controls();strip();
 if(shift&&board())applyBoard();
 if(isPack){
  pack(m).then(data=>{
   if(id!==requestMedia)return;
   media=data;frame=0;
   if(shift||playing||+$('time').value) {frame=+$('time').value;draw()}
   $('focusMsg').textContent='';
   strip();controls();if(playing)start()
  }).catch(()=>{if(id===requestMedia){media={fallback:true};$('time').max=1000;if(playing)start()}})
 }
}
function prepareMovie(){
 if(media?.video)return;
 media={video:true};const id=requestMedia,s=shot(q);
 function load(url){
  movie.muted=true;
  movie.onloadedmetadata=()=>{if(id!==requestMedia)return;movie.currentTime=Math.min(movie.duration-.04,kin()?seconds():movie.duration*(+$('time').value/1000))};
  movie.onloadeddata=movie.onseeked=()=>{if(id===requestMedia){$('focusMsg').textContent='';draw()}};
  movie.onplaying=()=>{if(id===requestMedia)$('focusMsg').textContent=''};
  movie.onerror=()=>{
   if(id!==requestMedia||movie.getAttribute('src')!==url)return;
   if(s.video&&url!==s.video){load(s.video);if(playing)movie.play().catch(()=>{});return}
   stop();media=null;$('focusMsg').textContent='Clip unavailable · retry'
  };
  movie.preload='auto';movie.src=url
 }
 load(s.clip||s.video)
}
function stopSound(){
 if(!node)return;
 try{node.stop()}catch{}node.disconnect();node=null
}
async function soundBuffer(i){
 const row=(await(metaV??=file('../match/index.json'))).rows[i];
 if(row.id!==shot(cat.byMatch[i]).id)throw Error('Wrong sound index');
 const data=context.createBuffer(1,72000,24000),a=data.getChannelData(0);
 if(row.voice!=null){
  if(!voiceBank){
   const ab=await fetch('../schism/motion/voices.mp3').then(r=>r.arrayBuffer());
   voiceBank=await context.decodeAudioData(ab)
  }
  const x=voiceBank.getChannelData(0);
  for(let j=0;j<a.length;j++)a[j]=x[Math.min(x.length-1,Math.floor((row.voice+j/24000)*voiceBank.sampleRate))];
  return [data,'Source sound']
 }
 const t=track(cat.byMatch[i]),env=[];
 if(t)for(let j=0;j<18;j++){
  const p=(t.off+Math.min(t.len-1,j))*9,v=tracks.raw;
  env.push(Math.min(1,(Math.abs(v[p+3])+Math.abs(v[p+4])+v[p+8])*.006))
 }
 // Match's deterministic noise Foley. Unreviewed soundtracks are never played.
 let seed=467*(i+1),r1=0,r2=0,high=0;
 for(let j=0;j<a.length;j++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  const rnd=seed/2147483648-1,z=Math.floor(j/3000),f=Math.floor(j/4000);
  const v=row.silent?env[f]||0:row.r[z]/255;
  const imp=row.silent?Math.max(0,v-(env[f-1]||0)):row.t[z]/255;
  high=high*.62+(.09*v+.24*imp*imp*Math.exp(-(j/3000-z)*9))*rnd*.38;
  const u=high+.975*r1-.034*r2;r1=u;r2+=u;
  a[j]=clamp(r1*.36+high*.24,-.69,.69)*Math.min(1,j/120,(71999-j)/120)
 }
 return [data,'Generated Foley']
}
async function schedule(id,i){
 try{
  const [data,tag]=await soundBuffer(i);
  if(id!==token||!sound||!playing||!media?.frames)return;
  stopSound();node=context.createBufferSource();node.buffer=data;node.loop=true;node.connect(context.destination);
  const offset=(now()-startClock+3)%3;
  node.start(0,offset);clockFrom=context.currentTime-offset;toast(tag,1400)
 }catch{if(id===token){sound=false;controls();toast('Sound unavailable')}}
}
function stop(){
 playing=false;cancelAnimationFrame(raf);token++;movie.pause();stopSound();
 if(q!=null){controls();if(!media)$('focusMsg').textContent=''}
}
function start(){
 if($('run').disabled){toast('Only a still is available');return}
 stop();playing=true;const id=++token;shift=false;controls();
 const m=mi(q);
 if(!media&&m>=0&&!kin()){$('focusMsg').textContent='Loading…';return}
 if(media?.frames){
  $('focusMsg').textContent='';
  startClock=now()-frame/12;draw();
  if(sound&&context)schedule(id,m)
 }else{
  prepareMovie();if(movie.readyState<2)$('focusMsg').textContent='Loading…';
  if(kin()&&movie.readyState>=1&&(movie.currentTime<seconds()||movie.currentTime>seconds()+.99))movie.currentTime=Math.min(movie.duration-.06,seconds());
  movie.play().catch(e=>{if(id===token&&e.name!=='AbortError'&&movie.error==null){stop();$('focusMsg').textContent='Tap to retry'}})
 }
 function step(){
  if(id!==token||!playing)return;
  if(media?.frames){
   const n=Math.floor((node?context.currentTime-clockFrom:now()-startClock)*12)%36;
   if(n!==frame){frame=n;draw()}
  }else if(media?.video&&movie.readyState>=2){
   if(movie.ended||kin()&&movie.currentTime>=seconds()+.99){
    movie.currentTime=seconds();if(movie.paused)movie.play().catch(()=>stop())
   }
   progress()
  }
  raf=requestAnimationFrame(step)
 }
 step()
}
function toggle(){if(playing)stop();else start()}
async function useSound(){
 if(!media?.frames){
  if(mi(q)>=0&&!kin()&&!media){toast('Loading preview…');return}
  show('Sound previews');
  add('p','Full clips play silently. The 1,080 ICARO previews have generated Foley or source sound.');
  if(mi(q)>=0)go('Open this shot with sound',()=>{closeSheet(false);save();mode='picture';center(q);useSoundFromTap()},'main');
  else go('Find a similar clip with sound',()=>{closeSheet(false);openMatch='picture';requestBridge('picture')},'main');
  return
 }
 if(sound){sound=false;stopSound();if(playing)startClock=now()-frame/12;controls();return}
 try{context??=new (window.AudioContext||window.webkitAudioContext)();await context.resume();sound=true;start()}catch{toast('Sound is unavailable')}
}
async function useSoundFromTap(){
 try{context??=new (window.AudioContext||window.webkitAudioContext)();await context.resume();sound=true;start()}
 catch{toast('Sound is unavailable')}
}
function scrub(){
 stop();shift=false;
 if(kin()){
  at=+$('time').value;stripLens();prepareMovie();
  if(movie.readyState>=1)movie.currentTime=Math.min(movie.duration-.04,seconds());
  clearTimeout(beatTimer);pending=0;
  beatTimer=setTimeout(()=>{search();sync()},130);
  hint(seconds().toFixed(2)+' s · Drag to match another second')
 }else if(media?.frames){
  frame=+$('time').value;draw()
 }else if(mi(q)<0||media?.fallback||media?.video){
  prepareMovie();if(isFinite(movie.duration))movie.currentTime=Math.min(movie.duration-.05,+$('time').value/1000*movie.duration);
 }
}
// Press, preview, drag. A pointer cancelling for native scrolling never follows a result.
let waiting=0,previewToken=0,previewUI,resumeFromPeek=false;
function showPeek(k){
 if(!drag||drag.moved)return;
 const target=++previewToken;drag.peek=true;peek=k;resumeFromPeek=playing;stop();
 previewUI=el('div','peek');const inner=art(k,'picture',true);previewUI.append(inner);
 const p=$('primary');p.append(previewUI);$('caption').textContent=brief(k);
 hint('Release to return · Drag to choose');
 const i=mi(k);
 if(i>=0&&!kin()){
  pack(i).then(data=>{
   if(previewToken!==target)return;
   const c=el('canvas');c.width=192;c.height=144;previewUI.append(c);const g=c.getContext('2d'),t=now();
   const step=()=>{if(previewToken!==target)return;drawClip(g,data,Math.floor((now()-t)*12)%36,0,0,192,144);waiting=requestAnimationFrame(step)};step()
  }).catch(()=>{})
 }else if(shot(k).clip||shot(k).video){
  const s=shot(k),v=el('video');v.muted=true;v.playsInline=true;v.disablePictureInPicture=true;
  const p=kin()?((found.find(r=>r[0]===k)?.[1]||0)+(track(k)?.origin||0))/6:Math.max(0,(s.moment||0)-1.5);
  v.onloadedmetadata=()=>{if(p>0)v.currentTime=Math.min(v.duration-.05,p)};
  v.onloadeddata=()=>{v.classList.add('ready')};
  v.ontimeupdate=()=>{if(v.currentTime>=p+(kin()?1:3)||v.ended){v.currentTime=p;if(v.paused)v.play().catch(()=>{})}};
  v.onerror=()=>{if(v.getAttribute('src')===s.clip&&s.video){v.src=s.video;v.play().catch(()=>{})}};
  v.src=s.clip||s.video;previewUI.append(v);v.play().catch(()=>{})
 }
}
function stopPeek(){
 if(peek<0)return;peek=-1;previewToken++;cancelAnimationFrame(waiting);
 const v=previewUI?.querySelector('video');
 if(v){v.pause();v.onerror=v.onloadedmetadata=v.ontimeupdate=null;v.removeAttribute('src');v.load()}
 previewUI?.remove();previewUI=null;$('caption').textContent=brief(q);
 layout();if(resumeFromPeek)start();resumeFromPeek=false
}
function openItem(e){
 if(e===focus){toggle();return}
 const k=+e.dataset.k;
 if(e.dataset.group!=null)focusGroup(+e.dataset.group,k);
 else follow(k,e.dataset.pin==='true'||tab==='kept')
}
function down(e){
 const target=e.target.closest('#focus,.card,.walltile');
 if(!ready||!target||e.button!==0||drag)return;
 const k=target===focus?q:+target.dataset.k;
 const state=drag={target,k,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,peek:false,wall:target.classList.contains('walltile'),piled:target.classList.contains('piled'),touch:e.pointerType==='touch'};
 if(!state.touch)e.preventDefault();
 target.setPointerCapture(e.pointerId);
 if(target!==focus)state.long=setTimeout(()=>showPeek(k),320)
}
function move(e){
 if(!drag||e.pointerId!==drag.id)return;
 const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.moved){
  if(Math.hypot(dx,dy)<8)return;
  clearTimeout(d.long);
  if(d.touch&&d.wall&&Math.abs(dy)>Math.abs(dx)&&!d.peek){cancelDrag();return}
  d.moved=true;stopPeek();
  d.ghost=el('div','ghost');d.ghost.append(art(d.k));document.body.append(d.ghost);
  document.body.classList.add('dragging');$('zones').hidden=false;
 }
 const r=stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
 const side=x<.21?'left':x>.79?'right':null;
 d.drop=y<0||y>1?(d.wall?side:null):side||'center';d.py=y;
 if(d.piled&&Math.abs(dx)>28&&Math.abs(dy)<44)d.drop='cycle';
 const sz=Math.min(225,Math.max(66,r.width*(.41-.27*Math.pow(clamp(Math.abs(x-.5)*2,0,1),1.1))));
 xy(d.ghost,e.clientX,e.clientY,sz,null);
 [...$('zones').children].forEach((z,i)=>z.classList.toggle('hot',d.drop===['left','center','right'][i]))
}
function cancelDrag(){
 if(!drag)return;
 const d=drag;drag=null;clearTimeout(d.long);d.ghost?.remove();$('zones').hidden=true;document.body.classList.remove('dragging');stopPeek();
 if(d.target.hasPointerCapture(d.id))d.target.releasePointerCapture(d.id)
}
function up(e){
 if(!drag||e.pointerId!==drag.id)return;
 const d=drag;cancelDrag();
 if(!d.moved){if(!d.peek)openItem(d.target);return}
 if(d.drop==='cycle'){
  stack=(stack+(e.clientX<d.x?1:-1)+found.length)%Math.max(1,found.length);layout()
 }else if(d.drop==='center'){
  if(d.k!==q)follow(d.k,d.target.dataset.pin==='true'||tab==='kept');
  else if(pile){pile=false;sync();layout()}
 }else if(d.drop)pin(d.k,d.drop,d.py)
}
function pageMode(){
 if(ready){save();pile=!pile;sync();layout()}
}
function instrumentSize(){
 $('sizer').hidden=!$('sizer').hidden;
 if(!$('sizer').hidden)$('span').focus()
}
function resizeSpan(v){
 span=clamp(v,36,72);$('span').value=span;stage.classList.add('resizing');layout();
 clearTimeout(resizeSpan.timer);
 resizeSpan.timer=setTimeout(()=>{stage.classList.remove('resizing');browserSave()},130)
}
function setPanelSize(){
 if(!ready)return;
 layout();measureWall();strip()
}
const sheet=$('sheet'),body=$('body');
function show(title){
 stopPeek();if(!sheet.open){pausedFromModal=playing;stop();sheet.showModal()}
 $('sheetTitle').textContent=title;body.replaceChildren();body.scrollTop=0
}
function closeSheet(resume=true){
 if(openMatch){pending=0;openMatch=0;layout();kpi(layers[mode]+' · '+fmt(mode==='picture'?cat.rows.length:kin()?tracks.meta.clips:cat.meta.match))}const yes=resume&&pausedFromModal;pausedFromModal=false;sheet.close();if(yes)start()
}
function add(tag,text,cls=''){let e=el(tag,cls,text);body.append(e);return e}
function go(text,fn,cls=''){let e=add('button',text,cls);e.onclick=fn;return e}
function link(text,u){
 if(!u||!/^https?:|^\.\.?\//.test(String(u)))return;
 let a=add('a',text);a.href=u;return a
}
function mini(k){
 const a=add('div',null,'mini');a.append(art(k),el('b',null,label(k)))
}
function info(){
 const s=shot(q),t=track(q);show('Source');mini(q);
 add('p',[s.group,s.director||s.creator,s.genre].filter(Boolean).join(' · '));
 let tip=mode==='picture'?'All 36,840 shots are compared by their CLIP picture vectors.':kin()?'The pale path is edge drift. The bright path follows the center relative to the edges. Each step represents one sixth of a second.':'The miniatures show the image used to search the ICARO set. Tap the selected view again to see the picture.';
 if(mode==='schism')tip+=' Schism reduces the rank of visually similar shots.';
 if(mode==='heat')tip+=' Red marks early change, green the middle and blue the end.';
 add('p',tips[mode]+'. '+tip);
 const tick=kin()?seconds():media?.video?movie.currentTime:frame/12;
 add('small',s.id+'\n'+(s.start==null?'Reel time unknown':'Reel '+s.start.toFixed(2)+' s')+' · Clip +'+tick.toFixed(2)+' s'+(t?' · '+t.len+' motion samples':''));
 link('Open in Pullacross','../pullacross/?id='+encodeURIComponent(s.id));
 if(s.match>=0)link('Edit in ICARO Match','../match/?id='+s.id);
 link('Inspect in Lab','../?shot='+s.id+'#wall');
 add('p',s.license?'Candidate license. Verify this match before reuse.':'No license on file. Verify rights before reuse.');
 link('Source page',s.page);if(s.record!==s.page)link('Archive record',s.record);
 link('License record',s.license);link('Original clip',s.video);
 link('Full record and export',linkFor(q,at,mode,-1))
}
function compare(){
 show('Compare with');mini(q);
 add('p','Choose the other side of the cut.');
 const options=[...found];
 const grid=add('div',null,'picks');
 for(const [k]of options.slice(0,15)){
  const e=el('a','pick');attrs(e,label(k));e.append(art(k));e.href=linkFor(q,at,mode,k);grid.append(e)
 }
 if(board())add('p','The pair opens in Picture for playback. Its original match uses '+layers[mode].toLowerCase()+'.');
 link('Compare first match',linkFor(q,at,mode,found[0]?.[0]??-1))
}
function download(){
 const data={revision:cat.meta.revision,focus:shot(q).id,mode,origin:location.href,
  shots:pins.map(({k,at:t,mode:m,side,y})=>({shot:shot(k),search:m,side,y,anchorTick:t,mirror:false,track:track(k)||null}))};
 const a=el('a');a.download='cineosis-kept.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function menu(){
 show('Visual search');
 go('Source and credits',info);
 go('Share this search',async()=>{
  const url=linkFor().href;
  try{if(navigator.share)await navigator.share({url});else{await navigator.clipboard.writeText(url);closeSheet();toast('Link copied')}}catch(e){if(e.name!=='AbortError'){show('Share');add('small',url)}}
 });
 if(pins.length)go('Export '+pins.length+' kept shots',download);
 link('Search by title or filter sources','compare.html');
 if(mi(q)>=0)link('ICARO Match · edit with sound','../match/?id='+shot(q).id);
 link('Cineosis Lab','../');link('Cut Lab','../cut-lab/');link('Index and checks','method.html');
 go('How to move through the archive',()=>{
  show('Moving through the archive');
  for(const [a,b]of [
   ['Explore','The stacks cover all 36,840 shots. Tap one to see its frames. Tap its back arrow to zoom out.'],
   ['Search','Tap any image to bring it to the center. The closest matches appear around it. Hold an image to peek. Release to return.'],
   ['Keep','Drag a frame to either edge or tap the bookmark. Kept remembers the shots on this device. Tap a saved image to recall it.'],
   ['Motion','Drag the yellow band to search a new second. Schism favors similar movement in a different picture.'],
   ['Flow, Heat, Shape','These compare the 1,080 ICARO studies. If the shot lacks a measurement, choose a related one with it.'],
   ['Sound','ICARO previews have generated Foley or one of 16 source excerpts. Full archive playback is silent.'],
   ['Keyboard','Space plays. Left undoes. Right follows a match. K keeps. Keys 1 to 6 switch search views.']
  ]){add('b',a);add('p',b)}
 })
}
function bind(){
 $('back').onclick=undo;$('pile').onclick=pageMode;$('menu').onclick=menu;
 $('source').onclick=info;$('compareBtn').onclick=compare;
 $('shuffle').onclick=()=>{
  const options=kin()?Array.from(tracks.lookup.keys()):board()?cat.byMatch:null;
  const j=Math.floor(Math.random()*(options?options.length:cat.rows.length));
  follow(options?options[j]:j)
 };
 $('density').onclick=()=>{density=3-density;layout();browserSave()};
 $('width').onclick=instrumentSize;$('doneSize').onclick=instrumentSize;
 $('small').onclick=()=>resizeSpan(span-6);$('big').onclick=()=>resizeSpan(span+6);
 $('span').oninput=e=>resizeSpan(+e.target.value);
 $('run').onclick=toggle;$('sound').onclick=useSound;
 $('time').onpointerdown=()=>{seekResume=playing;stop()};
 $('time').oninput=scrub;
 $('time').onchange=()=>{
  if(kin()){clearTimeout(beatTimer);search()}
  if(seekResume)start();seekResume=false
 };
 $('time').onpointerup=()=>{setTimeout(()=>{if(seekResume){start();seekResume=false}},10)};
 $('time').onpointercancel=()=>{if(seekResume)start();seekResume=false};
 $('save').onclick=()=>pin(q,null,.5,pins.some(p=>p.k===q));
 $('closeBtn').onclick=()=>closeSheet();
 sheet.oncancel=e=>{e.preventDefault();closeSheet()};
 sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet()}});
 $('up').onclick=rootGroups;$('bGrid').onclick=zoomWall;
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{openTab(b.dataset.tab);if(tab==='results')loadMore();layout()};
 // Keep the platform's kinetic scrolling. Once a long press has begun, claim
 // the first move before the browser can convert it to native vertical panning.
 wall.addEventListener('touchmove',e=>{
  if(drag?.wall&&(drag.peek||drag.moved)&&e.cancelable)e.preventDefault()
 },{passive:false});
 wall.onscroll=()=>{cancelAnimationFrame(scrollId);scrollId=requestAnimationFrame(paint)};
 for(const e of [stage,wall]){
  e.addEventListener('pointerdown',down);e.addEventListener('pointermove',move);e.addEventListener('pointerup',up);
  e.addEventListener('pointercancel',cancelDrag);
  e.addEventListener('click',evt=>{
   const item=evt.target.closest('#focus,.card,.walltile');if(item&&evt.detail===0)openItem(item)
  });
  e.addEventListener('contextmenu',e=>e.preventDefault());
  e.addEventListener('dragstart',e=>e.preventDefault())
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelDrag();stop()}});
 window.addEventListener('blur',cancelDrag);
 document.addEventListener('keydown',e=>{
  if(sheet.open||e.target.matches('input')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft')undo();if(e.key==='ArrowRight'&&found.length)follow(found[0][0]);
  if(e.key==='Escape'){cancelDrag();if(!$('sizer').hidden)instrumentSize();else if(pile)pageMode()}
  if(e.key.toLowerCase()==='k')$('save').click();
  if(/^[1-6]$/.test(e.key))chooseLens(Object.keys(layers)[+e.key-1])
 });
 new ResizeObserver(setPanelSize).observe(stage)
}
async function init(){
 try{
  $('table').inert=$('library').inert=document.querySelector('header').inert=true;
  offsets=file('../match/offsets.json').catch(()=>[]);
  const m=api.motion().catch(()=>null);
  [cat,pre]=await Promise.all([api.open(),file('preview.json')]);
  if(pre.revision!==cat.meta.revision)throw Error('Preview revision mismatch');
  tex=new Map(pre.tiles.map((k,i)=>[k,i]));
  neighbors().then(()=>{
   if(ready&&mode==='picture'&&found.length===0&&!pending)search()
  }).catch(()=>toast('Quick index unavailable. Using full picture search.'));
  try{
   const saved=JSON.parse(localStorage.getItem(LS)||'{}');
   density=saved.density===2?2:1;span=clamp(+saved.span||56,36,72);zoom=[0,1,2].includes(saved.zoom)?saved.zoom:1;
   pins=(saved.pins||[]).map(p=>({...p,k:cat.byId.get(p.k)})).filter(p=>p.k!=null&&['right','left'].includes(p.side)&&Number.isFinite(p.y)&&layers[p.mode])
  }catch{}
  $('span').value=span;bind();
  mode=Object.hasOwn(layers,qs.get('mode'))?qs.get('mode'):'picture';
  const k=cat.byId.get(qs.get('id'))??pre.seed;
  if(qs.has('id')&&!cat.byId.has(qs.get('id')))toast('Unknown shot. Opening visual search.');
  if(kin())tracks=await m;
  shift=board();
  if(qs.has('id')||mode!=='picture')tab='results';
  center(k,Math.max(0,Number(qs.get('t'))|0));
  $('table').inert=$('library').inert=document.querySelector('header').inert=false;
  tracks=await m;
  if(tracks){paintLenses();strip()}else toast('Motion data could not be loaded')
 }catch(e){fail(e)}
}
init();
