// Yangi versiyani kanalga chiqarish: node chiqar.js <mac|telefon> <papka> <versiya> <maxfiy-kalit.pem> <kanal-papkasi> [izoh]
const crypto = require('crypto'), fs = require('fs'), path = require('path'); const { open, sha, NAME } = require('./kanal');
function list(dir, base = dir) { return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.name === '.DS_Store' || e.name === 'royxat.json' ? [] : e.isDirectory() ? list(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name)).split(path.sep).join('/')])); }
function release({ kind, dir, v, pem, out, notes = '', shell = '2.1.0', link = '' }) {
  fs.mkdirSync(path.join(out, 'f'), { recursive: true }); const files = {}; let fresh = 0;
  for (const f of list(dir)) { if (!NAME.test(f)) throw new Error(`Nomi mos emas: ${f}`); const b = fs.readFileSync(path.join(dir, f)), h = sha(b), to = path.join(out, 'f', h); files[f] = [h, b.length]; if (!fs.existsSync(to)) { fs.writeFileSync(to, b); fresh++; } }
  const body = JSON.stringify({ kind, v, at: Date.now(), shell, link, notes, files }), sig = crypto.sign('sha256', Buffer.from(body), { key: pem, dsaEncoding: 'ieee-p1363' }).toString('base64'), raw = JSON.stringify({ body, sig });
  open(raw, crypto.createPublicKey(pem), kind); fs.writeFileSync(path.join(out, `${kind}.json`), raw); fs.writeFileSync(path.join(dir, 'royxat.json'), raw); return { files: Object.keys(files).length, fresh };
}
module.exports = { release };
if (require.main === module) { const [kind, dir, v, key, out, notes] = process.argv.slice(2); if (!out) { console.error('node chiqar.js <mac|telefon> <papka> <versiya> <kalit.pem> <kanal> [izoh]'); process.exit(1); } fs.writeFileSync(path.join(dir, 'versiya.json'), JSON.stringify({ v })); console.log(release({ kind, dir, v, pem: fs.readFileSync(key, 'utf8'), out, notes })); }
