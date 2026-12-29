const g=require('./g.js'),L=g.L;const [,,tag='e',size='phone']=process.argv;
g(tag,size,async t=>{await t.go();await t.w(1500);await t.S();
 const mid=async(pts,at=.75)=>{await t.w(500);const s=await t.st(),r=s.A.r,P=pts.map(q=>[r.x+q[0]*r.w,r.y+q[1]*r.h]);await t.p.mouse.move(...P[0]);await t.p.mouse.down();const n=Math.floor(P.length*at);for(const[i,q]of P.entries()){await t.p.mouse.move(...q);await t.w(18);if(i==n){await t.w(500);await t.S();await t.show('mid')}}await t.w(300);await t.p.mouse.up();return performance.now()};
 let t0=await mid(L.arch);await t.phase('pick',9000);console.log('lift to pick ms',performance.now()-t0|0);await t.w(300);await t.S();let s=await t.show('pick');await t.pick(0);await t.w(900);await t.S();await t.phase('draw|between');await t.w(500);await t.S();await t.show('next');
 t0=await mid(L.star,.95);await t.phase('show|pick|draw',9000);await t.w(350);await t.S();await t.show('star');
},{game:'run'})
