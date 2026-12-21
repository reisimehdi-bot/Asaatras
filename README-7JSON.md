# ASA Catalog — بسته ۷ JSON

## فایل‌های JSON (فقط همین ۷ تا)

| # | فایل | محتوا |
|---|------|-------|
| 1 | `inventory.json` | فهرست کامل انبار (۶۹۳ قلم) + لینک عکس + دیتاشیت |
| 2 | `inventory-meta.json` | سرستون‌ها، شاخه‌ها (گروه‌ها)، خانواده‌ها و فیلترهای تب انبار |
| 3 | `products.json` | فهرست کامل آشکارساز / محصولات (۳۸۲ قلم) با قالب‌ها |
| 4 | `products-meta.json` | نام شاخه‌ها، لینک‌ها و دکمه‌های تب آشکارساز |
| 5 | `equipment.json` | فهرست کامل تجهیزات بر اساس واحد (۳۳۱ قلم) |
| 6 | `equipment-meta.json` | نام دکمه‌ها و شاخه‌های تب تجهیزات |
| 7 | `app-remaining.json` | باقی‌مانده: هزینه، انتقال‌ها، شناسنامه، BOM، عکس‌ها، انواع… |

## لودر قدرتمند

`asa-json-loader.js` — فقط همین ۷ فایل را می‌خواند:
- race موازی محلی + CDN/GitHub
- retry با backoff
- timeout جدا برای فایل‌های بزرگ
- last-good در localStorage
- رویدادهای `asa7-ready` و `asa-*-updated`
- **همگام‌سازی تب هزینه با انبار**: با هر تغییر stock/price در انبار، ردیف‌های هزینه مرتبط به‌روز می‌شوند (`ASA7.onInventoryChange()` / `ASA7.updateInventoryItem(code, patch)`)

## نصب در HTML

```html
<script src="./asa-json-loader.js" defer></script>
```

قبل از اسکریپت‌های دیگر قرار دهید یا بعد از `pako.min.js`.

## دسترسی در JS

```js
window.ASA7.data.inventory
window.ASA7.data.inventoryMeta
window.ASA7.data.products
window.ASA7.data.productsMeta
window.ASA7.data.equipment
window.ASA7.data.equipmentMeta
window.ASA7.data.remaining
window.ASA7.ready  // true وقتی همه لود شدند
```

## همگام هزینه ↔ انبار

در `app-remaining.json` بخش `costInventorySync` فعال است.
با تغییر موجودی یا قیمت در انبار، فیلدهای `price` / `stock` / `value` در هزینه‌های هم‌کد به‌روز می‌شوند.
