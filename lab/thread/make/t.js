const {chromium}=require('playwright');const desk=process.argv[2]=='desk',tag=desk?'D':'M';
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const c=await b.newContext(desk?{viewport:{width:1300,height:820}}:{viewport:{width:390,height:780},hasTouch:true,isMobile:true});const p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()=='error'&&!/ERR_|Failed to load/.test(m.text())&&er.push(m.text()));setTimeout(()=>{console.log('TIMEOUT',er);process.exit(1)},85000);
let n=0;const S=()=>p.screenshot({path:`${tag}${n++}.jpg`,type:'jpeg',quality:85}),st=()=>p.evaluate(()=>__t.s),w=ms=>p.waitForTimeout(ms),show=async t=>{const s=await st();console.log(t,'|',s.say,'|',s.hint,'|',s.hero.title,'|',s.cards.map(q=>(q.what||shot(q))+' '+q.d+(q.on?'':'!')).join(', '),'| icons',s.icons.length)},shot=q=>'#'+q.n;
const path=async(pts,step=18)=>{await p.mouse.move(...pts[0]);await p.mouse.down();for(const q of pts.slice(1)){await p.mouse.move(...q,{steps:2});await w(step)}await p.mouse.up()};
await p.goto('http://localhost:8796/#test');await p.waitForFunction(()=>window.__t&&__t.s.hero);await w(1800);await S();await show('open');
const trace=async()=>{const s=await st(),h=s.hero,l=await p.evaluate(n=>__t.own(n)[0],h.n);await path(l.map((q,i)=>[h.x+q[0]*h.w/h.ar+(i%3-1)*3,h.y+q[1]*h.w/h.ar+4]))};
await trace();await w(1500);await S();await w(2500);await S();await show('traced');
// pull line to the edge
let s=await st(),h=s.hero,m=h.line[8],g=[h.x+m[0]*h.w/h.ar,h.y+m[1]*h.w/h.ar];await p.mouse.move(...g);await p.mouse.down();await p.mouse.move(g[0]+(s.W-g[0])*.5,g[1]+40,{steps:6});await S();await p.mouse.move(s.W-20,g[1]+60,{steps:6});await p.mouse.up();await w(700);await S();await show('parked');
// lift a card
s=await st();let q=s.cards[1];await p.mouse.click(q.x+q.w/2,q.y+q.h/2);await w(3500);await S();await show('lifted');
await p.click('#next');await w(1800);await S();await show('next');
// drop icon on it
s=await st();h=s.hero;let i=s.icons[0];await path([[i.x+27,i.y+27],[h.x+h.w*.7,h.y+80],[h.x+h.w/2,h.y+h.w/h.ar/2]],60);await w(9000);await S();await show('dropped');
// free line: head and shoulders arc
s=await st();h=s.hero;const C=[h.x+h.w*.5,h.y+h.w/h.ar*.55],r=h.w*.16;await path(Array.from({length:30},(_,k)=>[C[0]+r*Math.cos(-2.9+k*.2),C[1]+r*Math.sin(-2.9+k*.2)]));await w(9000);await S();await show('circle');
await p.click('#undo');await w(1500);await show('undo');s=await st();q=s.cards[0];await path([[q.x+q.w/2,q.y+q.h/2],[q.x+q.w/2+30,q.y+q.h/2+30]]);await w(600);await show('moved');
console.log('errors',er);await b.close();process.exit(0)})()
