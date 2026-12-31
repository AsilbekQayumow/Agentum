find('Sign in',180);tap('Email');type_('a@b.uz');tap('Password');type_('parol1234');adb('shell','input','keyevent','66');time.sleep(3)
b0=find('Allow it on',90);g.wait_for_selector('[data-a=pairYes]',timeout=60000);g.click('[data-a=pairYes]');find('Maqsad nima',90);find('Qanday natija',30)
for i in range(60):
    if not any('Akkaunt orqali' in q or 'Ulanyapti' in q for q,_,_ in nodes()): break
    time.sleep(1)
def tapl(t):
    find(t,60,True);bb=max([b for q,b,_ in nodes() if q==t],key=lambda v:v[1]);adb('shell','input','tap',str((bb[0]+bb[2])//2),str((bb[1]+bb[3])//2));time.sleep(2.5)
M=lambda:json.loads(g.evaluate('JSON.stringify(S.m)'))
def till(f,s=40):
    e=time.time()+s
    while time.time()<e:
        if f(): return True
        time.sleep(.5)
    ps('kutildi');raise Exception('kutildi '+json.dumps(M()))
tap('Mac',exact=True)
tap('Kamera',exact=True);tap('Barmoq izi bilan tasdiqlash');find('Barmoq izini sozlang');tap('Davom etish');till(lambda:M().get('cam'),200)
W,Hh=[int(v) for v in re.findall(r'\d+',adb('shell','wm','size').decode())[-2:]]
def bos(x,y,k=3): adb('shell','input','tap',str(int(W*x)),str(int(Hh*y)));time.sleep(k)
ls=lambda d: adb('shell','ls','-a','/sdcard/'+d+'/Agentum').decode().split('\n')
adb('shell','rm','-rf','/sdcard/Pictures/Agentum','/sdcard/Movies/Agentum');time.sleep(14);ps('kamera');bos(.5,.866,1.2);ps('surat');till(lambda:any('.jpg' in x for x in ls('Pictures')),40);ok('surat galereyada')
bos(.245,.853,4);ps('ovoz');bos(.755,.853,5);bos(.755,.853,3);till(lambda:any(('.mp4' in x or '.webm' in x) and 'pending' not in x for x in ls('Movies')),300);time.sleep(3);ps('video');ok('video galereyada');adb('shell','input','keyevent','4');time.sleep(2);bos(.88,.069,3);till(lambda:not M()['cam'],60);ok('kamera yopildi')
adb('shell','input','keyevent','4');time.sleep(2);tap('Mac’ni boshqarish');tap('Barmoq izi bilan tasdiqlash',120);till(lambda:M()['mode']=='control',120);time.sleep(12);ps('ekran');bos(.73,.069,2);till(lambda:M()['cam'],90);time.sleep(12);ps('ikkisi');g.evaluate("bridge.call('restNow')");time.sleep(8);ps('uyqu')
