/* The first 831 films stay where they were, so old dares still open. After them come more shots, for the other ways of finding:
   everyone with a clear face, pairs of people, things with a front, and the best movements. */
const {shots,stills}=require('./load.js'),fs=require('fs'),z=require('zlib');const D='/home/user/cineosis-lab/lab/find/',J=f=>JSON.parse(fs.readFileSync(D+f)),r3=v=>Math.round(v*1e3)/1e3;
const old=JSON.parse(fs.readFileSync('old_films.json')),drop=new Set([1378,334,526,1304,1233,1493,2036,1235,1103,2168,1744,1800,1854,1071,2056,1060,1485,1609,1131,326,613,1575,1571,1660,104,2352,1608,706,1764]);
const L=require('./sel.json').filter(n=>!drop.has(n));if(L.length!==old.films.length)throw 'order';const have=new Set(L),by={};for(const s of stills)(by[s.n]||(by[s.n]=[])).push(s);
const size=n=>shots[n][6][1]+shots[n][7].reduce((s,q)=>s+q[1],0);
const heads=J('heads.json'),pairs=J('pairs.json'),things=J('things.json');let moves=[];for(let i=0;i<24;i++)moves.push(...JSON.parse(fs.readFileSync(`${D}a/${String(i).padStart(2,'0')}.json`)).moves);
const add=n=>{if(!have.has(n)&&!drop.has(n)&&by[n]){have.add(n);L.push(n)}};pairs.forEach(p=>add(p[0]));things.forEach(p=>add(p[0]));heads.filter(h=>h[6]>.09).forEach(p=>add(p[0]));
const span=p=>Math.max(...[0,1].map(k=>Math.max(...p.map(v=>v[k]))-Math.min(...p.map(v=>v[k]))));const mv=moves.filter(m=>m.own&&!have.has(m.n)&&size(m.n)<170e3&&span(m.p)>.3).sort((a,b)=>span(b.p)-span(a.p));let got=0;for(const m of mv){if(got>17e6)break;if(have.has(m.n))continue;got+=size(m.n);add(m.n)}
const at=new Map(L.map((n,i)=>[n,i])),fid={},parts=[[],[],[]],tone=[[],[],[]],out=[];let total=0;
const T={};for(let i=0;i<24;i++){const a=JSON.parse(fs.readFileSync(`${D}a/${String(i).padStart(2,'0')}.json`)),t=z.gunzipSync(Buffer.from(a.tones,'base64'));a.stills.forEach((s,k)=>T[s.n+'.'+s.j]=t.subarray(k*192,k*192+192))}
fs.mkdirSync('site/v',{recursive:true});
L.forEach((n,i)=>{const s=shots[n],b=fs.readFileSync(`../own/site/v/${String(s[5]).padStart(3,'0')}.mp4`),cut=[s[6],...by[n].map(q=>s[7][q.j]||s[7][0])];if(i>=old.films.length){const f=Buffer.concat(cut.map(([o,l])=>b.subarray(o,o+l)));fs.writeFileSync(`site/v/${i}.bin`,f);total+=f.length}
for(const q of by[n]){parts[i%3].push(Buffer.from(q.cells));tone[i%3].push(T[n+'.'+q.j])}if(!(s[0] in fid))fid[s[0]]=i;out.push([s[1],s[2],s[3],s[4],cut.map(c=>c[1]),by[n].map(q=>[q.t,q.w]),fid[s[0]]])});
old.films.forEach((f,i)=>{if(f[0]!==out[i][0]||f[4].join()!==out[i][4].join())throw 'moved '+i});
parts.forEach((p,i)=>{for(const [k,q] of [['edges',p],['tones',tone[i]]]){const g=z.gzipSync(Buffer.concat(q),{level:9});fs.writeFileSync(`site/${k}${i}.bin`,g);console.log(k,i,g.length)}});
const J2=(n,j)=>by[n].findIndex(q=>q.j===j),on=a=>a.filter(h=>at.has(h[0])&&J2(h[0],h[1])>=0).map(h=>[at.get(h[0]),J2(h[0],h[1]),...h.slice(2)]);
const ways={heads:on(heads),pairs:on(pairs),things:on(things),moves:moves.filter(m=>at.has(m.n)&&J2(m.n,m.j)>=0&&span(m.p)>.12).map(m=>[at.get(m.n),J2(m.n,m.j),m.t,m.d,m.own,m.p])};
fs.writeFileSync('site/ways.json',JSON.stringify(ways));fs.copyFileSync(D+'mean.json','site/mean.json');fs.copyFileSync(D+'head.json','site/head.json');fs.copyFileSync(D+'moods.json','site/moods.json');
fs.writeFileSync('site/films.json',JSON.stringify({films:out,start:old.start}));console.log(out.length,'shots',new Set(out.map(f=>f[6])).size,'films',out.reduce((s,f)=>s+f[5].length,0),'stills','+',total/1e6,'MB',Object.entries(ways).map(([k,v])=>k+' '+v.length).join(', '),fs.statSync('site/films.json').size,fs.statSync('site/ways.json').size);
