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
back();tap('Loyihalar',exact=True);tap('Maktab sayti');tap('Fayllar',exact=True);tap('README.md');find('birinchi');tap('Shu telefonga saqlash');find('Yuklanmalarga saqlandi');ps('yuklandi');ok('fayl telefonga saqlandi '+adb('shell','ls -la /sdcard/Download/Agentum').decode()[-60:].strip())
back();back();tap('Jamoa',exact=True);time.sleep(3);tap('Vaqt chizig‘i',exact=True);ps('vaqt')
