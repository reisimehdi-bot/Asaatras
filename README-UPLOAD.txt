پک تمیز آپلود از صفر — reisimehdi-bot/Asaatras
================================================

قبل از آپلود:
1) در گیت‌هاب همه فایل‌های قدیمی main را حذف کنید (یا ریپو را خالی کنید)
2) کل محتویات این ZIP را در ریشهٔ main آپلود کنید

فایل‌های کلیدی:
- asa-boot.js          قفل فقط روی همین ریپو (ریپوی دوم مسدود)
- asa-json-loader.js   لودر قوی JSON + Stage-A فشرده (pako)
- asa-support-logic.js پشتیبانی ≠ ارسال جدید
- asa-ship-safe.js     فقط ۱ امانی
- products.json        ۳۸۲ قلم — فقط ۱ sendDate امانی
- inventory/equipment + meta + app-remaining
- index.html           بدون reisimehdidw-2
- pako.min.js          برای دادهٔ فشرده
- sw.js                کش v23

بعد از آپلود:
localStorage.clear();
navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()));
caches.keys().then(ks=>ks.forEach(k=>caches.delete(k)));
location.reload();
