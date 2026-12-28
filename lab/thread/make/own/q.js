// quick look: node q.js tag size file
const h=require('./h.js');const [,,tag,size,f,dpr]=process.argv;h(tag,size,async t=>{await t.ready();await t.add([f]);await t.settled(20000);await t.show(f);await t.w(500);await t.S()},{dpr:+dpr||1})
