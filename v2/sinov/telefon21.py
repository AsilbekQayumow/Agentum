# Oynani haqiqiy Electron'da, soxta agent bilan sinaydi va rasmga oladi
import os,sys,subprocess,time,tempfile,json
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=tempfile.mkdtemp(prefix='a2o-');APP='/home/claude/chiq/app';OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True)
P=T+'/Maktab sayti';os.makedirs(P);H=T+'/home';os.makedirs(H);os.makedirs(H+'/data')
open(P+'/index.html','w').write('<!doctype html><meta name=viewport content="width=device-width"><title>Maktab</title><body style="margin:0;font-family:sans-serif"><header style="background:#123a5a;color:#fff;padding:40px"><h1>Maktab sayti</h1><p>Bu sinov sahifasi</p></header><main style="padding:30px"><button>Ariza</button><p>Matn</p></main>')
E=dict(os.environ,HOME=H);[subprocess.run(c,shell=True,cwd=P,env=E,check=True) for c in ['git init -qb main','git config user.email t@t','git config user.name t','git add -A','git commit -qm x']]
json.dump({'projects':[{'id':'p1','root':os.path.realpath(P),'name':'Maktab sayti','kind':'code','used':1,'at':1,'setup':'','test':'','dev':'','build':''}],'settings':{'lang':sys.argv[2] if len(sys.argv)>2 else 'en','theme':'light'}},open(H+'/data/holat.json','w'))
env=dict(E,AB_HOME=H+'/data',AB_WORK=T+'/ish',AB_CLAUDE=R+'/sinov/claude',AB_SINOV='1',AB_BOX='1',AB_KANAL='http://localhost:8900/kanal',AB_SERVER='http://127.0.0.1:8900',AB_SAYT='http://localhost:8900')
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
    g.wait_for_selector('#goal',timeout=15000);g.evaluate("bridge.call('account','in',{email:'a@b.uz',password:'parol1234'})");time.sleep(1);g.evaluate("bridge.call('cloud','on')");time.sleep(1)
    c2=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns']);cx=c2.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True,locale='uz-UZ');f=cx.new_page()
    f.on('pageerror',lambda e:err.append('TEL '+str(e)[:300]));f.on('console',lambda m:err.append('TEL '+m.text[:300]) if m.type=='error' else 0)
    cd=cx.new_cdp_session(f);cd.send('WebAuthn.enable');cd.send('WebAuthn.addVirtualAuthenticator',{'options':{'protocol':'ctap2','transport':'internal','hasResidentKey':True,'hasUserVerification':True,'isUserVerified':True}})
    ps=lambda x:(n.__setitem__(0,n[0]+1),f.screenshot(path=f'{OUT}/{n[0]:02d}-tel-{x}.png'))
    f.goto('http://localhost:8900/app/');f.wait_for_selector('form[data-cloud=email]',timeout=20000);ps('kirish')
    f.fill('[name=email]','a@b.uz');f.fill('[name=password]','parol1234');f.click('form[data-cloud=email] .btn');f.wait_for_selector('.big',timeout=60000);ps('raqam')
    code=f.inner_text('.big');g.wait_for_selector('[data-a=pairYes]',timeout=30000);assert code in g.inner_text('main, body');shot('ulash');g.click('[data-a=pairYes]')
    f.wait_for_selector('.cmp textarea',timeout=60000);print('ulandi',code)
    f.fill('.cmp textarea','UZUN ish');f.click('.cmp .go');f.wait_for_selector('li [data-a=goal]',timeout=40000);time.sleep(6);ps('uy')
    if f.query_selector('li [data-a=goal]'):f.click('li [data-a=goal]')
    time.sleep(1);ps('maqsad');f.click('[data-a=back]');time.sleep(.5);f.click('[data-a=team]');time.sleep(2);ps('jamoa');f.click('#tin .pl[data-sel=developer] >> css=:scope > *');time.sleep(.6);ps('agent');f.go_back();time.sleep(.6)
    g.click('[data-v=leave]');time.sleep(.5);g.click('[data-a=leaveNow]');time.sleep(1.5)
    f.click('[data-a=mac]');f.wait_for_selector('.fp');time.sleep(.5);f.click('.fp');time.sleep(1)
    for i in range(100):
        v=f.evaluate("document.querySelector('.ms').dataset.v+'|'+document.querySelector('.gate h2').textContent+'|'+document.querySelector('.gt').textContent+'|'+document.querySelector('.st').textContent")
        if i%10==0:print(' ',v)
        if v.startswith('work'):break
        if i==40:f.click('.fp')
        time.sleep(1)
    time.sleep(3);ps('mac');print('video',f.evaluate("[document.querySelector('video').videoWidth,document.querySelector('video').videoHeight]"),'rejim',g.evaluate("S.away.mode"));shot('parda')
    f.click('[data-a=end]');time.sleep(2);print('tugadi',g.evaluate("S.away.mode"));f.click('.ms [data-a=back]');time.sleep(1)
    f.click('[data-a=more]');time.sleep(.5);ps('sozlama')
    import urllib.request as R
    R.urlopen('http://127.0.0.1:8900/hits').read();print('TEL versiya',f.evaluate("YUKLA.v"));subprocess.run(['node','yig.js','2.1.1','/home/claude/chiq2',"/home/claude/kalit/agentum-2-kalit.pem",'x'],cwd='/tmp/yangi/v2',check=True,stdout=subprocess.DEVNULL);subprocess.run('cp -r /home/claude/chiq2/kanal/. /home/claude/chiq/kanal/',shell=True)
    f.click('[data-a=chk]');f.wait_for_selector('[data-a=upd]',timeout=15000);ps('yangi');print('topildi',f.inner_text('[data-a=upd]').replace(chr(10),' '));f.click('[data-a=upd]');time.sleep(8);print('TEL versiya',f.evaluate("YUKLA.v"),'BELGI',f.evaluate("window.BELGI||''"),json.loads(R.urlopen('http://127.0.0.1:8900/hits').read()),'sinov',f.evaluate("localStorage.getItem('sinov')"));ps('keyin')
    print('TELEFON OTDI')
except Exception as e:
    print('XATO',str(e)[:900]);shot('xato')
finally:
    print('xatolar',err[:8]);a.terminate();a.wait(10)
