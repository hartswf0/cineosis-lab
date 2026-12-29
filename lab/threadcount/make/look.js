/* every screen a player meets, in order: home, looking, pick, match, draw, pocket, next reel */
const g=require('./g.js'),L=g.L;const [,,tag='lk',size='phone',part='a']=process.argv;
g(tag,size,async t=>{await t.go();await t.w(500);
 if(part=='a'){await t.S();await t.draw(L.circle);await t.w(300);await t.S();await t.phase('pick');await t.w(700);await t.S();await t.pick(0);await t.w(1300);await t.S();await t.phase('draw|between',12000);await t.w(300);await t.S()}
 if(part=='b'){await t.draw(L.circle);await t.pick(0);await t.phase('draw|between',12000);if(!await t.p.evaluate(()=>phase==='between')){await t.p.evaluate(()=>{me().score+=900});await t.draw(L.wave);await t.pick(0);await t.phase('between',15000)};await t.w(900);await t.S();await t.p.evaluate(()=>document.querySelector('.card').click());await t.w(700);await t.S();await t.phase('draw',9000);await t.w(300);await t.S();await t.show('reel2')}
 if(part=='c'){await t.draw(L.circle);await t.pick(0);await t.phase('draw|between',12000);await t.p.evaluate(()=>{G.run.pocket=['moon','snail'];G.run.reel=2;G.run.s0=me().score;G.run.p0=me().pulls;ready()});for(let i=0;i<3;i++){await t.draw(L.flat);await t.pick(3);await t.phase('draw|end|between',14000);if(i<2)await t.w(200)}await t.phase('end');await t.w(4500);await t.S();await t.show('end')}
},{ms:56000,game:'run'})
