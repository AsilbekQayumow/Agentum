find('Sign in',180);tap('Email');type_('a@b.uz');tap('Password');type_('parol1234');adb('shell','input','keyevent','66');time.sleep(3)
b0=find('Allow it on',90);code=''.join(re.findall(r'\d',next(q for q,_,_ in nodes() if re.fullmatch(r'\d{3} \d{3}',q))))
g.wait_for_selector('[data-a=pairYes]',timeout=60000);assert code in g.inner_text('body');g.click('[data-a=pairYes]');ok('juftlandi '+code)
find('Maqsad nima',90);find('Qanday natija',30)
for i in range(60):
    if not any('Akkaunt orqali' in q or 'Ulanyapti' in q for q,_,_ in nodes()): break
    time.sleep(1)
ok('to‘g‘ridan-to‘g‘ri kanal' if i<59 else 'KANAL OCHILMADI')

def yoz(m,b='Qanday natija'): tap(b);type_(m);adb('shell','input','keyevent','111') if False else None


tap('Mac',exact=True);tap('Mac’ni boshqarish');find('Mac’ni ochish');tap('Barmoq izi bilan tasdiqlash');find('Barmoq izini sozlang');tap('Davom etish');find('Siz boshqaryapsiz',180);time.sleep(4);g.evaluate("bridge.call('leave')") if False else None
L=lambda:[json.loads(l.split('QOL ')[1]) for l in open(OUT+'/log.txt').read().split('\n') if l.startswith('QOL ')]
adb('shell','input','swipe','250','1200','480','1000','1500');time.sleep(3);adb('shell','input','tap','300','1100');time.sleep(3);ps('ekran');subprocess.run(['ffmpeg','-loglevel','error','-y','-f','x11grab','-video_size','1360x860','-i',os.environ['DISPLAY'],'-frames:v','1',OUT+'/mac.png'])
q=L();print('  qol',len(q),q[-3:]);assert any(x['k']=='click' for x in q);ok('kursor va bosish')
import threading;time.sleep(5);assert any('Siz boshqaryapsiz' in x for x,_,_ in nodes());ok('teginmay turganda uzilmadi')
def net(x): [adb('shell','svc',k,'enable' if x else 'disable') for k in ('wifi','data')]
for sek in (4,14):
    net(0);time.sleep(sek);ps('uzildi%d'%sek);assert not any('Again' in x or 'Qayta ulan' == x for x,_,_ in nodes()),'seans yopildi';t1=time.time();net(1)
    for i in range(80):
        n0=len(L());adb('shell','input','tap','300','1100');time.sleep(1.2)
        if len(L())>n0: break
    assert i<79;ok('%d s internetsiz: %.0f s da tiklandi'%(sek,time.time()-t1));time.sleep(5)
ps('tiklandi')
g.evaluate("bridge.call('leave')");time.sleep(5);ps('parda');print('  rejim',g.evaluate("S.away.mode"))
