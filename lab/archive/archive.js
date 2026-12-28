/* Shared, row-addressable catalog. Small enough to load without the image or motion vectors.
   Call CineosisArchive.open() from any page or worker. Relative to this file, never the caller. */
(function(root){
'use strict';
const base=new URL('.',typeof document==='undefined'?location.href:document.currentScript.src);
let data, vectors, movements;
const absolute=p=>new URL(p,base).href;
async function get(path,bin=false,sha=null){
 const res=await fetch(absolute(path));if(!res.ok)throw Error(path+' · '+res.status);
 if(!bin)return res.json();
 const a=await res.arrayBuffer();
 if(sha&&globalThis.crypto?.subtle){
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',a));
  if(Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')!==sha)throw Error('Index changed. Refresh this tab.');
 }
 return a
}
const folded=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
async function read(){
 const meta=await get('catalog.json');
 const body=JSON.parse(new TextDecoder().decode(await get('records.json',true,meta.recordsSHA256)));
 const {films,prefixes,rows}=body;
 if(meta.schema!==1||meta.revision!==body.revision||meta.n!==rows.length)throw Error('Archive revision mismatch');
 const byId=new Map(), byMatch=[], overrides=new Map(body.thumbs);
 const terms=films.map(f=>folded([f[1],f[2],f[3],f[4],f[5],f[6],f[0]].join(' ')));
 const groups=meta.groups.map(folded);
 const sourceKeys=new Map();
 const family=films.map(f=>{
   let key=f[8]&&f[9]>=1?f[8]:folded(f[1])+'|'+f[2];
   if(!sourceKeys.has(key))sourceKeys.set(key,sourceKeys.size);return sourceKeys.get(key);
 });
 rows.forEach((r,i)=>{byId.set(r[0],i);if(r[9]>=0)byMatch[r[9]]=i});
 if(byId.size!==rows.length||byMatch.length!==meta.match)throw Error('Non-unique shot index');
 function shot(k){
  if(typeof k==='string')k=byId.get(k);
  const r=rows[k];if(!r)return null;
  const [id,src,st,dur,moment,px,file,flags,collection,match,terms,xy]=r;
  const [folder,title,year,slug,genre,director,creator,license,record,confidence,found,foundYear]=films[src];
  const wg=collection===4;
  const pre=wg?'':meta.cdn+prefixes[px],stem=file==='*'?id+'/source-clip':file||id;
  const video=wg?null:pre+'/clips/'+stem+'.mp4';
  const clip=flags&2?absolute('../clips/'+id+'.mp4'):null;
  const poster=wg?null:overrides.get(k)||(file==='*'?pre+'/clips/'+id+'/clip-thumbnail.jpg':pre+'/thumbnails/'+stem+'.jpg');
  const thumb=flags&1?absolute('../thumbs/'+id+'.jpg'):poster;
  const page=wg?absolute('../wargames.html?shot='+id):slug?'https://www.movingimagearchive.com/sources/'+encodeURIComponent(slug)+'?clip='+id:record;
  return {k,id,src,title,year,slug,folder,genre,director,creator,license,record,confidence,found,foundYear,
    start:st,duration:dur,moment,clip,video,thumb,poster,collection,group:meta.groups[collection],match,terms,xy,page,flags};
 }
 function filter(query='',group=-1,rights='all',scope=null){
  const words=folded(query.trim()).split(/\s+/).filter(Boolean);
  const keep=films.map((f,i)=> {
   if(rights==='pd'&&(!f[7]?.includes('publicdomain')||f[9]<1))return null;
   if(rights==='review'&&f[7]&&f[9]>=1)return null;
   if(rights==='by'&&(!f[7]?.includes('/licenses/by/')||f[9]<1))return null;
   return words.filter(w=>!terms[i].includes(w))
  });
  const out=[];
  for(let k=0;k<rows.length;k++){
   const r=rows[k],w=keep[r[1]];
   if(!w||group>=0&&group!==r[8]||scope&&!scope(k))continue;
   if(w.length&&!w.every(x=>r[0].includes(x)||groups[r[8]].includes(x)||folded(r[10]).includes(x)))continue;
   out.push(k)
  }
  return out
 }
 function asLab(k){
  const s=shot(k);if(!s||!s.xy)return null;
  const start=s.start??0,end=s.duration==null?null:start+s.duration;
  return {id:s.id,title:s.title,slug:s.slug,year:s.year,decade:s.year?10*Math.floor(s.year/10):null,video:s.video,page:s.page,
   thumb:s.thumb,clip:null,start,end,match:s.moment!=null?start+s.moment:null,xy:s.xy,bw:null,signs:[],found:[],subjects:[],
   collections:[['cineosis','presence','odyssey-all','aspect','wargames'][s.collection]],_indexed:true,_durationUnknown:end==null,
   _extraText:[s.group,s.creator,s.genre,s.director,s.id,s.terms].filter(Boolean).join(' ')};
 }
 return {meta,films,rows,byId,byMatch,shot,asLab,filter,family};
}
const open=()=>data||(data=read().catch(e=>{data=null;throw e}));
async function readImages(){
 const {meta}=await open(),D=meta.dimensions;
 const blocks=await Promise.all(meta.matrices.map(async ([p,offset,n,h])=>{
  const a=new Int8Array(await get('../'+p,true,h));
  if(a.length!==n*D)throw Error('Picture index size mismatch');
  return {a,offset,n}
 }));
 const inv=new Float32Array(meta.n);
 for(const {a,offset,n} of blocks)for(let k=0,j=0;k<n;k++){
  let norm=0;for(let i=0;i<D;i++,j++)norm+=a[j]*a[j];
  if(!norm)throw Error('Missing vector');inv[offset+k]=1/Math.sqrt(norm)
 }
 function scores(q){
  const c=blocks.find(x=>q>=x.offset&&q<x.offset+x.n);if(!c)throw Error('Unknown shot');
  const u=c.a.subarray((q-c.offset)*D,(q-c.offset+1)*D),out=new Float32Array(meta.n);
  for(const {a,offset,n}of blocks)for(let k=0,j=0;k<n;k++){
   let dot=0;for(let i=0;i<D;i++,j++)dot+=u[i]*a[j];
   out[offset+k]=dot*inv[q]*inv[offset+k]
  }
  return out
 }
 return {scores}
}
async function readMotion(){
 const {meta,byId}=await open(),m=await get('motion.json');
 if(m.revision!==meta.revision)throw Error('Motion index out of date');
 const binary=await get('motion.bin',true,m.sha256);
 const raw=new Int8Array(binary);
 if(raw.length!==m.samples*m.channels)throw Error('Incomplete motion data');
 const lookup=new Map();let n=0;
 for(const [id,len,sha,origin,fps] of m.tracks){
  const k=byId.get(id);if(k===undefined||lookup.has(k))throw Error('Unknown motion record');
  lookup.set(k,{off:n,len,sha,origin,fps});n+=len
 }
 if(n!==m.samples)throw Error('Invalid track size');
 return {lookup,raw,meta:m}
}
root.CineosisArchive={open,absolute,images:()=>vectors||(vectors=readImages().catch(e=>{vectors=null;throw e})),
 motion:()=>movements||(movements=readMotion().catch(e=>{movements=null;throw e}))};
})(globalThis);
