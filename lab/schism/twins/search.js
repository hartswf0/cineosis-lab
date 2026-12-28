importScripts('lens.js?v=4','engine.js?v=4')
let promise
async function archive(prefix,count){
 const parts=await Promise.all(Array.from({length:count},async(_,i)=>{
  let r=await fetch(prefix+i+'.bin')
  if(!r.ok)throw Error('Missing '+prefix+i)
  return r.arrayBuffer()
 }))
 return new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
async function boot(db){
 const [original,lens]=await Promise.all([archive('flow',db.parts),fetch('lens.json?v=4').then(r=>r.json())])
 let data=await archive('lens',lens.parts)
 let n=Engine.init(db,original,data,lens.events).length
 postMessage({type:'ready',n})
}
onmessage=async({data:x})=>{
 try{
 if(x.db){promise=boot(x.db);await promise;return}
 await promise
 let {a,b,c,ban,m,id}=x
 if(x.seed){
  let e={i:x.i,t:x.t,d:x.d,s:0}
  e.motion=Engine.vectors(e);e.track=Engine.track(e)
  const list=Engine.rank(e,m,[],null,8).map(v=>({...v,custom:true,why:Engine.reason(e,v,m),motion:Engine.vectors(v),track:Engine.track(v)}))
  postMessage({id,seed:true,e:{...e,custom:true},list});return
 }
 const list=Engine.rank(a,m,ban,c,7).map(e=>({...e,why:Engine.reason(a,e,m),motion:Engine.vectors(e),track:Engine.track(e),after:c?Engine.reason(e,c,m):null}))
 postMessage({id,list,why:Engine.reason(a,b,m),after:c?Engine.reason(b,c,m):null})
 }catch(error){postMessage({type:'error',error:String(error)})}
}
