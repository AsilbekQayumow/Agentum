# Haqiqiy Mac ilovasi (Electron) + haqiqiy Android ilova (emulyator) + soxta akkaunt serveri: boshidan oxirigacha
import os,sys,subprocess,time,re,json,tempfile
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright
ADB='/home/claude/sdk/platform-tools/adb';OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True);R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=tempfile.mkdtemp(prefix='a2a-')
P=T+'/home/Maktab sayti';H=T+'/home';os.makedirs(P);os.makedirs(H+'/data');os.makedirs(H+'/Hujjatlar/Eski loyiha');[os.makedirs(T+'/ilovalar/'+x+'.app') for x in ('Safari','Notes','Calendar','Music','Keynote')];open(H+'/Hujjatlar/referat.txt','w').write('salom '*200)
open(P+'/index.html','w').write('<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name=viewport content="width=device-width"><title>Maktab</title><link rel="stylesheet" href="uslub.css"></head><body><header><h1>Maktab sayti</h1><p>Bu sinov sahifasi</p></header><main><button>Ariza</button><p>Matn</p></main></body></html>')
open(P+'/uslub.css','w').write('body{margin:0;font-family:sans-serif}header{background:#123a5a;color:#fff;padding:40px}main{padding:30px}');open(P+'/README.md','w').write('# Maktab sayti\n\n- birinchi\n- **ikkinchi**\n')
E=dict(os.environ,HOME=H);[subprocess.run(c,shell=True,cwd=P,env=E,check=True) for c in ['git init -qb main','git config user.email t@t','git config user.name t','git add -A','git commit -qm x']]
json.dump({'projects':[{'id':'p1','root':os.path.realpath(P),'name':'Maktab sayti','kind':'code','used':1,'at':1,'setup':'','test':'ls -la','dev':'','build':''}],'settings':{'lang':'uz','theme':'light'}},open(H+'/data/holat.json','w'))
env=dict(E,AB_HOME=H+'/data',AB_UY=H,AB_WORK=T+'/ish',AB_CLAUDE=R+'/sinov/claude',AB_SINOV='1',AB_ILOVA=T+'/ilovalar',AB_BOX='1',AB_KANAL='http://localhost:8900/kanal',AB_SERVER='http://127.0.0.1:8900')
a=subprocess.Popen(['/tmp/e2/node_modules/electron/dist/electron','--no-sandbox','--remote-debugging-port=9333','--disable-features=WebRtcHideLocalIpsWithMdns','--use-fake-device-for-media-stream',os.environ.get('APP','/home/claude/chiq/app')],env=env,stdout=open(OUT+'/log.txt','w'),stderr=subprocess.STDOUT)
n=[0]
def adb(*x,**k): return subprocess.run([ADB,*x],capture_output=True,timeout=k.get('t',240)).stdout
def ps(name): n[0]+=1;open(f'{OUT}/{n[0]:02d}-{name}.png','wb').write(adb('exec-out','screencap','-p'));print('  rasm',n[0],name,flush=True)
def dump():
    for i in range(6):
        o=adb('exec-out','uiautomator','dump','/dev/tty').decode('utf8','ignore');i=o.find('<?xml')
        if i>=0:
            try: return ET.fromstring(o[i:o.rfind('>')+1])
            except Exception: pass
        time.sleep(1)
    return None
def nodes():
    d=dump()
    w=[] if d is None else [x for x in d.iter('node') if x.get('text')=='Wait']
    if w: b=[int(v) for v in re.findall(r'\d+',w[0].get('bounds'))];adb('shell','input','tap',str((b[0]+b[2])//2),str((b[1]+b[3])//2));time.sleep(3);d=dump()
    return [] if d is None else [(x.get('text') or x.get('content-desc') or '',[int(v) for v in re.findall(r'\d+',x.get('bounds'))],x) for x in d.iter('node')]
def find(t,s=120,exact=False):
    e=time.time()+s
    while time.time()<e:
        for q,b,x in nodes():
            if (q==t if exact else t in q): return b
        time.sleep(.5)
    ps('topilmadi');raise Exception('topilmadi: '+t+' | '+' / '.join(q for q,_,_ in nodes() if q)[:700])
def tap(t,s=60,exact=False,dy=0): b=find(t,s,exact);adb('shell','input','tap',str((b[0]+b[2])//2),str((b[1]+b[3])//2+dy));time.sleep(2.5)
def type_(s): adb('shell','input','text',s.replace(' ','%s'));time.sleep(.8)
def back(): adb('shell','input','keyevent','4');time.sleep(1.2)
def ok(x): print('ok',x,flush=True)
try:
  with sync_playwright() as p:
    for i in range(60):
        try: b=p.chromium.connect_over_cdp('http://127.0.0.1:9333');break
        except Exception: time.sleep(.5)
    for i in range(60):
        g=next((x for c in b.contexts for x in c.pages if 'index.html' in x.url),None)
        if g: break
        time.sleep(.3)
    g.wait_for_selector('#goal',timeout=15000);g.evaluate("bridge.call('account','in',{email:'a@b.uz',password:'parol1234'})");time.sleep(1);g.evaluate("bridge.call('cloud','on')")
    adb('shell','pm','clear','uz.agentum.ikki');adb('shell','am','start','-n','uz.agentum.ikki/.Oyna');exec(open(os.path.join(R,'sinov/'+(sys.argv[2] if len(sys.argv)>2 else 'android-yol.py'))).read())
    print('ANDROID OTDI')
except Exception as e: import traceback;traceback.print_exc()
finally:
    open(OUT+'/logcat.txt','wb').write(adb('logcat','-d','-v','brief','Agentum:*','AndroidRuntime:E','*:S'));a.terminate();print(open(OUT+'/logcat.txt').read()[-3000:])
