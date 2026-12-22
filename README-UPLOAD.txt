پک اصلاح‌شده — لودر واحد v10 (۲۲ دسامبر ۲۰۲۶)

تغییرات بنیادی:
1. همه لودرهای پراکنده با یک لودر واحد (asa-json-loader.js v10) جایگزین منطق شدند.
2. اولویت خواندن: ابتدا فایل محلی کنار index.html ، بعد گیت‌هاب (Asaatras).
3. کش JSON همیشه no-store + پارامتر bust — تغییر JSON بلافاصله دیده می‌شود.
4. قبل از اعمال، trk_customers_v1 پاک می‌شود تا داده قدیمی رهگیری مانع نشود.
5. products.json بر اساس راهنمای ارسال به‌روز شد (امانی U-003-0010 + تعمیرات).
6. Service Worker کش v29 — یک‌بار Hard Refresh کافی است.

نحوه به‌روزرسانی بعدی:
- products.json / inventory.json / equipment.json را در همین پوشه ویرایش کنید.
- یا در شاخه گیت‌هاب Asaatras آپلود کنید.
- صفحه را Hard Refresh کنید (Ctrl+Shift+R) یا در کنسول: ASA_RELOAD_FROM_HUB()

اگر هنوز داده قدیمی دیدید:
Application → Storage → Clear site data → دوباره باز کنید.
