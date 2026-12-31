# Telefondagi faylni haqiqiy tanlash oynasidan tanlab Mac'ga yuborish va maqsadga biriktirish
find('Sign in',240);tap('Email');type_('a@b.uz');tap('Password');type_('parol1234');adb('shell','input','keyevent','66');time.sleep(3)
b0=find('Allow it on',90);g.wait_for_selector('[data-a=pairYes]',timeout=60000);g.click('[data-a=pairYes]');find('Maqsad nima',90);find('Qanday natija',30)
adb('shell','sh','-c','"echo salom-mac > /sdcard/Download/tanlov.txt; head -c 1500000 /dev/urandom > /sdcard/Download/katta.bin"');adb('shell','content','call','--uri','content://media','--method','scan_volume','--arg','external_primary');time.sleep(3)
for i in range(60):
    if not any('Akkaunt orqali' in q or 'Ulanyapti' in q for q,_,_ in nodes()): break
    time.sleep(1)
def tanla(n,kut=0):
    time.sleep(5+kut);l=adb('logcat','-d','AndroidRuntime:E','*:S').decode();assert 'FATAL' not in l,'YIQILDI: '+[x for x in l.split('\n') if 'Exception' in x][0]
    if not any(n in q for q,_,_ in nodes()): tap('Show roots',60);tap('Downloads',60)
    y=find(n,90,True)[1]
    for i in range(12):
        adb('shell','input','keyevent','20');time.sleep(.6);f=[b for _,b,x in nodes() if x.get('focused')=='true']
        if f and f[0][1]<=y<=f[0][3] and f[0][0]==0: break
    adb('shell','input','keyevent','66');time.sleep(4)
tap('Mac',exact=True);tap('Fayllar',exact=True);find('Barmoq izini sozlang',60);tap('Davom etish');find('Hujjatlar',90);tap('Mac’ga fayl yuborish');tanla('tanlov.txt',100);import glob
def bor(n,s=90):
    for i in range(s):
        l=glob.glob(H+'/**/'+n,recursive=True)
        if l: return l[0]
        time.sleep(1)
    ps('kelmadi');raise Exception('kelmadi '+n)
f=bor('tanlov.txt');assert open(f).read()=='salom-mac\n';ps('yuborildi');ok('yuborildi '+f.replace(H,''))
tap('Hujjatlar',exact=True);tap('Shu papkaga fayl yuborish');tanla('katta.bin');f=bor('Hujjatlar/katta.bin',150);assert os.path.getsize(f)==1500000;ok('katta fayl tanlangan papkada');back();back()
tap('Bosh sahifa',exact=True);tap('Fayl biriktirish',30) if any('Fayl biriktirish' in q for q,_,_ in nodes()) else tap('Fayl',30);tanla('tanlov.txt');find('tanlov.txt',30);ps('biriktirildi');ok('maqsadga biriktirildi')
