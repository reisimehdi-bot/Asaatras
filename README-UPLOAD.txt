پک نهایی — لودر قوی وابسته به هاب
================================
تغییر روی گیت‌هاب → بعد از رفرش در سایت دیده می‌شود.

asa-json-loader.js v7:
- products/inventory/equipment را از هاب می‌خواند و روی جدول اعمال می‌کند
- cache: no-store + bust
- از کنسول: ASA_RELOAD_FROM_HUB()

sw.js v24:
- فایل‌های .json همیشه از شبکه (نه کش قدیمی)

بعد از آپلود یک‌بار:
localStorage.clear();
navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()));
caches.keys().then(ks=>ks.forEach(k=>caches.delete(k)));
location.reload();
