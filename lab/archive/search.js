'use strict';
importScripts('archive.js');
let images,tracks,scores,last=-1,latest=0;
function matches(c,q,mode,at,allowed){
 const {raw,lookup}=tracks,ref=lookup.get(q);
 if(!ref)throw Error('This shot has picture data only.');
 const weights=[.18,.38,.38,1.4,1.4,.65,.65,.23,.48];
 const Q=new Float32Array(54);
 let energy=0;
 const begin=Math.min(ref.len-7,Math.max(0,at));
 for(let j=0;j<54;j++){
  const x=raw[(ref.off+begin+1)*9+j],w=weights[j%9];
  Q[j]=w*x;energy+=w*x*x
 }
 const results=[],src=c.films[c.rows[q][1]][0],family=c.family[c.rows[q][1]];

 for(const [k,t] of lookup){
  if(!allowed[k]||c.family[c.rows[k][1]]===family||c.films[c.rows[k][1]][0]===src||t.sha===ref.sha)continue;
  let best=-Infinity,which=0;
  for(let f=0;f<=t.len-7;f++){
   let a=0,b=0,delta=0;
   const u=(t.off+f+1)*9;
   for(let j=0;j<54;j++){
    const x=raw[u+j];a+=x*Q[j];b+=x*x*weights[j%9];
    if(j>=9)delta+=(x-raw[u+j-9])*(Q[j]-Q[j-9])
   }
   // Signed movement, temporal change and amplitude. Dampen quiet coincidences.
   const denom=energy+b+350,sim=(2*a+.14*delta)/denom;
   if(sim>best){best=sim;which=f}
  }
  if(mode==='schism')best-=.36*scores[k];
  results.push([k,which,best])
 }
 return results
}
onmessage=async({data:d})=>{
 const {seq,mode,q,at,query,group,rights,only}=d;latest=seq;
 try{
  const c=await CineosisArchive.open(),kin=mode==='motion'||mode==='schism';
  if(mode!=='motion')images=await CineosisArchive.images();
  if(kin||only==='motion')tracks=await CineosisArchive.motion();
  if(latest!==seq)return;
  if(images&&last!==q){scores=images.scores(q);last=q}
  const allow=c.filter(query,group,rights,k=>only==='motion'?tracks.lookup.has(k):only==='match'?c.rows[k][9]>=0:true);
  const permitted=new Uint8Array(c.rows.length);
  for(const k of allow)permitted[k]=1;
  const f=c.family[c.rows[q][1]],src=c.films[c.rows[q][1]][0];
  let results=kin?matches(c,q,mode,at,permitted):allow.filter(k=>c.family[c.rows[k][1]]!==f&&c.films[c.rows[k][1]][0]!==src).map(k=>[k,0,scores[k]]);
  results.sort((a,b)=>b[2]-a[2]||a[0]-b[0]);
  const families=new Set(),folders=new Set(),unique=[];
  for(const r of results){
   const s=c.rows[r[0]][1],f=c.family[s],folder=c.films[s][0];
   if(families.has(f)||folders.has(folder))continue;
   families.add(f);folders.add(folder);unique.push([r[0],r[1],r[2],scores?.[r[0]]??null])
  }
  postMessage({seq,results:unique,evaluated:results.length})
 }catch(e){postMessage({seq,error:e.message})}
};
