const {Core}=require('../core');const mock=require('./mock');const fs=require('fs'),os=require('os'),path=require('path'),{execSync}=require('child_process');const A=require('assert');
(async()=>{const T=fs.realpathSync(fs.mkdtempSync(os.tmpdir()+'/ab-'));const P=T+'/sayt';fs.mkdirSync(P);const sh=(c,d=P)=>execSync(c,{cwd:d,encoding:'utf8'}).trim();
sh('git init -qb main && git config user.email t@t && git config user.name t && echo a>a.txt && git add -A && git commit -qm x');
const M=await mock();const env={...process.env,HOME:T,AB_SINOV:'1',ANTHROPIC_BASE_URL:M.url,ANTHROPIC_API_KEY:'x',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',NO_PROXY:'127.0.0.1',no_proxy:'127.0.0.1',IS_SANDBOX:'1'};
const c=new Core({bin:path.resolve('fakeclaude'),env,home:T});
const until=async(f,l,ms=60000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms){console.log(JSON.stringify(c.snapshot(),null,1).slice(-3500));throw Error('kutish: '+l)}await new Promise(r=>setTimeout(r,50))}};
await c.open(P);
c.send('a','Aloqa formasini qo‘sh');
await until(()=>c.perms.size,'ruxsat');let p=[...c.perms.values()][0];console.log('1 ruxsat so‘raldi:',p.text);A(fs.existsSync(P+'-agent-a/src/forma.js'));A(!fs.existsSync(P+'-agent-a/natija.txt'));
c.answer(p.id,'bir');
await until(()=>[...c.perms.values()].some(x=>x.text.includes('tuzatildi')),'tuzatish');console.log('2 tekshiruvchi qaytardi, tuzatish boshlandi');c.answer([...c.perms.keys()][0],'bir');
const t=()=>c.project.tasks[0];await until(()=>t().status==='tayyor','tayyor');A.equal(t().rounds,1);A(!t().warn);
const d=await c.diff('a');console.log('3 tayyor, fayllar:',d.files.map(f=>f.file).join());A.equal(d.files.length,2);
fs.writeFileSync(P+'/a.txt','iflos');await A.rejects(c.merge('a'),/saqlanmagan/);sh('git checkout -q a.txt');
await c.merge('a');A(fs.existsSync(P+'/src/forma.js'));await c.undoMerge(t().id);A(!fs.existsSync(P+'/src/forma.js'));console.log('4 birlashtirish va qaytarish');
// rad etish + bekor qilish
c.send('b','Uslub');await until(()=>c.perms.size,'b');c.answer([...c.perms.keys()][0],'rad');await until(()=>c.active('b')?.status==='tayyor','b tayyor');A(!fs.existsSync(P+'-agent-b/natija.txt'));
const bt=c.active('b');await c.discard('b');A(!fs.existsSync(P+'-agent-b/uslub.css'));A(sh('git show '+bt.backup+':uslub.css'));console.log('5 rad etish, bekor qilish, zaxira');
// to'qnashuv
c.send('b','Uslub2');await until(()=>c.perms.size,'b2');c.answer([...c.perms.keys()][0],'rad');await until(()=>c.active('b')?.status==='tayyor','b2t');
fs.writeFileSync(P+'/uslub.css','boshqa');sh('git add -A && git commit -qm y');await A.rejects(c.merge('b'),/To'qnashuv: uslub.css/);A.equal(sh('git status --porcelain'),'');await c.discard('b');console.log('6 to‘qnashuvda loyiha buzilmadi');
// to'xtatish
c.send('b','Uslub3');await until(()=>c.perms.size,'b3');c.stop('b');await until(()=>!c.busy.b,'stop');A.equal(c.active('b').status,'toxtadi');A.equal(c.perms.size,0);await c.discard('b');console.log('7 to‘xtatish');
c.send('a','SAVOL bir');await until(()=>c.project.tasks.at(-1).status==='javob','javob');const s1=c.project.tasks.at(-1).session;c.send('a','SAVOL ikki');await until(()=>!c.busy.a&&c.project.tasks.at(-1).status==='javob','javob2');A.equal(c.project.tasks.at(-1).session,s1);console.log('8 suhbat davomiyligi');
A.equal(await c.plan('sayt'),2);console.log('9 reja');
const j=(id,t,i)=>c.judge(id,t,i,c.project.dirs[id]);fs.symlinkSync('/etc',P+'-agent-a/link');
for(const [t,i] of [['Write',{file_path:P+'/a.txt'}],['Write',{file_path:'link/x'}],['Write',{file_path:'.git/hooks/x'}],['Write',{file_path:'../x'}],['Write',{file_path:'.claude/settings.json'}],['Read',{file_path:'.env'}],['Read',{file_path:'/etc/passwd'}],['Grep',{pattern:'x',glob:'.env*'}],['Bash',{command:'git diff --output=x'}],['Bash',{command:'git status; rm x'}],['Bash',{command:'git log\nrm x'}]])A.notEqual(j('a',t,i),'allow',JSON.stringify(i));
A.equal(j('a','Write',{file_path:'src/x.js'}),'allow');A.equal(j('a','Bash',{command:'git status'}),'allow');A(j('a','Bash',{command:'git push'}).danger);console.log('10 ruxsat chegaralari');
console.log('limits',JSON.stringify(c.limits),'auth',JSON.stringify(await c.auth(2)));
c.close();M.close();const c2=new Core({home:T});await c2.open(P);A(c2.project.tasks.length>5);console.log('11 tarix saqlandi');c2.close();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)})
