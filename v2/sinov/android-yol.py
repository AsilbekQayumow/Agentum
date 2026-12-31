find('Sign in',180);tap('Email');type_('a@b.uz');tap('Password');type_('parol1234');adb('shell','input','keyevent','66');time.sleep(3)
b0=find('Allow it on',90);code=''.join(re.findall(r'\d',next(q for q,_,_ in nodes() if re.fullmatch(r'\d{3} \d{3}',q))))
g.wait_for_selector('[data-a=pairYes]',timeout=60000);assert code in g.inner_text('body');g.click('[data-a=pairYes]');ok('juftlandi '+code)
find('Maqsad nima',90);find('Qanday natija',30)
for i in range(60):
    if not any('Akkaunt orqali' in q or 'Ulanyapti' in q for q,_,_ in nodes()): break
    time.sleep(1)
ok('to‘g‘ridan-to‘g‘ri kanal' if i<59 else 'KANAL OCHILMADI')

def yoz(m,b='Qanday natija'): tap(b);type_(m);adb('shell','input','keyevent','111') if False else None
yoz('KATTA ish');tap('Boshlash',exact=True);find('Katta ish',150);ps('reja')
find('Siz uchun tayyor',120);ps('tayyor');ok('natija telefonda')
tap('Ko‘rinish',exact=True);find('Bu sinov sahifasi',150);ps('sahifa');ok('loyiha sahifasi telefonda ochildi')
tap('O‘zgardi',exact=True);find('a1.txt',120);tap('a1.txt');ps('ozgarish')
tap('Hozir',exact=True);tap('Qabul qilish',exact=True);find('Maqsad nima',150);ps('qabul');ok('qabul qilindi')
yoz('QIZIL push');tap('Boshlash',exact=True);find('Barmoq izi bilan ruxsat berish',120);ps('qizil');tap('Barmoq izi bilan ruxsat berish');find('Barmoq izini sozlang',120);ps('barmoq');tap('Davom ettirish' if any(q=='Davom ettirish' for q,_,_ in nodes()) else 'Davom etish');find('Barmoq izi bilan ruxsat berish',120);time.sleep(4);tap('Barmoq izi bilan ruxsat berish');find('Siz uchun tayyor',120);ok('qizil ruxsat barmoq izi bilan')
back();tap('Loyihalar',exact=True);tap('Maktab sayti');ps('loyiha');tap('Fayllar',exact=True);tap('README.md');find('birinchi',120);ps('fayl');back()
tap('Terminal',exact=True);tap('Buyruq',exact=True);type_('ls');adb('shell','input','keyevent','66');find('uslub.css',150);ps('terminal');ok('terminal');back();back() if any(q=='Terminal' for q,_,_ in nodes()) else None
tap('Jamoa',exact=True);time.sleep(3);ps('jamoa');tap('Yuklama',exact=True);ps('yuklama');tap('Kutubxona',exact=True);ps('kutubxona');tap('Dizayner');ps('rol');back()
tap('Mac',exact=True);ps('mac');tap('Mac’ni boshqarish');find('Mac’ni ochish',90);ps('ochish');tap('Barmoq izi bilan tasdiqlash');find('Siz boshqaryapsiz',90);time.sleep(6);ps('ekran');adb('shell','input','swipe','200','1100','420','1000','300');time.sleep(2);ps('ekran2');print('  rejim',g.evaluate("S.away.mode"));ok('Mac ekrani');tap('Tugatish',exact=True);back()
adb('shell','appops','set','uz.agentum.ikki','REQUEST_INSTALL_PACKAGES','allow');import urllib.request as W;W.urlopen('http://127.0.0.1:8900/hits').read();subprocess.run(['node',R+'/chiqar-apk.js','/tmp/a221.apk','2.2.1','/home/claude/kalit/agentum-2-kalit.pem','/home/claude/chiq/kanal','Sinov'],check=True)
tap('Yangilanish',exact=True);tap('Tekshirish',exact=True);find('2.2.1 versiya chiqdi',90);ps('yangi');print('  ',[q for q,_,_ in nodes() if 'yuklanadi' in q]);tap('Yangilash',exact=True);time.sleep(20);h=json.loads(W.urlopen('http://127.0.0.1:8900/hits').read());sz=sum(os.path.getsize('/home/claude/chiq/kanal/'+x) for x in h if x.startswith('f/'));print('  yuklandi',len([x for x in h if x.startswith('f/')]),'bo‘lak',sz//1000,'KB,',os.path.getsize('/tmp/a221.apk')//1000,'KB dan')
b0=next((b for b in ('Update','UPDATE','INSTALL','Install','YANGILASH','O‘RNATISH') if any(q==b for q,_,_ in nodes())),None);ps('ornatish');tap(b0,exact=True) if b0 else None;time.sleep(25);v=re.search(r'versionName=(\S+)',adb('shell','dumpsys','package','uz.agentum.ikki').decode()).group(1);print('  versiya',v);assert v=='2.2.1';ok('ilova o‘zini yangiladi')
