# Yangi versiya chiqarish

1. `node v2/yig.js <versiya> <chiqish> <kalit.pem> "Nima yangi"` yig‘adi va imzolaydi (`<chiqish>/kanal` da oldingi kanal nusxasi tursin).
2. `<chiqish>/kanal` ichini shu repodagi `kanal` tarmog‘iga push qiling. Mac va telefon ilovasi yangilanishni o‘zi topadi va faqat o‘zgargan fayllarni oladi.
3. `boot.js` yoki Electron o‘zgarsa: `bash v2/qobiq.sh <versiya> <chiqish>`, so‘ng electron-builder. Bunda to‘liq qayta yuklash kerak bo‘ladi.

Imzo kaliti (`agentum-2-kalit.pem`) hech qachon repoga qo‘yilmaydi. U yo‘qolsa, o‘rnatilgan ilovalar yangilanishni qabul qilmaydi.
