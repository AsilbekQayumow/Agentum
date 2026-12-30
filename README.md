# Agentum

Claude Code agentlarini bitta oynadan boshqaradigan Mac ilovasi (Apple Silicon).

- **Jamoa:** 16 ta tayyor agent katalogi, jonli sxema, kengash, maqsaddan reja tuzish.
- **Xavfsiz ish:** har bir agent alohida git nusxasida ishlaydi, ish tekshiruvdan o‘tadi, birlashtirishni siz tasdiqlaysiz.
- **Topshirish:** agent tugata olmagan ishni boshqasi davom ettiradi. Limit tugasa, ish o‘sha akkauntda kutadi.
- **Tungi smena:** batareya, issiqlik, vaqt va ruxsat qoidalari, ertalabki hisobot.
- **Ichki brauzer:** agent sahifani ochib tekshiradi, siz kuzatib turasiz.
- **Telefon:** shu Wi-Fi’dagi telefondan kuzatish va boshqarish.
- **Akkaunt:** chatlar va vazifalar tarixi Agentum akkaunti bilan boshqa Mac’ga ham keladi (ixtiyoriy).
- **Telegram bot:** agentlarga vazifa berish, reja tuzish, ruxsat va birlashtirish. Xavfli ruxsat faqat Mac’da.
- **Yangilanish:** imzolangan versiyalar GitHub Releases orqali.

## Ishga tushirish

Claude Code va git kerak. Claude Code uchun pullik Claude obunasi yoki API hisobi lozim.

```sh
npm install
npm start
```

Yig‘ish: `npx electron-builder --mac dir --arm64`

## Akkaunt serveri (Firebase)

1. Firebase loyihasida Email/Password va Google kirishini, Firestore’ni va Hosting’ni yoqing.
2. `cd server && firebase deploy --only firestore:rules,hosting --project LOYIHA`
3. `hisob.json`ga `apiKey` va `projectId`ni yozing, `google`ni `true` qiling. Bular maxfiy emas: himoya `server/firestore.rules`da.

## Telegram orqali kirish (ixtiyoriy)

1. @BotFather mini ilovasida botingiz → Login Widget. Allowed URLs’ga `https://LOYIHA.web.app` qo‘shing va Client ID’ni oling.
2. `server/telegram-worker/wrangler.toml` va `server/public/sozlama.js`ga Client ID’ni yozing.
3. `cd server/telegram-worker && npx wrangler deploy && npx wrangler secret put SERVICE_ACCOUNT` (Firebase xizmat akkaunti JSON’i, repoga qo‘shilmaydi).
4. Worker manzilini `hisob.json`dagi `telegram`ga yozing.

## Yangi versiya chiqarish

1. `package.json` ichida `version`ni oshiring va ilovani yig‘ing.
2. `ditto -c -k --keepParent Agentum.app Agentum-Mac.zip`
3. `node chiqarish.js Agentum-Mac.zip /yo‘l/agentum-maxfiy-kalit.pem` — yonida `agentum.json` paydo bo‘ladi.
4. GitHub’da yangi Release ochib, ikkala faylni yuklang.

Maxfiy kalitni hech qachon repoga qo‘shmang.

## Boshqalarning ishi

Lucide ikonkalari (ISC), Inter va JetBrains Mono shriftlari (OFL), qrcode-generator (MIT).
