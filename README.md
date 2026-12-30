# Agentum

Claude Code agentlarini bitta oynadan boshqaradigan Mac ilovasi (Apple Silicon).

- **Jamoa:** 16 ta tayyor agent katalogi, jonli sxema, kengash, maqsaddan reja tuzish.
- **Xavfsiz ish:** har bir agent alohida git nusxasida ishlaydi, ish tekshiruvdan o‘tadi, birlashtirishni siz tasdiqlaysiz.
- **Topshirish:** agent tugata olmagan ishni boshqasi davom ettiradi. Limit tugasa, ish o‘sha akkauntda kutadi.
- **Tungi smena:** batareya, issiqlik, vaqt va ruxsat qoidalari, ertalabki hisobot.
- **Ichki brauzer:** agent sahifani ochib tekshiradi, siz kuzatib turasiz.
- **Telefon:** shu Wi-Fi’dagi telefondan kuzatish va boshqarish.
- **Yangilanish:** imzolangan versiyalar GitHub Releases orqali.

## Ishga tushirish

Claude Code va git kerak. Claude Code uchun pullik Claude obunasi yoki API hisobi lozim.

```sh
npm install
npm start
```

Yig‘ish: `npx electron-builder --mac dir --arm64`

## Yangi versiya chiqarish

1. `package.json` ichida `version`ni oshiring va ilovani yig‘ing.
2. `ditto -c -k --keepParent Agentum.app Agentum-Mac.zip`
3. `node chiqarish.js Agentum-Mac.zip /yo‘l/agentum-maxfiy-kalit.pem` — yonida `agentum.json` paydo bo‘ladi.
4. GitHub’da yangi Release ochib, ikkala faylni yuklang.

Maxfiy kalitni hech qachon repoga qo‘shmang.

## Boshqalarning ishi

Lucide ikonkalari (ISC), Inter va JetBrains Mono shriftlari (OFL), qrcode-generator (MIT).
