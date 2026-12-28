'use strict';
importScripts('motion.js');
let a,items;
onmessage=({data})=>{
 if(data.buffer){a=Motion.unpack(data.buffer,data.groups.length);items=data.groups.map(g=>({g}));return}
 const {q,at,cell,version}=data;
 try{postMessage({version,found:Motion.search(a,items,q,at,cell)})}
 catch(e){postMessage({version,error:e.message})}
}
