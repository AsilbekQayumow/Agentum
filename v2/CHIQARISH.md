# Yangi versiya chiqarish

1. Mac: `node v2/yig.js <versiya> <chiqish> <kalit.pem> "Nima yangi"` (`<chiqish>/kanal` da oldingi kanal nusxasi tursin).
2. Android: `android/` ichida `KALIT=<jks> PAROL=<parol> gradle -Pver=<versiya> assembleRelease`, so‘ng `node v2/chiqar-apk.js <apk> <versiya> <kalit.pem> <chiqish>/kanal "Nima yangi"`.
3. `<chiqish>/kanal` ichini `kanal` tarmog‘iga push qiling. Ilovalar yangilanishni o‘zi topadi va faqat o‘zgargan qismini oladi.
4. `boot.js` yoki Electron o‘zgarsa: `bash v2/qobiq.sh <versiya> <chiqish>`, so‘ng electron-builder. Bunda Mac ilovasi to‘liq qayta yuklanadi.

Kalitlar (`agentum-2-kalit.pem`, `agentum-android.jks`) hech qachon repoga qo‘yilmaydi. Ular yo‘qolsa, o‘rnatilgan ilovalar yangilanishni qabul qilmaydi.
