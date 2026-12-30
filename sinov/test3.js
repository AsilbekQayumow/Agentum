// 1.1 yadrosi: katalog, topshirish, daftar, byudjet, reja, limit, tungi rejim
const {Core}=require('../core');const fs=require('fs'),path=require('path'),{execSync}=require('child_process'),A=require('assert');
(async()=>{const T=fs.realpathSync(fs.mkdtempSync('/tmp/ab3-')),P=T+'/sayt';fs.mkdirSync(P);const sh=(c,d=P)=>execSync(c,{cwd:d,encoding:'utf8'}).trim();
fs.writeFileSync(P+'/index.html','<h1>asosiy</h1>');fs.writeFileSync(P+'/package.json','{"scripts":{"test":"exit 0"}}');
sh('git init -qb main && git config user.email t@t && git config user.name t && git add -A && git commit -qm x');
const c=new Core({bin:path.resolve('fakeclaude'),env:{...process.env,HOME:T,ARGLOG:T+'/arg'},home:T});const until=async(f,l,ms=20000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms){console.log(JSON.stringify(c.snapshot().tasks,null,1),JSON.stringify(c.project.log,null,1).slice(-2500));throw Error('kutish: '+l)}await new Promise(r=>setTimeout(r,30))}};
const auto=setInterval(()=>{for(const p of [...c.perms.values()])c.answer(p.id,'bir')},50);await c.open(P);
// katalog
A.equal(Object.keys(c.catalog).length,16);c.setSettings({addAgent:{pack:'researcher'}});c.setSettings({addAgent:{pack:'tester'}});A.throws(()=>c.setSettings({addAgent:{pack:'tester'}}),/bor/);A.throws(()=>c.setSettings({addAgent:{pack:'designer'}}),/bor/);
A.equal(c.mode('d'),'web');A.equal(c.mode('e'),'write');A.equal(c.judge('d','WebSearch',{},P),'allow');A.equal(c.judge('a','WebSearch',{},P).what,'vosita');A.equal(c.judge('d','WebFetch',{url:'https://x.uz/a'},P).key,'sayt\0x.uz');
c.send('d','SAVOL');await until(()=>c.project.tasks.at(-1).status==='javob','tadqiqotchi');let arg=fs.readFileSync(T+'/arg','utf8').trim().split('\n').pop();A(arg.includes('--plugin-dir=')&&arg.includes('researcher')&&arg.includes('Read,Glob,Grep,WebSearch,WebFetch,Skill'));console.log('katalog');
c.setSettings({removeAgent:'e'});c.setSettings({removeAgent:'d'});
// reja
await c.plan('sayt');A.deepEqual(c.project.tasks.filter(t=>t.status==='taklif').map(t=>!!t.after),[false,true]);c.tick();A(!c.busy.a);c.approvePlan();await until(()=>c.active('a')?.status==='tayyor','reja a');c.tick();A(!c.busy.b,'bog‘liq vazifa erta boshlandi');await c.merge('a');await until(()=>c.active('b')?.status==='tayyor','reja b');await c.merge('b');console.log('maqsad rejimi');
// topshirish va daftar
c.send('a','YIQIL forma');await until(()=>c.active('b')?.from==='a'&&c.active('b').status==='tayyor','topshirish');A(!c.active('a'));const g=c.project.tasks.find(t=>t.status==='topshirildi');A.equal(g.agent,'a');A(c.lessons().includes('telefon raqami doim'));A(fs.readFileSync(P+'-agent-b/natija.txt','utf8').includes('tuzatildi'),'ish ko‘chmadi');A.equal(sh('git status --porcelain',P+'-agent-a'),'');
A.deepEqual(c.project.flow.map(f=>f.kind).filter(k=>k==='topshirish').length,1);await c.merge('b');console.log('topshirish va xatolar daftari');
// byudjet: tugasa to'xtaydi, boshqa agentga o'tmaydi
c.setSettings({budget:{tokens:500,minutes:0}});c.send('a','OSIL');await until(()=>c.active('a')?.status==='toxtadi','byudjet');A(c.active('a').over&&!c.active('a').failed);A(!c.busy.b);await c.discard('a');c.setSettings({budget:{tokens:0,minutes:0}});console.log('byudjet');
// limit: boshqa akkauntga o'tmaydi, tiklangach davom etadi
c.send('a','LIMIT ish');await until(()=>c.active('a')?.status==='toxtadi','limit');const l=c.active('a');A(l.resumeAt>Date.now());A(!c.busy.b);c.tick();A(!c.busy.a);fs.writeFileSync(T+'/limit-ochildi','');c.limits[1].status='allowed';l.resumeAt=Date.now()-1;c.tick();await until(()=>l.status==='tayyor'||l.status==='javob','davom');if(l.status==='tayyor')await c.discard('a');console.log('limit: kutdi va davom etdi');
// tungi rejim
clearInterval(auto);c.setSettings({review:false});const n=c.night={max:1,minutes:45,stopNew:false,sandbox:true,deferred:[],refused:[]};for(const t of ['TUNGI bir','TUNGI ikki'])c.addTask('a',t).night=true;c.addTask('b','TUNGI uch').night=true;let peak=0;const w=setInterval(()=>{peak=Math.max(peak,['a','b'].filter(k=>c.busy[k]).length)},5);c.tick();
await until(()=>c.project.tasks.filter(t=>t.night&&['saqlandi','javob'].includes(t.status)).length===3,'tun');clearInterval(w);A.equal(peak,1);A(n.deferred.some(x=>x.text==='npm install x'));A(n.refused.some(x=>x.text==='git push'));A(!n.deferred.some(x=>x.text==='npm test'));arg=fs.readFileSync(T+'/arg','utf8').trim().split('\n').pop();A(arg.includes('allowUnsandboxedCommands'));c.night=null;
const s=c.project.tasks.filter(t=>t.status==='saqlandi');console.log('tungi navbat, saqlangan:',s.length);if(s.length){await c.unpark(s[0].id);A.equal(c.active(s[0].agent).status,'tayyor');A((await c.diff(s[0].agent)).files.length);await c.merge(s[0].agent)}
c.close();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)})
