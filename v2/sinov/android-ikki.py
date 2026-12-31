adb('shell','appops','set','uz.agentum.ikki','REQUEST_INSTALL_PACKAGES','allow');time.sleep(2);adb('shell','am','start','-n','uz.agentum.ikki/.Oyna');time.sleep(5)
find('Sign in',180);tap('Email');type_('a@b.uz');tap('Password');type_('parol1234');adb('shell','input','keyevent','66');time.sleep(3)
b0=find('Allow it on',90);code=''.join(re.findall(r'\d',next(q for q,_,_ in nodes() if re.fullmatch(r'\d{3} \d{3}',q))))
g.wait_for_selector('[data-a=pairYes]',timeout=60000);assert code in g.inner_text('body');g.click('[data-a=pairYes]');ok('juftlandi '+code)
find('Maqsad nima',90);find('Qanday natija',30)
for i in range(60):
    if not any('Akkaunt orqali' in q or 'Ulanyapti' in q for q,_,_ in nodes()): break
    time.sleep(1)
ok('to‘g‘ridan-to‘g‘ri kanal' if i<59 else 'KANAL OCHILMADI')

def yoz(m,b='Qanday natija'): tap(b);type_(m);adb('shell','input','keyevent','111') if False else None

tap('Loyihalar',exact=True);tap('Loyiha qo‘shish');tap('Mac’dagi papkani tanlash');tap('Hujjatlar');back();back()
tap('Mac',exact=True);tap('Ketdim',exact=True);back();tap('Shu telefon');tap('Tungi' if any(q=='Tungi' for q,_,_ in nodes()) else 'Qora');time.sleep(3);back()
tap('Mac’ni boshqarish');find('Mac’ni ochish');tap('Barmoq izi bilan tasdiqlash');find('Barmoq izini sozlang');tap('Davom etish');find('Siz boshqaryapsiz',150);time.sleep(6);ps('ekran');adb('shell','input','swipe','250','1200','480','1000','1500');time.sleep(3);adb('shell','input','tap','300','1100');time.sleep(3);ps('ekran2');q=[l for l in open(OUT+'/log.txt').read().split('\n') if 'QOL' in l];print('  qol',len(q),q[:2],q[-2:]);assert len(q)>=2;ok('kursor va bosish Mac’ga yetdi')
tap('Tugatish',exact=True);find('Boshqaruv tugadi');back();tap('Bosh sahifa',exact=True);ps('tungi-uy');tap('Mac',exact=True)
import urllib.request as W;W.urlopen('http://127.0.0.1:8900/hits').read();subprocess.run(['node',R+'/chiqar-apk.js','/tmp/a221.apk','2.2.1','/home/claude/kalit/agentum-2-kalit.pem','/home/claude/chiq/kanal','Sinov'],check=True)
tap('Yangilanish',exact=True);tap('Tekshirish',exact=True);find('2.2.1 versiya chiqdi',90);ps('yangi');print('  ',[q for q,_,_ in nodes() if 'yuklanadi' in q]);tap('Yangilash',exact=True);time.sleep(20);h=json.loads(W.urlopen('http://127.0.0.1:8900/hits').read());sz=sum(os.path.getsize('/home/claude/chiq/kanal/'+x) for x in h if x.startswith('f/'));print('  yuklandi',len([x for x in h if x.startswith('f/')]),'bo‘lak',sz//1000,'KB,',os.path.getsize('/tmp/a221.apk')//1000,'KB dan')
b0=next((b for b in ('Update','UPDATE','INSTALL','Install','YANGILASH','O‘RNATISH') if any(q==b for q,_,_ in nodes())),None);ps('ornatish');tap(b0,exact=True) if b0 else None;time.sleep(25);v=re.search(r'versionName=(\S+)',adb('shell','dumpsys','package','uz.agentum.ikki').decode()).group(1);print('  versiya',v);assert v=='2.2.1';ok('ilova o‘zini yangiladi')
