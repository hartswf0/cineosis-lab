/* each needle once: pull, look at the answers, pick */
const g=require('./g.js'),L=g.L;const [,,tag,size]=process.argv;g(tag,size,async t=>{await t.go();await t.S();const tool=k=>t.p.click(`#tools [data-k=${k}]`),drag=async(a,b)=>{const r=(await t.st()).A.r;await t.p.mouse.move(r.x+a[0]*r.w,r.y+a[1]*r.h);await t.p.mouse.down();for(let i=1;i<=12;i++){await t.p.mouse.move(r.x+(a[0]+(b[0]-a[0])*i/12)*r.w,r.y+(a[1]+(b[1]-a[1])*i/12)*r.h);await t.w(14)}await t.p.mouse.up()};
const go=async(k,f)=>{if(k=='look'||k=='two')await t.to(k);await tool(k);await t.w(900);const s=Date.now();await f();await t.phase('show|pick|end');console.log(tag,k,'answer ms',Date.now()-s);const r=await t.pick(k=='look'?1:0);console.log(tag,k,r);if(r.length<8)return;await t.phase('draw|end');await t.w(300)};
await go('move',async()=>{await t.S();await drag([.2,.6],[.8,.55])});
await go('look',async()=>{await drag([.4,.5],[.62,.42]);await t.S();await t.p.click('.find')});
await go('two',async()=>{await drag([.7,.5],[.6,.45]);await t.S();await t.p.click('.find')});
await go('whole',async()=>{const r=(await t.st()).A.r;await t.p.mouse.click(r.x+r.w/2,r.y+r.h/2)});
await go('line',async()=>{await t.draw(L.arch)});await t.show('after')},{shot:1});
