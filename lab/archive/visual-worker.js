'use strict';
// The existing temporal scorer is shared with Compare. Extend it with queries
// against the three ICARO rendering spaces, keeping original shot identifiers.
importScripts('search.js');
const classic=onmessage,api=CineosisArchive;
let slices;
async function views(c){
 if(slices)return slices;
 const [res,header]=await Promise.all([fetch('../match/tune.bin'),fetch('preview.json').then(r=>r.json())]);
 if(!res.ok||header.revision!==c.meta.revision)throw Error('ICARO index unavailable');
 const bytes=await res.arrayBuffer();
 if(bytes.byteLength!==c.byMatch.length*4082)throw Error('ICARO vector length mismatch');
 if(crypto.subtle){
  const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(h!==header.icaroSHA)throw Error('ICARO vectors changed. Refresh this tab.')
 }
 slices=new Int8Array(bytes);return slices
}
function closest(c,sim,i){
 const out=[],families=new Set([c.family[c.rows[i][1]]]),folders=new Set([c.films[c.rows[i][1]][0]]);
 sim.sort((a,b)=>b[2]-a[2]||a[0]-b[0]);
 for(const x of sim){
  const src=c.rows[x[0]][1],f=c.family[src],dir=c.films[src][0];
  if(families.has(f)||folders.has(dir))continue;
  out.push(x);families.add(f);folders.add(dir)
 }
 return out
}
onmessage=async e=>{
 const d=e.data,{q,seq,mode}=d,part=['picture','flow','heat','shape'].indexOf(mode);
 if(part<1&&mode!=='bridge')return classic(e);
 latest=seq;
 try{
  const c=await api.open();
  let sim=[];
  if(mode==='bridge'){
   images=await api.images();
   const s=images.scores(q);
   let ids=c.byMatch;
   if(d.to==='motion'||d.to==='schism'){tracks=await api.motion();ids=Array.from(tracks.lookup.keys())}
   for(const k of ids)sim.push([k,0,s[k]])
  }else{
   const idx=c.rows[q][9];
   if(idx<0)throw Error('This view needs an ICARO shot');
   const a=await views(c),base=4082*idx+512*part;
   let aa=0;for(let j=0;j<512;j++)aa+=a[base+j]**2;
   c.byMatch.forEach((k,i)=>{
    const off=4082*i+512*part;let ab=0,bb=0;
    for(let j=0;j<512;j++){ab+=a[base+j]*a[off+j];bb+=a[off+j]**2}
    sim.push([k,0,ab/Math.sqrt(aa*bb||1)])
   })
  }
  if(latest===seq)postMessage({seq,mode,results:closest(c,sim,q)})
 }catch(err){postMessage({seq,error:err.message})}
}
