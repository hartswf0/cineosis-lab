const {shots,stills,F}=require('./load.js'),fs=require('fs');const by={};for(const s of stills)(by[s.n]||(by[s.n]=[])).push(s);
const legible=s=>{let c=0;for(const v of s.cells)if(v)c++;const d=c/s.cells.length;return -Math.abs(d-.15)-(d<.05?.3:0)-(d>.32?.3:0)};
const film={};shots.forEach((s,n)=>{if(!by[n])return;const q=by[n].map(legible).sort((a,b)=>b-a),k=q[0]+(q[1]??q[0])*.5- s[6][1]/2.5e6;(film[s[0]]||(film[s[0]]=[])).push([k,n])});
let L=Object.values(film).map(a=>a.sort((x,y)=>y[0]-x[0])[0]).filter(a=>shots[a[1]][6][1]<190e3).sort((a,b)=>b[0]-a[0]).slice(0,860);
console.log(L.length,L.reduce((s,a)=>s+shots[a[1]][6][1],0)/1e6,'MB',L.at(-1));fs.writeFileSync('sel.json',JSON.stringify(L.map(a=>a[1])));
