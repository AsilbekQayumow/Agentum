# Oynani haqiqiy Electron'da, soxta agent bilan sinaydi va rasmga oladi
import os,sys,subprocess,time,tempfile,json
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=tempfile.mkdtemp(prefix='a2o-');OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True)
P=T+'/Maktab sayti';os.makedirs(P);H=T+'/home';os.makedirs(H);os.makedirs(H+'/data')
open(P+'/index.html','w').write('<!doctype html><meta name=viewport content="width=device-width"><title>Maktab</title><body style="margin:0;font-family:sans-serif"><header style="background:#123a5a;color:#fff;padding:40px"><h1>Maktab sayti</h1><p>Bu sinov sahifasi</p></header><main style="padding:30px"><button>Ariza</button><p>Matn</p></main>')
E=dict(os.environ,HOME=H);[subprocess.run(c,shell=True,cwd=P,env=E,check=True) for c in ['git init -qb main','git config user.email t@t','git config user.name t','git add -A','git commit -qm x']]
json.dump({'projects':[] and [{'id':'p1','root':os.path.realpath(P),'name':'Maktab sayti','kind':'code','used':1,'at':1,'setup':'','test':'','dev':'','build':''}],'settings':{'lang':sys.argv[2] if len(sys.argv)>2 else 'en','theme':'light'}},open(H+'/data/holat.json','w'))
env=dict(E,AB_HOME=H+'/data',AB_WORK=T+'/ish',AB_CLAUDE=R+'/sinov/claude',AB_SINOV='1',AB_BOX='1')
a=subprocess.Popen([sys.argv[3] if len(sys.argv)>3 else '/tmp/e2/node_modules/electron/dist/electron','--no-sandbox','--remote-debugging-port=9333',R],env=env,stdout=open(OUT+'/log.txt','w'),stderr=subprocess.STDOUT)
err=[];n=[0]
def shot(name):
    n[0]+=1;f=f'{OUT}/{n[0]:02d}-{name}.png';subprocess.run(['ffmpeg','-loglevel','error','-y','-f','x11grab','-video_size','1360x860','-i',os.environ['DISPLAY'],'-frames:v','1',f],check=False)
try:
  with sync_playwright() as p:
    for i in range(60):
        try: b=p.chromium.connect_over_cdp('http://127.0.0.1:9333');break
        except Exception: time.sleep(.5)
    for i in range(40):
        g=next((x for c in b.contexts for x in c.pages if 'index.html' in x.url and 'v2' in x.url),None)
        if g: break
        time.sleep(.3)
    g.on('pageerror',lambda e:err.append(str(e)[:300]));g.on('console',lambda m:err.append(m.text[:300]) if m.type=='error' else 0)
    time.sleep(2.2);shot('boshi')
    pid=g.evaluate("call('pickProject',{dir:%r})"%P);assert pid;time.sleep(1.5)
    g.wait_for_selector('#goal',timeout=9000)
    st=lambda:g.evaluate("S.goals[0].status+' '+(S.goals[0].ask?'ask':'')")
    def until(f,s=40):
        for i in range(s*5):
            if f():return
            time.sleep(.2)
        raise Exception('kutish: '+st())
    g.click('[data-a=page][data-v=home]');time.sleep(.8);shot('uy')
    g.fill('#goal','UZUN ish');g.press('#goal','Enter');time.sleep(.4);shot('reja');until(lambda:g.evaluate("S.goals[0].points.length")>=3);time.sleep(1);shot('uzun');g.click('[data-a=pause]');time.sleep(1);shot('pauza')
    g.click('[data-a=page][data-v=home]');time.sleep(.6);g.fill('#goal','oddiy');g.press('#goal','Enter');until(lambda:st().startswith('ready'));time.sleep(2.2)
    # xatoni ko'rsatish: haqiqiy sahifadagi joy bosiladi
    g.click('[data-a=point]');time.sleep(.5);w=[x for c in b.contexts for x in c.pages if x.url.startswith('http://127.0.0.1')][-1];w.evaluate("document.querySelector('button').click()");time.sleep(.6);assert g.evaluate("U.point&&U.point.text")=='Ariza';shot('korsatish')
    g.fill('#steer','Tugma kattaroq bo‘lsin');g.press('#steer','Enter');time.sleep(.6);until(lambda:st().startswith('ready'));assert 'Ariza' in json.dumps(g.evaluate("call('log',S.goals[0].id)"));time.sleep(1);shot('tuzatildi')
    g.click('[data-a=page][data-v=home]');time.sleep(.6);g.fill('#goal','SAVOL nima?');g.press('#goal','Enter');until(lambda:st().startswith('answered'));time.sleep(1.2);shot('javob')
    D=T+'/Tarix testlari';os.makedirs(D);open(D+'/reja.md','w').write('# Test kitobi\n\n- **9-sinf** tarix\n- 40 ta savol\n');subprocess.run('git init -qb main && git config user.email t@t && git config user.name t && git add -A && git commit -qm x',shell=True,cwd=D,env=E,check=True)
    g.evaluate("call('pickProject',{dir:%r}).then(i=>{U.newP=i;A.page('home')})"%D);time.sleep(1);g.fill('#goal','kitob');g.press('#goal','Enter');until(lambda:st().startswith('ready'));time.sleep(2.4);shot('hujjat')
    g.click('[data-a=page][data-v=settings]');time.sleep(.5);shot('sozlama');b.contexts[0].new_page
    print('OYNA2 OTDI')
except Exception as e:
    print('XATO',str(e)[:900]);shot('xato')
finally:
    print('xatolar',err[:8]);a.terminate();a.wait(10)
