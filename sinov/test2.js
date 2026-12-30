const {Core}=require('../core'),{Telegram}=require('../telegram');const http=require('http'),fs=require('fs'),path=require('path'),{execSync}=require('child_process'),A=require('assert');
(async()=>{const T=fs.realpathSync(fs.mkdtempSync('/tmp/ab-')),P=T+'/sayt';fs.mkdirSync(P);const sh=(c,d=P)=>execSync(c,{cwd:d,encoding:'utf8'}).trim();
fs.writeFileSync(P+'/index.html','<h1>asosiy</h1>');fs.writeFileSync(P+'/.env','SIR=1');fs.writeFileSync(P+'/package.json','{"scripts":{"test":"exit 0"}}');
sh('git init -qb main && git config user.email t@t && git config user.name t && git add -A && git commit -qm x && git init -q --bare ../r.git && git remote add origin ../r.git');
const c=new Core({bin:path.resolve('fakeclaude'),env:{...process.env,HOME:T},home:T});const until=async(f,l,ms=20000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms){console.log(JSON.stringify(c.snapshot(),null,1).slice(-2500));throw Error('kutish: '+l)}await new Promise(r=>setTimeout(r,30))}};
const yes=()=>{for(const p of [...c.perms.values()])c.answer(p.id,'bir')};const auto=setInterval(yes,50);
await c.open(P);A.equal(c.project.commands.test,'npm test');
await c.startDebate('Qaysi usul?');A.equal(c.project.debate.items.length,3);A.equal(c.project.debate.best,1);c.chooseDebate(0);A(c.project.tasks[0].title.includes('Tanlangan yechim'));c.removeTask(c.project.tasks[0].id);console.log('bahs');
c.send('a','ESLA buni');await until(()=>c.project.tasks.at(-1)?.status==='javob','esla');A(c.memory().includes('btn-primary'));A(c.mail.b[0].includes('btn-primary'));console.log('xotira va agentlararo xabar');
// test yiqilsa agentga qaytadi
c.setSettings({autotest:true,review:false,handoff:false});c.setCommand('test','grep -q tuzatildi natija.txt || { echo xato-bor; exit 1; }');
c.send('a','Forma');await until(()=>c.active('a')?.status==='tayyor','test');A(c.project.log.a.some(m=>m.text.includes('xato-bor')));
console.log('auto test, holat:',c.active('a').note,c.active('a').rounds);
await c.discard('a');c.setSettings({autotest:false});
// maxfiy kalit
c.send('a','X');await until(()=>c.active('a')?.status==='tayyor','x');const d=P+'-agent-a';fs.writeFileSync(d+'/k.js','const k="AKIA'+'ABCDEFGHIJKLMNOP"');sh('git add -A && git commit -qm k',d);A.deepEqual((await c.diff('a')).secrets,['k.js']);A.deepEqual((await c.diff('a')).clash,[]);
await A.rejects(c.merge('a'),/Maxfiy/);await A.rejects(c.pullRequest('a'),/Maxfiy/);sh('git rm -q k.js && git commit -qm k2',d);
await A.rejects(c.pullRequest('a'),/gh/);A(sh('git branch',T+'/r.git').includes('agent/'));console.log('kalit himoyasi va GitHub’ga yuborish');
fs.mkdirSync(P+'/src',{recursive:true});fs.writeFileSync(P+'/src/forma.js','boshqa');sh('git add src && git commit -qm z');A.deepEqual((await c.diff('a')).clash,['src/forma.js']);sh('git rm -qr src && git commit -qm z2');await c.discard('a');console.log('oldindan to‘qnashuv');
// qo'shimcha agent, navbat, jadval
c.setSettings({addAgent:{name:'Tester',role:'test yozish'},autonext:true});c.addTask('d','Bir').auto=true;c.addTask('d','Ikki').auto=true;c.addTask('b','Kech',Date.now()+700);c.tick();A(!c.busy.b);await until(()=>c.active('d')?.status==='tayyor','d');
await new Promise(r=>setTimeout(r,700));c.tick();A(c.busy.b);await until(()=>c.active('b')?.status==='tayyor','jadval');await c.merge('d');await until(()=>c.active('d')?.title==='Ikki','navbat');await until(()=>!c.busy.d,'navbat2');console.log('uchinchi agent, navbat, jadval');
// away
clearInterval(auto);c.setSettings({away:true});A.equal(await c.decide('a','Bash',{command:'git push'},d,()=>{}),'deny');A.equal(c.missed.length,1);c.setSettings({away:false});console.log('men yo‘qman');
// ko'rinish
const u=await c.preview('c');A((await (await fetch(u)).text()).includes('asosiy'));for(const x of ['.env','.git/config','%2e%2e/holat','..%2f..%2fetc/passwd'])A.equal((await fetch(u+x)).status,404,x);A.throws(()=>c.file('c','.env'));A.throws(()=>c.file('c','../x'));A(!(await c.files('c')).includes('.env'));console.log('ko‘rinish va fayllar');
c.exec('dev','echo http://localhost:4321; sleep 30','c');await until(()=>c.cmds.dev.url,'dev');A.equal(await c.preview('c'),'http://localhost:4321');c.stopCmd('dev');await until(()=>!c.cmds.dev.child,'dev stop');
// jarayonga aralashish
sh('git rm -qr src natija.txt && git commit -qm z3');c.send('a','Aralash');await until(()=>c.perms.size,'ar');c.send('a','SAVOL tez',true);await until(()=>!c.busy.a,'ar2');A.equal(c.active('a').status,'tayyor');console.log('jarayonga aralashish');
// Telegram
const sent=[];const Q=[];const S=http.createServer((q,r)=>{let b='';q.on('data',x=>b+=x);q.on('end',()=>{const m=q.url.split('/').pop();b=JSON.parse(b);let res=true;if(m==='getUpdates'){res=Q.splice(0)}else sent.push([m,b]);setTimeout(()=>r.end(JSON.stringify({ok:true,result:res})),20)})}).listen(0);await new Promise(r=>S.on('listening',r));
let pair,txt=[];const tg=new Telegram({token:'1:x',code:'abcd1234',base:'http://127.0.0.1:'+S.address().port,onPair:x=>pair=x,onText:t=>{txt.push(t);return 'ok'},onButton:d=>d,onStatus(){}});let n=0;const msg=(id,text)=>Q.push({update_id:++n,message:{chat:{id,type:'private'},text}});
msg(666,'a: buz');msg(5,'abcd1234');await until(()=>pair===5,'juft');msg(666,'a: buz');msg(666,'abcd1234');msg(5,'/holat');await until(()=>txt.length>1,'txt');await new Promise(r=>setTimeout(r,100));A.deepEqual(txt,['/menu','/holat']);A(sent.every(x=>x[1].chat_id===5||!x[1].chat_id));tg.stop();console.log('Telegram: begona chat rad etildi');
c.close();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)})
