// Yig'ish: node yig.js <versiya> <chiqish> [kalit.pem] -> ilova/ (Mac), kanal/. Android: android/ papkasi va chiqar-apk.js
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const { release } = require('./chiqar'); const [v, out, key, notes = ''] = process.argv.slice(2), R = __dirname, A = path.join(R, '..');
const cp = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.cpSync(from, to, { recursive: true }); }, il = path.join(out, 'ilova'); fs.rmSync(il, { recursive: true, force: true });
const SKIP = new Set(['boot.js', 'chiqar.js', 'yig.js', 'qr.js', 'chiqar-apk.js']); for (const f of fs.readdirSync(R)) if ((/\.(js|css|html)$/.test(f) && !SKIP.has(f)) || f === 'hisob.json') cp(path.join(R, f), path.join(il, f)); cp(path.join(R, 'img'), path.join(il, 'img')); cp(path.join(R, 'koffi'), path.join(il, 'koffi')); cp(path.join(A, 'agentlar'), path.join(il, 'agentlar'));
for (const d of [il]) fs.writeFileSync(path.join(d, 'versiya.json'), JSON.stringify({ v }));
if (key) { const pem = fs.readFileSync(key, 'utf8'), kan = path.join(out, 'kanal'), pub = crypto.createPublicKey(pem);
  console.log('mac', release({ kind: 'mac', dir: il, v, pem, out: kan, notes })); fs.writeFileSync(path.join(out, 'kanal-kalit.pem'), pub.export({ format: 'pem', type: 'spki' })); }
