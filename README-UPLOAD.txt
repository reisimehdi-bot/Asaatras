پک لودر واحد v11 — اصلاح بنیادی

ریشه مشکل قبلی:
- بعضی لودرها فقط فلگ استاب می‌گذاشتند و fetch نمی‌کردند
- meta خوانده می‌شد ولی به window اعمال نمی‌شد
- کش بدون bust قوی + نبود اعتبارسنجی JSON

این نسخه:
1. asa-json-loader.js v11 واقعی است (نه استاب) — ۷ فایل را fetch می‌کند
2. inventory-meta / products-meta / equipment-meta را روی window.ASA_*_META می‌نشاند
3. groupFamilies در inventory-meta با خانواده‌های واقعی inventory همگام شد
4. JSON.validate قبل از apply + retry + fallback .gz
5. cache: no-store + query bust یکتا
6. ASA_RELOAD_FROM_HUB() و ASA_LOADER_STATUS() در کنسول

تست بعد از آپلود:
1. Hard Refresh یا Clear site data
2. کنسول: باید [ASA11] start load ... و [ASA11] done loaded=... ببینید
3. ASA_LOADER_STATUS() را بزنید — productsCount و inventoryCount و hasInvMeta باید درست باشند
4. اگر FAIL دیدید متن errors را بفرستید

اولویت منبع: ./ محلی ، بعد cdn.jsdelivr ، بعد raw.githubusercontent Asaatras
