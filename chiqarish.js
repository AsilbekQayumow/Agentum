// Yangi versiyani imzolash: node chiqarish.js <Agentum-Mac.zip> <maxfiy-kalit.pem>  ->  yonida agentum.json paydo bo'ladi
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const { signed, verify } = require('./yangilash');
const [zip, key] = process.argv.slice(2); if (!zip || !key) { console.error('Ishlatish: node chiqarish.js Agentum-Mac.zip maxfiy-kalit.pem'); process.exit(1); }
const info = { version: require('./package.json').version, sha256: crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex') };
info.sig = crypto.sign(null, signed(info), fs.readFileSync(key, 'utf8')).toString('base64'); if (!verify(info)) throw new Error('Kalit bu ilovaniki emas.');
fs.writeFileSync(path.join(path.dirname(path.resolve(zip)), 'agentum.json'), JSON.stringify(info, null, 2)); console.log(`Imzolandi: ${info.version}`);
