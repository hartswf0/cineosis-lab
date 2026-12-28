const h=require('./h.js');const [,,tag,size]=process.argv;const at=(H,q)=>[H.x+q[0]*H.w/H.ar,H.y+q[1]*H.w/H.ar];
h(tag,size,async t=>{const bot=async()=>{const s=await t.st();return size=='desk'?[s.W-30,s.H/2]:[s.W/2,s.H-30]};
await t.ready();await t.add(['p_apple.jpg','04_coffee.mp4','p_coffee.jpg']);await t.settled();let s=await t.show('apple+2');await t.S();
// pull its line to the shelf
let L=s.hero.line,m=at(s.hero,L[L.length>>1]);await t.drag(m,await bot());await t.w(700);await t.show('kept');await t.S();
// tap film on the shelf
s=await t.st();let k=s.icons.findIndex((x,i)=>x.own&&i==2);k=k<0?1:k;await t.p.mouse.click(s.icons[k].x+26,s.icons[k].y+26);await t.w(2500);await t.S();
// tap while it is being watched: on the kettle
s=await t.st();await t.p.mouse.click(...at(s.hero,[s.hero.ar*.42,.5]));await t.settled();s=await t.show('touched in film');await t.S();
// trace something with the finger: along another trail
if(s.hero.maybe.length){const q=s.hero.maybe[0];await t.p.mouse.click(...at(s.hero,q[q.length>>1]));await t.settled();s=await t.show('other trail');}
// kept line onto a card
let i=s.icons.findIndex(x=>!x.own),c=s.cards[1];if(i>=0){await t.drag([s.icons[i].x+26,s.icons[i].y+26],[c.x+c.w/2,c.y+c.h/2],size=='desk'?0:400);await t.w(300);await t.settled();await t.show('line on card');}
s=await t.st();// own photo onto the big one
const o=s.icons.findIndex(x=>x.own);await t.drag([s.icons[o].x+26,s.icons[o].y+26],[s.hero.x+s.hero.w/2,s.hero.y+60],400);await t.settled();await t.show('own onto big');await t.S();
await t.p.click('#undo');await t.w(1500);await t.show('undo');
await t.p.reload();await t.p.waitForFunction(()=>window.__t&&__t.s.hero);await t.w(1500);s=await t.show('reload');const f=s.icons.findIndex(x=>x.own);await t.p.mouse.click(s.icons[f].x+26,s.icons[f].y+26);await t.settled();s=await t.show('own after reload');await t.S();
const b=await t.p.locator('#add').boundingBox();const g=s.icons.findIndex(x=>x.own);await t.drag([s.icons[g].x+26,s.icons[g].y+26],[b.x+26,b.y+20],420);await t.w(900);await t.show('removed');await t.S()},{ms:110000})
