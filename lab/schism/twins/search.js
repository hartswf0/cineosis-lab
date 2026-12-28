importScripts('engine.js?v=2')
let promise
async function boot(db){
 const parts=await Promise.all(Array.from({length:db.parts},async(_,i)=>{
  let r=await fetch('flow'+i+'.bin')
  if(!r.ok)throw Error('Missing field '+i)
  return r.arrayBuffer()
 }))
 const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))
 let data=new Uint8Array(await new Response(stream).arrayBuffer())
 let n=Engine.init(db,data).length
 postMessage({type:'ready',n})
}
onmessage=async({data:x})=>{
 try{
 if(x.db){promise=boot(x.db);await promise;return}
 await promise
 let {a,b,c,ban,m,id}=x
 if(x.seed){
  let e={i:x.i,t:x.t,d:x.d,s:0}
  e.motion=Engine.vectors(e)
  const list=Engine.rank(e,m,[],null,8).map(v=>({...v,custom:true,why:Engine.reason(e,v,m),motion:Engine.vectors(v)}))
  postMessage({id,seed:true,e:{...e,custom:true},list});return
 }
 const list=Engine.rank(a,m,ban,c,7).map(e=>({...e,why:Engine.reason(a,e,m),motion:Engine.vectors(e),after:c?Engine.reason(e,c,m):null}))
 postMessage({id,list,why:Engine.reason(a,b,m),after:c?Engine.reason(b,c,m):null})
 }catch(error){postMessage({type:'error',error:String(error)})}
}
