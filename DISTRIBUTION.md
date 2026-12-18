# مدل توزیع — دو خروجی

## الف) فایل مستقل (Standalone)
- فایل: `index.html` (یا `index_asa_eq_raisi_return.html`)
- داده و **pako** داخل خود HTML embed شده‌اند
- بدون اینترنت و بدون پوشهٔ جانبی اجرا می‌شود
- برای ارسال تک‌فایلی به کاربر نهایی

## ب) نسخه میزبانی‌شده (Hosted / PWA)
- پوشه کامل با `index.html` + JSONها + `sw.js` + لودرها
- `pako.min.js` جدا برای کش مستقل Service Worker
- `manifest.webmanifest` و آیکون‌ها
- به‌روزرسانی JSON از GitHub / jsDelivr

## نکته مهم
جدا کردن pako یا دادهٔ gz **نباید** باعث شود نسخهٔ مستقل برای اجرا به شبکه وابسته شود.
نسخهٔ مستقل همچنان pako را embed دارد؛ `pako.min.js` فقط برای میزبانی و کش است.
