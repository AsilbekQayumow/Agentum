const {_electron}=require('playwright-core');const fs=require('fs'),{execSync}=require('child_process'),A=require('assert');
(async()=>{const T=fs.mkdtempSync('/tmp/ui-'),P=T+'/namuna-sayt';fs.mkdirSync(P);const sh=c=>execSync(c,{cwd:P,encoding:'utf8'});
sh('git init -qb main && git config user.email t@t && git config user.name t && echo a>a.txt && git add -A && git commit -qm x');fs.mkdirSync('/tmp/shots',{recursive:true});
const env={...process.env,HOME:T,XDG_CONFIG_HOME:T+'/c',AB_CLAUDE:__dirname+'/fakeclaude',AB_LOYIHA:P,SEKIN:'600'};delete env.NODE_OPTIONS;
const app=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox','..'],env});const w=await app.firstWindow();const errs=[];w.on('pageerror',e=>errs.push(e.message));w.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const shot=n=>w.screenshot({path:`/tmp/shots/${n}.png`});await w.waitForSelector('#agents button');
await w.waitForTimeout(400);await shot('1-bosh');
await w.fill('#cmd','Aloqa formasini qo‘sh');await w.keyboard.press('Enter');await w.waitForSelector('.ask');await w.waitForTimeout(500);await shot('2-ruxsat');
await w.click('text=Ruxsat berish');await w.waitForSelector('.ask code:has-text("tuzatildi")',{timeout:20000});await w.waitForTimeout(400);await shot('3-tuzatish');await w.click('text=Ruxsat berish');
await w.waitForSelector('button:has-text("Loyihaga birlashtirish"):not([disabled])',{timeout:20000});await w.waitForTimeout(300);await w.click('#files details:last-child summary');await shot('4-tayyor');
await w.click('text=Loyihaga birlashtirish');await w.waitForSelector('#changes .draw');A(fs.existsSync(P+'/src/forma.js'));await w.waitForTimeout(500);
await w.click('#changes >> text=Orqaga qaytarish');await w.waitForTimeout(600);A(!fs.existsSync(P+'/src/forma.js'));
await w.click('text=Doska');await w.fill('input[name=goal]','Saytni tugatish');await w.click('text=Reja tuzish');await w.waitForSelector('text=Qidiruv qo‘sh',{timeout:9000});
await w.click('.task >> text=Boshlash >> nth=0');await w.waitForTimeout(1500);await shot('5-doska');
await w.keyboard.press('Control+k');await w.fill('#q','sozlam');await shot('6-qidirish');await w.keyboard.press('Enter');await w.waitForSelector('text=birinchi@example.com');
await w.click('[data-act=theme]');await w.waitForTimeout(300);await shot('7-sozlamalar');
await w.keyboard.press('Control+2');await w.waitForSelector('.ask');await w.click('#stop');await w.waitForSelector('text=To‘xtadi');
await w.click('#changes >> text=Bekor qilish');await w.click('text=Ha, bekor qilish');await w.waitForTimeout(600);await shot('8-yorug');
console.log('xatolar:',errs);await app.close();})().catch(e=>{console.error(e);process.exit(1)})
