// Soxta Anthropic API: haqiqiy Claude Code dasturini tarmoqsiz haydaydi
const http=require('http');let n=0;const st={rev:0};
module.exports=(st2={})=>new Promise(ok=>{const s=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{
 if(!q.url.startsWith('/v1/messages')){if(process.env.V)console.log('404',q.method,q.url);r.writeHead(404,{'content-type':'application/json'});return r.end('{"type":"error","error":{"type":"not_found_error","message":"Not found"}}')}
 if(q.url.includes('count')){r.writeHead(200,{'content-type':'application/json'});return r.end('{"input_tokens":1}')}
 const m=JSON.parse(b);const sys=JSON.stringify(m.system||'');const last=m.messages[m.messages.length-1];const all=JSON.stringify(m.messages);
 const isRes=JSON.stringify(last.content).includes('tool_result');const cnt=(all.match(/"type":"tool_use"/g)||[]).length;
 let c={type:'text',text:'ok'};
 const cwd=(all+sys).match(/working directory: ([^\\"\s]+)/i)?.[1]||'.';
 if(sys.includes('Sen tekshiruvchisan')){ if(all.includes('Maqsad:'))c.text='[{"agent":"a","title":"Qidiruv qo‘sh"},{"agent":"b","title":"Ranglarni yangila"}]';
   else {st.rev++;c.text=st.rev===1?'Telefon raqami tekshirilmayapti.\nXULOSA: TUZATISH':'Hammasi joyida.\nXULOSA: TAYYOR'} }
 else if(sys.includes('Sen dasturchisan')||sys.includes('Sen dizaynersan')){
   const f=sys.includes('dizaynersan')?'uslub.css':'forma.js';
   if(all.includes('SAVOL'))c.text='Bu javob.';
   else if(!isRes&&cnt===0)c={type:'tool_use',name:'Write',input:{file_path:cwd+'/'+f,content:'const forma = 1;\n'}};
   else if(cnt===1&&isRes)c={type:'tool_use',name:'Bash',input:{command:'echo sinov > natija.txt',description:'x'}};
   else if(!isRes)c={type:'tool_use',name:'Bash',input:{command:'echo tuzatildi >> natija.txt',description:'x'}};
   else c.text='Forma tayyor. Kiritilgan ma’lumot tekshiriladi.';
 }
 r.writeHead(200,{'content-type':'text/event-stream'});const e=(t,d)=>r.write(`event: ${t}\ndata: ${JSON.stringify({type:t,...d})}\n\n`);
 e('message_start',{message:{id:'m'+ ++n,type:'message',role:'assistant',model:m.model,content:[],stop_reason:null,usage:{input_tokens:1,output_tokens:1}}});
 if(c.type==='text'){e('content_block_start',{index:0,content_block:{type:'text',text:''}});e('content_block_delta',{index:0,delta:{type:'text_delta',text:c.text}})}
 else{e('content_block_start',{index:0,content_block:{type:'tool_use',id:'toolu_'+n,name:c.name,input:{}}});e('content_block_delta',{index:0,delta:{type:'input_json_delta',partial_json:JSON.stringify(c.input)}})}
 e('content_block_stop',{index:0});e('message_delta',{delta:{stop_reason:c.type==='text'?'end_turn':'tool_use'},usage:{output_tokens:1}});e('message_stop',{});r.end();
})});s.listen(0,'127.0.0.1',()=>ok({url:'http://127.0.0.1:'+s.address().port,close:()=>s.close()}))});
