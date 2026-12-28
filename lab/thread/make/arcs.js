const fs=require('fs'),M=require('../any2/site/moves.js');const D=JSON.parse(fs.readFileSync('rank.json')),S=JSON.parse(fs.readFileSync('../any2/site/shots.json'));
const mv=D.mv.map((v,i)=>{const p=v.p,a=p[0],b=p.at(-1),c=Math.hypot(b[0]-a[0],b[1]-a[1]),sp=M.span(p);let L=0;for(let k=1;k<p.length;k++)L+=Math.hypot(p[k][0]-p[k-1][0],p[k][1]-p[k-1][1]);
 let sag=0;for(const q of p){const h=c>1e-6?((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/c:0;if(Math.abs(h)>Math.abs(sag))sag=h}
 const net=(()=>{let t=0;const g=p.filter((_,k)=>k%3==0);for(let k=2;k<g.length;k++){let z=Math.atan2(g[k][1]-g[k-1][1],g[k][0]-g[k-1][0])-Math.atan2(g[k-1][1]-g[k-2][1],g[k-1][0]-g[k-2][0]);while(z>Math.PI)z-=2*Math.PI;while(z<-Math.PI)z+=2*Math.PI;t+=z}return t})();
 const vert=Math.abs(b[1]-a[1])/(Math.abs(b[0]-a[0])+.03);return{...v,i,c,L,sp,sag:Math.abs(sag)/sp,net,vert,A:M.shape(p)}});
const kind=v=>v.sp<.18?'':v.turn<Math.abs(v.net)*1.7+.8&&Math.abs(v.net)>4?'loop':v.turn<Math.abs(v.net)*1.7+.9&&v.sag>.16?'arc':v.vert>2&&v.L<1.4*v.c?'fall':'';
const by={};mv.forEach(v=>{v.kind=kind(v);if(v.kind)(by[v.kind+(v.own?'':'-cam')]??=[]).push(v)});console.log(Object.fromEntries(Object.entries(by).map(([k,v])=>[k,v.length])));
fs.writeFileSync('arcs.json',JSON.stringify({loop:(by.loop||[]).map(v=>v.i),arc:(by.arc||[]).sort((a,b)=>b.sp-a.sp).map(v=>v.i),fall:(by.fall||[]).sort((a,b)=>b.sp-a.sp).map(v=>v.i)}));
