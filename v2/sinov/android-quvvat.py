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
tap('Mac',exact=True);find('Ilovalar');ps('mac');tap('Uxlatish',exact=True);till(lambda:M()['rest']>0);find('Uyg‘otish');ps('uyqu');tap('Uyg‘otish',exact=True);till(lambda:M()['rest']==0);ok('uxlatish va uyg‘otish')
tap('Hamma ish tugagach');ps('tugagach');tapl('Uxlatish');till(lambda:M()['then']=='rest');tap('Hamma ish tugagach');tap('Hech narsa');ok('ish tugagach')
tap('Fayllar',exact=True);find('Barmoq izini sozlang',60);tap('Davom etish');find('Hujjatlar',90);ps('fayllar');tap('Hujjatlar',exact=True);tap('referat.txt',60);find('Yuklanmalarga',60);ps('saqlandi');back();back();back();ok('fayl olindi')
tap('Ilovalar',exact=True);find('Safari',90);ps('ilovalar');tap('Safari');find('Mac’da ochildi');back();back();ok('ilova')
tap('O‘chirish',exact=True);ps('ochirish');tapl('O‘chirish');till(lambda:M().get('pend') is not None);ps('sanoq');g.evaluate("bridge.call('stopPower')");till(lambda:M().get('pend') is None);ok('o‘chirish va bekor qilish')
tap('Bufer',exact=True);ps('bufer');tap('Mac’dan telefonga');time.sleep(4);back() if any('Umumiy bufer' in q for q,_,_ in nodes()) else None;ok('bufer')
