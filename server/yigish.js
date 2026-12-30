// Telefon ilovasining internetdagi nusxasini yig'adi: node yigish.js  ->  public/app
const fs = require('fs'), path = require('path'); const R = path.join(__dirname, '..'), P = path.join(__dirname, 'public'), O = path.join(P, 'app');
const cfg = JSON.parse(fs.readFileSync(path.join(R, 'hisob.json'), 'utf8')), V = JSON.parse(fs.readFileSync(path.join(R, 'package.json'), 'utf8')).version, SDK = '12.6.0';
fs.rmSync(O, { recursive: true, force: true }); fs.mkdirSync(O, { recursive: true });
for (const [f, t] of [['telefon/tel.js'], ['telefon/tel.css'], ['telefon/bulut.js'], ['telefon/sw.js'], ['telefon/icon.png'], ['telefon/icon-192.png'], ['i18n.js'], ['ikonka.js'], ['img/body.png'], ['img/star.png']]) fs.copyFileSync(path.join(R, f), path.join(O, t || path.basename(f)));
const web = { apiKey: cfg.apiKey, projectId: cfg.projectId, telegram: cfg.telegramId || 0, worker: cfg.telegram || '' };
fs.writeFileSync(path.join(P, 'sozlama.js'), `window.AGENTUM = ${JSON.stringify(web)};\n`); fs.writeFileSync(path.join(O, 'versiya.json'), JSON.stringify({ v: V }));
fs.copyFileSync(path.join(R, 'telefon/icon.png'), path.join(P, 'icon.png'));
fs.writeFileSync(path.join(O, 'manifest.json'), JSON.stringify({ id: '/app/', name: 'Agentum', short_name: 'Agentum', start_url: '/app/', scope: '/app/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', icons: [192, 512].flatMap((n) => ['any', 'maskable'].map((purpose) => ({ src: n === 512 ? 'icon.png' : 'icon-192.png', sizes: `${n}x${n}`, type: 'image/png', purpose }))) }));
let h = fs.readFileSync(path.join(R, 'telefon/index.html'), 'utf8').replace(/(href|src)="\//g, '$1="');
h = h.replace('<script src="tel.js">', ['app', 'auth', 'firestore'].map((x) => `<script src="/__/firebase/${SDK}/firebase-${x}-compat.js"></script>`).join('\n') + '\n<script src="/sozlama.js"></script>\n<script src="bulut.js"></script>\n<script src="tel.js">').replace('<html lang="en">', `<html lang="en" data-v="${V}">`);
fs.writeFileSync(path.join(O, 'index.html'), h); console.log(`Telefon ilovasi ${V}: ${fs.readdirSync(O).length} fayl`);
