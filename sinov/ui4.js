const {_electron,chromium}=require('playwright-core');const fs=require('fs'),A=require('assert'),http=require('http');(async()=>{const T=fs.mkdtempSync('/tmp/ui4-');const env={...process.env,HOME:T,XDG_CONFIG_HOME:T+'/c',AB_CLAUDE:__dirname+'/fakeclaude',SEKIN:'250',AB_PORT:'8799',AB_TUN:'500'};delete env.NODE_OPTIONS;
const app=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox','..'],env});const w=await app.firstWindow();const errs=[];w.on('pageerror',e=>errs.push(e.stack));w.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const shot=n=>w.screenshot({path:`/tmp/v-${n}.png`});await w.waitForSelector('text=birinchi@example.com');await w.click('[data-act=sample]');await w.waitForSelector('h1:has-text("Vazifa bering")');
await w.evaluate(()=>{theme('light');return api.call('settings',{lang:'en'})});
await w.click('#agents [data-view=katalog]');await w.waitForSelector('.cat');await shot('katalog');await w.click('[data-act=add-pack][data-a=tester]');await w.waitForFunction(()=>Object.values(S.agents).some(a=>a.pack==='tester'));
// maqsad rejimi
await w.click('[data-view=doska]');await w.fill('[name=goal]','Sayt');await w.click('[data-form=plan] button');await w.waitForSelector('.plan');await w.fill('[name=question]','Qaysi?');await w.click('[data-form=debate] button');await w.waitForSelector('.best');await shot('doska');await w.click('[data-act=close-debate]');
await w.click('[data-act=approve-plan]');await w.waitForSelector('#agents .need');await w.click('[data-view=jamoa]');await w.waitForSelector('.edge');await shot('jamoa');
// telefon
await w.click('[data-view=sozlamalar]');await w.click('[data-act=tel]');await w.waitForSelector('.qr');await w.locator('.tel').scrollIntoViewIfNeeded();await shot('telefon-sozlama');const code=await w.evaluate(()=>S.phone.code);
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}).catch(e=>null);
const base='http://127.0.0.1:8799';A.equal((await fetch(base+'/api/events')).status,401);A.equal((await fetch(base+'/api/call',{method:'POST',body:'{}',headers:{origin:'http://yomon.uz'}})).status,403);A.equal((await fetch(base+'/api/pair',{method:'POST',body:'{"code":"xxxxxxxxxx"}',headers:{origin:base}})).status,403);
const host=await new Promise(r=>http.get({host:'127.0.0.1',port:8799,path:'/',headers:{host:'yomon.uz'}},x=>r(x.statusCode)));A.equal(host,403);
if(b){const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:'iPhone'});const p=await c.newPage();p.on('pageerror',e=>errs.push('tel '+e.stack));p.on('console',m=>m.type()==='error'&&errs.push('tel '+m.text()));await p.goto(base+'/#'+code);await p.waitForSelector('.card.ask');await p.screenshot({path:'/tmp/v-tel1.png'});
await p.click('[data-do=answer][data-b=bir]');await p.click('[data-agent=a]');await p.waitForTimeout(600);
for(let i=0;i<60&&!(await p.$('[data-sure]'));i++){const q=await p.$('[data-do=answer][data-b=bir]');if(q)await q.click().catch(()=>{});await p.waitForTimeout(200)}
await p.screenshot({path:'/tmp/v-tel2.png'});await p.click('[data-sure]');await p.click('[data-do=merge]');await p.waitForFunction(()=>S.tasks.some(t=>t.status==='birlashtirildi'));await p.click('[data-back]');await p.click('[data-tab=vazifa]');await p.waitForTimeout(300);await p.screenshot({path:'/tmp/v-tel3.png'});
const r=await p.evaluate(()=>post('/api/call',{name:'exec',args:['test','ls']}));A(r.error);
const dev=await w.evaluate(()=>S.phone.devices[0].id);await w.evaluate(d=>api.call('phone','remove',d),dev);await p.waitForSelector('[data-form=pair]');console.log('telefon ishladi, uzildi')}else console.log('CHROMIUM YO‘Q');
// brauzer
await w.click('[data-view=korinish]');await w.waitForFunction(()=>S.web?.title==='Sinov sayti');await w.waitForTimeout(500);await shot('brauzer');
const png=await app.evaluate(async({BrowserWindow,webContents})=>{const v=webContents.getAllWebContents().find(x=>x.getTitle()==='Sinov sayti');return v?v.getURL():'yo‘q'});console.log('sahifa',png);
// tungi smena
await w.click('[data-view=doska]');for(const t of ['TUNGI bir','TUNGI ikki']){await w.fill('[name=title]',t);await w.selectOption('[data-form=add] select','d');await w.click('[data-form=add] button')}
await w.click('[data-view=tun]');await w.waitForSelector('[data-act=night-start]:not([disabled])');await shot('tun');await w.click('[data-act=night-start]');await w.waitForSelector('.stats');await shot('tun2');await w.waitForFunction(()=>S.nightReport&&!S.night,null,{timeout:60000});await w.waitForTimeout(300);await shot('hisobot');console.log(await w.evaluate(()=>JSON.stringify(S.nightReport.tasks.map(t=>[t.status,t.parked]))+JSON.stringify([S.nightReport.deferred.length,S.nightReport.refused.length])));
console.log('xatolar',errs);await b?.close();await app.close()})().catch(e=>{console.error(e);process.exit(1)})
