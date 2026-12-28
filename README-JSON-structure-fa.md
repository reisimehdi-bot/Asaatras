# راهنمای JSONهای ASA ATRAS

## ۱) انبار — `inventory-stock-pricing.json`

مالکیت یکتا: `code`, `stock`, `price`. فیلد `stockValue` محاسباتی و برابر `stock × price` است. مسیر پرتکرار پنج‌دقیقه‌ای فقط فیلد `stock` را از این فایل اعمال می‌کند؛ قیمت در همگام‌سازی کامل روزانه به‌روزرسانی می‌شود.

## ۲) مشخصات — `inventory-details.json`

مالک مشخصات غیرمالی کالا و هر دو BOM است:
- `bom.flame.items`
- `bom.torch.items`

این فایل نباید فیلدهای `stock`, `price`, `stockValue` را در ردیف‌های `items` تکرار کند. مقدارهای BOM با کد کالا به فهرست انبار متصل می‌شوند.

## ۳) محصولات و تجهیزات — `asaatras-products-bundle.json`

Bundle اصلی شامل `products`, `productLifecycle.items`, `lifecycleEvents`, `trackingCustomers`, `destinations` و `assets.items` است. کلید هویت محصول در منیجر، سریال به‌همراه Part Number و طبق قواعد نرمال‌سازی همان منیجر است. Bundle و فایل‌های جزء را هم‌زمان به‌عنوان دو منبع مستقل وارد نکنید.

## قواعد انتشار

- جفت JSON انبار باید `version` و `exportedAt` یکسان داشته باشد و با یک انتشار واحد در GitHub ثبت شود.
- کدهای `code` باید غیرخالی و یکتا باشند؛ مجموعه کدهای دو فایل انبار باید دقیقاً برابر باشد.
- فایل‌های BOM جداگانه در این قرارداد فعال نیستند؛ آن‌ها داخل JSON مشخصات هستند.
- در Bundle فعلی، دادهٔ تجهیزات/دارایی‌ها داخل `assets.items` است؛ `equipment.json` فقط fallback برای Bundle ناقص است.
