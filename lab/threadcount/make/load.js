const fs=require('fs'),z=require('zlib');const D='../own/site/';const F=require(D+'find.js');
exports.F=F;exports.shots=JSON.parse(fs.readFileSync(D+'shots.json'));exports.stills=[];
for(let i=0;i<24;i++){const a=JSON.parse(fs.readFileSync(`${D}a/${String(i).padStart(2,'0')}.json`));const all=z.gunzipSync(Buffer.from(a.edges,'base64'));let o=0;for(const s of a.stills){const cells=new Uint8Array(all.subarray(o,o+=60*s.w));exports.stills.push({...s,cells})}}
