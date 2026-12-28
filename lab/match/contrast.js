/* Keep motion, vary picture similarity. All methods use the same archive. */
'use strict';
const Contrast=(()=>{
 const sizes=[512,512,512,512,936,648,432,18],stride=sizes.reduce((a,b)=>a+b);
 function measure(data,rows,q){
  const z=new Int8Array(data);
  if(z.length!==rows.length*stride)throw Error('Invalid contrast buffer');
  const v=[];
  for(let i=0;i<rows.length;i++){
   if(rows[i].g===rows[q].g||rows[i].level<.19)continue;
   const d=[];
   let offset=i*stride,from=q*stride;
   for(const size of sizes){
    let ab=0,aa=0,bb=0;
    for(let j=0;j<size;j++){
     const a=z[from++],b=z[offset++];ab+=a*b;aa+=a*a;bb+=b*b;
    }
    d.push(ab/Math.sqrt(aa*bb||1))
   }
   v.push({i,d,g:rows[i].g})
  }
  for(let k=0;k<sizes.length;k++){
   const mean=v.reduce((a,b)=>a+b.d[k],0)/v.length;
   const sd=Math.sqrt(v.reduce((a,b)=>a+(b.d[k]-mean)**2,0)/v.length)||1;
   for(let a of v)a.d[k]=Math.max(-3,Math.min(3,(a.d[k]-mean)/sd));
  }
  return v
 }
 function rank(v,contrast){
  for(const h of v){
   const [pic,flow,heat,shape,direction,mass,graphic,beat]=h.d;
   h.score=.40*direction+.14*mass+.18*beat+.10*flow+.07*heat+.06*shape+.05*graphic+contrast*.004*pic
  }
  v.sort((a,b)=>b.score-a.score||a.i-b.i);
  const out=[],used=new Set();
  for(const h of v){
   if(used.has(h.g))continue;
   out.push({i:h.i,start:0,score:h.score});used.add(h.g);
   if(out.length===18)break
  }
  return out
 }
 return {measure,rank}
})();
if(typeof module==='object')module.exports=Contrast;
