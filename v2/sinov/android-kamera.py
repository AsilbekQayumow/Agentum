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
tap('Kamera',exact=True);tap('Barmoq izi bilan tasdiqlash');find('Barmoq izini sozlang');tap('Davom etish');find('Jonli',150);time.sleep(5);ps('kamera');assert M()['cam'];tap('Suratga olish');find('Surat galereyada',30);tap('Ovoz',exact=True);find('Ovoz yoniq',30);tap('Yozish',exact=True);time.sleep(6);ps('yozish');tap('To‘xtatish',exact=True);find('Galereyaga saqlandi',90);ps('video');back();tap('Tugatish');till(lambda:not M()['cam']);ok('kamera: surat, ovoz, video')
back();tap('Mac’ni boshqarish');tap('Barmoq izi bilan tasdiqlash');find('Siz boshqaryapsiz',150);tap('Kamera',exact=True);time.sleep(9);ps('ikkisi');tap('Umumiy bufer');ps('buferm');back();g.evaluate("bridge.call('restNow')");find('Mac qulflangan',60);ps('qulf');ok('ekran, kamera va qulf')
