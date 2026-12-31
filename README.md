# ASA ATRAS

## برای کاربر
فایل `ASA_ATRAS_Main.html` را به‌تنهایی دانلود و در مرورگر باز کنید. دادهٔ انبار داخل خود فایل قرار دارد و برنامه بدون اینترنت هم قابل استفاده است؛ در صورت اتصال، همگام‌سازی آنلاین نیز انجام می‌شود.

## هماهنگی منیجر و فایل اصلی
`ASA_ATRAS_Inventory_Manager.html` نیز مستقل و آفلاین اجرا می‌شود. از دکمهٔ «خروجی هماهنگ با فایل اصلی» در منیجر، سه JSON زیر را دریافت کنید و در فایل اصلی از «ورود از منیجر» وارد کنید:

- `inventory-stock-pricing.json`
- `inventory-details.json`
- `inventory-merged-for-main.json`

این JSONها کنار فایل اصلی در مخزن، برای همگام‌سازی آنلاینِ نسخهٔ جاری نیز استفاده می‌شوند:

- `asaatras-products-bundle.json`
- `asa-atras-products-complete.json`
- `products.json`
- `equipment.json`

منیجر برای مدیریت داده‌هاست؛ فایل اصلی برای استفادهٔ روزمرهٔ کاربر نهایی کافی است.
