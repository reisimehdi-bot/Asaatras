پک اصلاح‌شده نهایی
==================

روی گیت‌هاب همین الان این‌ها هست:
- asa-force-hub.js  (اعمال اجباری JSON از هاب)
- asa-json-loader.js v8
- sw.js v25

اگر سایت آنلاین را می‌بینید:
  لازم نیست دوباره همه را آپلود کنید.
  فقط کش را پاک کنید (کد پایین).

اگر می‌خواهید پک کامل را یکجا جایگزین کنید:
  همه فایل‌های این ZIP را در ریشه main با Replace بگذارید.

پاک‌سازی کش:
localStorage.clear();
navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()));
caches.keys().then(ks=>ks.forEach(k=>caches.delete(k)));
location.reload();

در کنسول باید ببینید:
[FORCE HUB] products applied ...
[FORCE HUB] inventory applied ...
