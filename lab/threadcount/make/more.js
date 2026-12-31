const {chromium}=require('playwright');const B=process.env.URL||'http://localhost:8802/';(async()=>{const b=await chromium.launch();const go=async(name,q,route,f)=>{const c=await b.newContext({viewport:{width:390,height:780}});const p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(e.message));if(route)await p.route(/\/(more|threadcount-films)\/.*/,route);await p.goto(B+q);await p.waitForFunction(()=>window.__c?.s.phase==='draw',null,{timeout:60000}).catch(()=>{});console.log(name,await f(p),'errors',JSON.stringify(er));await c.close()};
await go('normal','',null,async p=>{await p.waitForFunction(()=>__c.more,null,{timeout:60000});return 'all in'});
await go('missing','',r=>r.fulfill({status:404,body:''}),async p=>{await p.waitForTimeout(4000);return 'more='+await p.evaluate(()=>__c.more)+' phase '+await p.evaluate(()=>__c.s.phase)});
await go('edges broken','',r=>/edges/.test(r.request().url())?r.abort():r.continue(),async p=>{await p.waitForTimeout(5000);return 'more='+await p.evaluate(()=>__c.more)+' phase '+await p.evaluate(()=>__c.s.phase)});
await go('start at 5003','?n=5003',null,async p=>'n='+await p.evaluate(()=>__c.s.n??JSON.stringify(__c.s).slice(0,160)));
await go('start at 5003, missing','?n=5003',r=>r.abort(),async p=>'phase '+await p.evaluate(()=>__c.s.phase));
await b.close()})();
