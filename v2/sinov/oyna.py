# Oynani haqiqiy Electron'da, soxta agent bilan sinaydi va rasmga oladi
import os,sys,subprocess,time,tempfile,json
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=tempfile.mkdtemp(prefix='a2o-');OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True)
P=T+'/Maktab sayti';os.makedirs(P);H=T+'/home';os.makedirs(H);os.makedirs(H+'/data')
open(P+'/index.html','w').write('<!doctype html><meta name=viewport content="width=device-width"><title>Maktab</title><body style="margin:0;font-family:sans-serif"><header style="background:#123a5a;color:#fff;padding:40px"><h1>Maktab sayti</h1><p>Bu sinov sahifasi</p></header><main style="padding:30px"><button>Ariza</button><p>Matn</p></main>')
E=dict(os.environ,HOME=H);[subprocess.run(c,shell=True,cwd=P,env=E,check=True) for c in ['git init -qb main','git config user.email t@t','git config user.name t','git add -A','git commit -qm x']]
json.dump({'projects':[{'id':'p1','root':os.path.realpath(P),'name':'Maktab sayti','kind':'code','used':1,'at':1,'setup':'','test':'','dev':'','build':''}],'settings':{'lang':sys.argv[2] if len(sys.argv)>2 else 'en','theme':'light'}},open(H+'/data/holat.json','w'))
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
    g.wait_for_selector('#goal',timeout=15000);time.sleep(1.2);shot('home')
    def start(t): g.fill('#goal',t);g.press('#goal','Enter');g.wait_for_selector('.run:not([inert])')
    st=lambda:g.evaluate("S.goals[0].status+' '+(S.goals[0].ask?'ask':'')")
    def until(f,s=40):
        for i in range(s*5):
            if f():return
            time.sleep(.2)
        raise Exception('kutish: '+st())
    start('KATTA SEKIN ish');time.sleep(.5);shot('otish');time.sleep(1.2);shot('ish');until(lambda:g.evaluate("S.goals[0].points.length")>=1);time.sleep(1);shot('ish2')
    until(lambda:st().startswith('ready'));time.sleep(2);shot('tayyor')
    g.click('[data-a=tab][data-v=changes]');time.sleep(1.2);shot('ozgarish');g.click('[data-a=tab][data-v=proof]');time.sleep(.4);shot('isbot');g.click('[data-a=tab][data-v=activity]');time.sleep(1);shot('jarayon');g.click('[data-a=tab][data-v=live]');time.sleep(.8)
    g.evaluate("(()=>{const x=document.querySelector('#tm');x.value=0;x.dispatchEvent(new Event('input',{bubbles:true}))})()");time.sleep(1.5);shot('vaqt');g.click('[data-a=now]');time.sleep(.8)
    g.click('[data-a=phone][data-v="1"]');time.sleep(.8);shot('telefon');g.click('[data-a=phone][data-v=""]')
    g.click('.fn >> nth=0');time.sleep(.6);shot('vazifa');g.keyboard.press('Escape')
    g.click('[data-a=accept]');time.sleep(.75);shot('qabul');time.sleep(1.8);shot('uy2')
    assert os.path.exists(P+'/c1.txt');assert g.evaluate("S.goals[0].status")=='accepted'
    start('QIZIL ish');until(lambda:'ask' in st());time.sleep(1.4);shot('ruxsat');g.click('[data-a=permit][data-v=deny]');until(lambda:st().startswith('ready'))
    g.click('[data-a=page][data-v=home]');time.sleep(.9);start('SORA ish');until(lambda:'ask' in st());time.sleep(1.4);shot('savol');g.click('.opt >> nth=0');until(lambda:st().startswith('ready'))
    g.click('[data-a=project]');time.sleep(.6);shot('loyiha')
    for s in ['preview','files','terminal','setup']:
        g.click(f'[data-a=sub][data-v={s}]');time.sleep(1.5)
        if s=='terminal': g.fill('#cmd','ls');g.press('#cmd','Enter');time.sleep(1);assert 'index.html' in g.inner_text('#term')
        shot('l-'+s)
    g.click('[data-a=page][data-v=library]');time.sleep(.6);shot('kutubxona');g.click('.role .sw >> nth=0');time.sleep(.4);assert g.evaluate('S.settings.off.length')==1;g.click('[data-a=lib][data-v=memory]');g.fill('#mem','Faqat ko‘k rang');g.press('#mem','Enter');time.sleep(.5);assert g.evaluate('S.memory.length')>=1;shot('xotira')
    g.click('[data-a=page][data-v=settings]');time.sleep(.6);shot('sozlama')
    for s in ['accounts','work','permissions']: g.click(f'[data-a=set][data-v={s}]');time.sleep(.4);shot('s-'+s)
    g.click('[data-a=set][data-v=general]');g.select_option('[data-a="opt:theme"]','dark');time.sleep(.5);g.click('[data-a=page][data-v=home]');time.sleep(1.4);shot('tun');g.click('.home [data-a=goal] >> nth=0');time.sleep(2);shot('tun2')
    print('OYNA OTDI')
except Exception as e:
    print('XATO',str(e)[:900]);shot('xato')
finally:
    print('xatolar',err[:8]);a.terminate();a.wait(10)
