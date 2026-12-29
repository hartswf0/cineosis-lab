/* the buttons: old sound off and on, no music, hush, New stops the sound, memory of the choice, own video keeps its sound */
const g=require('./g.js'),L=g.L;g('ct','phone',async t=>{await t.go();const p=t.p,ev=f=>p.evaluate(f),R=async()=>{await p.waitForFunction(()=>Movie.state?.ready&&!Movie.state.busy,null,{timeout:30000});return ev(()=>{const d=Movie.buffer.getChannelData(0);let s=0;for(let i=0;i<d.length;i+=7)s+=d[i]*d[i];return [Movie.state.tune,Movie.state.sound,+Math.sqrt(s/(d.length/7)).toFixed(4),Movie.plan.S.length]})};
for(const k of['arch','circle','ess','wave']){await t.draw(L[k]);await t.phase('show|pick');await t.pick(1);await t.phase('draw|end',12000)}
await ev(()=>end());console.log('first',await R());
await p.locator('.tunes .old').click();await t.w(500);console.log('old sound off',await R());
const on=p.locator('.tunes [aria-pressed=true]');await on.click();await t.w(500);console.log('no music, no films',await R());
await p.locator('.tunes .old').click();await t.w(500);console.log('films only',await R());
for(const k of['andes','vinilo','macy','thirdrow','chemical','bamako','kuduro','polka','strut']){await p.locator(`.tunes [data-k=${k}]`).click();await t.w(300);console.log(k,await R())}
console.log('kept',await ev(()=>[localStorage.getItem('threadcount.tune2'),localStorage.getItem('threadcount.films')]));
await p.locator('#hush').click();await t.w(300);console.log('hush',await ev(()=>[hush,ear.state]));await p.locator('#hush').click()},{ms:100000})
