# Oynani haqiqiy Electron'da, soxta agent bilan sinaydi va rasmga oladi
import os,sys,subprocess,time,tempfile,json
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=tempfile.mkdtemp(prefix='a2o-');APP='/home/claude/chiq/app';OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True)
P=T+'/Maktab sayti';os.makedirs(P);H=T+'/home';os.makedirs(H);os.makedirs(H+'/data')
open(P+'/index.html','w').write('<!doctype html><meta name=viewport content="width=device-width"><title>Maktab</title><body style="margin:0;font-family:sans-serif"><header style="background:#123a5a;color:#fff;padding:40px"><h1>Maktab sayti</h1><p>Bu sinov sahifasi</p></header><main style="padding:30px"><button>Ariza</button><p>Matn</p></main>')
E=dict(os.environ,HOME=H);[subprocess.run(c,shell=True,cwd=P,env=E,check=True) for c in ['git init -qb main','git config user.email t@t','git config user.name t','git add -A','git commit -qm x']]
json.dump({'projects':[{'id':'p1','root':os.path.realpath(P),'name':'Maktab sayti','kind':'code','used':1,'at':1,'setup':'','test':'','dev':'','build':''}],'settings':{'lang':sys.argv[2] if len(sys.argv)>2 else 'en','theme':'light'}},open(H+'/data/holat.json','w'))
env=dict(E,AB_HOME=H+'/data',AB_WORK=T+'/ish',AB_CLAUDE=R+'/sinov/claude',AB_SINOV='1',AB_BOX='1',AB_KANAL='http://127.0.0.1:8899')
RUN=lambda: subprocess.Popen([sys.argv[3] if len(sys.argv)>3 else '/tmp/e2/node_modules/electron/dist/electron','--no-sandbox','--remote-debugging-port=9333',APP],env=env,stdout=open(OUT+'/log.txt','a'),stderr=subprocess.STDOUT)
a=RUN()
err=[];n=[0]
def shot(name):
    n[0]+=1;f=f'{OUT}/{n[0]:02d}-{name}.png';subprocess.run(['ffmpeg','-loglevel','error','-y','-f','x11grab','-video_size','1360x860','-i',os.environ['DISPLAY'],'-frames:v','1',f],check=False)
try:
  with sync_playwright() as p:
    for i in range(60):
        try: b=p.chromium.connect_over_cdp('http://127.0.0.1:9333');break
        except Exception: time.sleep(.5)
    for i in range(40):
        g=next((x for c in b.contexts for x in c.pages if 'index.html' in x.url ),None)
        if g: break
        time.sleep(.3)
    g.on('pageerror',lambda e:err.append(str(e)[:300]));g.on('console',lambda m:err.append(m.text[:300]) if m.type=='error' else 0)
    g.wait_for_selector('#goal',timeout=15000);time.sleep(1);assert g.evaluate("S.version")=='2.1.0'
    g.fill('#goal','UZUN ish');g.press('#goal','Enter')
    for i in range(150):
        if g.evaluate("S.goals[0]?.points.length>=2"):break
        time.sleep(.2)
    g.click('[data-v=team]');time.sleep(2.5);shot('team');print('team',g.evaluate("document.querySelector('#team .tmL header p').textContent"))
    g.click('#team [data-view=load]');time.sleep(.8);shot('team-load');g.click('#team [data-view=orbit]')
    v=g.evaluate("bridge.call('team')");q=[x for x in v['value']['plan'] if x['state']=='ochiq' and x.get('moves')];print('berish mumkin',len(q),'ahd skill',v['value']['agents'][0]['skills'])
    if q:
        r=g.evaluate("([a,b,c])=>bridge.call('give',a,b,c)",[*q[-1]['id'].split('/'),q[-1]['moves'][0]['agent']]);print('give',r)
    g.click('[data-v=leave]');time.sleep(.8);shot('ketdim')
    g.click('[data-v=settings]');g.click('[data-a=set][data-v=phone]');time.sleep(.5);shot('telefon')
    g.click('[data-a=set][data-v=updates]');time.sleep(.4)
    if g.query_selector('[data-a=updCheck]'):g.click('[data-a=updCheck]')
    for i in range(50):
        if g.evaluate("S.upd.state")=='found':break
        time.sleep(.2)
    time.sleep(.4);shot('yangi');print(g.evaluate("JSON.stringify(S.upd)"));g.click('section [data-a=updGet]')
    for i in range(50):
        if g.evaluate("S.upd.state") in('ready','error'):break
        time.sleep(.2)
    time.sleep(.4);shot('tayyor');print(g.evaluate("S.upd.state+' '+(S.upd.error||'')"));time.sleep(4)
  a.terminate();a.wait(15);time.sleep(1);a=RUN()
  with sync_playwright() as p:
    for i in range(60):
        try: b=p.chromium.connect_over_cdp('http://127.0.0.1:9333');break
        except Exception: time.sleep(.5)
    for i in range(40):
        g=next((x for c in b.contexts for x in c.pages if 'index.html' in x.url),None)
        if g: break
        time.sleep(.3)
    g.wait_for_selector('.side',timeout=15000);time.sleep(9);print('versiya',g.evaluate("S.version"),g.url[-60:],'maqsad saqlandi',g.evaluate("S.goals.length"),open(H+'/data/versiyalar/holat.json').read());shot('keyin')
    g.click('[data-v=leave]');time.sleep(.5);g.click('[data-a=leaveNow]');time.sleep(2.5);shot('parda');print('rejim',g.evaluate("S.away.mode"))
    print('OYNA 2.1 OTDI')
except Exception as e:
    print('XATO',str(e)[:900]);shot('xato')
finally:
    print('xatolar',err[:8]);a.terminate();a.wait(10)
