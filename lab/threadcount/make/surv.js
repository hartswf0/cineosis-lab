/* how many films are left after 2, 3, 4 and 5 needles, over many starting pictures. PART/OF splits the work */
const g=require('./g.js'),L=g.L;const part=+process.argv[2]||0,of=+process.argv[3]||1,N=+process.argv[4]||24;g('v'+part,'phone',async t=>{await t.go();
const out=await t.p.evaluate(async({part,of,N,L})=>{await Ways.load();const lines=[L.arch,L.wave,L.ess,L.circle].map(l=>l),res=[],pool=films.filter(f=>castAll(f.n)&PAIR&&castAll(f.n)&FACE),step=Math.max(1,Math.floor(pool.length/N));let i=0;
for(const f of pool.filter((_,k)=>k%step===0).slice(0,N)){if(i++%of!==part)continue;const my=++spell;G.live||begin();G.used.clear();await swap(f.n,my);await ready();
const ar=A.ar,raw=lines[i%4].map(q=>[q[0]*ar,q[1]]),mv=[[.25,.55],[.75,.5]].map(q=>[q[0]*ar,q[1]]),mraw=Array.from({length:20},(_,k)=>[mv[0][0]+(mv[1][0]-mv[0][0])*k/19*(i%2?1:1),mv[0][1]+(mv[1][1]-mv[0][1])*k/19]);
const S=[];twist=S;const real=strand;
const go=async(k,fn)=>{await take(k);await fn();for(let w=0;w<200&&!(twist.length&&twist.every(s=>s.hits));w++)await rest(40)};
const T0=performance.now();await go('line',()=>answer(raw));const T1=performance.now()-T0;await go('look',()=>askLook());await go('whole',()=>askWhole());await go('two',()=>askTwo());await go('move',()=>askMove(mraw,mraw.map((_,k)=>k*40)));
const by=Object.fromEntries(twist.map(s=>[s.kind,s])),cnt=ks=>{const T=ks.map(k=>by[k]),M=woven(T,need());return new Set([...M,...nearly(T,need(),M)].map(h=>films[h.n].fid)).size};
const K=Object.keys(KINDS),sub=k=>{const o=[];const r=(s,a)=>{if(a.length===k)return o.push(a);for(let j=s;j<5;j++)r(j+1,[...a,K[j]])};r(0,[]);return o};
res.push({ms:Math.round(T1),n:f.n,size:Object.fromEntries(K.map(k=>[k,by[k]?new Set(by[k].hits.map(h=>h.n)).size:-1])),c:Object.fromEntries([2,3,4,5].flatMap(k=>sub(k).map(a=>[a.map(x=>x[0]==='l'?(x==='line'?'L':'K'):x[0].toUpperCase()).join(''),cnt(a)])))});twistOff()}return res},{part,of,N,L});
console.log('DATA'+JSON.stringify(out))},{ms:110000});
