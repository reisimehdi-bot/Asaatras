# اصلاحات کامل — ۱۵ دسامبر ۲۰۲۶

بر اساس سند «برنامه اولویت‌بندی رفع ایرادات و بهبود پروژه آسا آترس»

## P0 — بحرانی

### P0-1 جلوگیری از پاک‌شدن پیش‌نویس پس از همگام‌سازی ناقص
- در `asa_data_manager-16.html`:
  - `ghPullAllStrong`: فقط اگر **همه** فایل‌ها موفق باشند `clearDraft()` صدا می‌شود
  - `ghPushAll`: همین‌طور — در شکست جزئی پیش‌نویس حفظ و پیام فارسی نمایش داده می‌شود

### P0-2 اصلاح کش آفلاین (Service Worker)
- `sw.js` بازنویسی شد: precache فقط فایل‌های موجود
- حذف مسیرهای ناموجود (`anbar.json`, `toolbox-contents/...`)
- نصب تکی هر URL با گزارش خطا (دیگر `addAll` بی‌صدا نیست)
- کش: `asa-cache-v15-p0fix`

### P0-3 هماهنگی نقطه ورود
- `index.html` به‌عنوان نام canonical
- لینک manifest به HTMLها اضافه شد
- `manifest.webmanifest` از قبل به `./index.html` اشاره داشت

## P1 — بسیار مهم

### P1-4 اعتبارسنجی سخت‌گیرانه‌تر + اعمال ایمن
- `ghValidateData` در data manager تقویت شد (رد آبجکت خالی، بررسی نمونه items)
- `validateRemoteData` در `asa-data-loader.js` قبل از اعمال
- `saveLastGood` فقط پس از اعمال موفق

### P1-5 مدیریت خطای فارسی
- handler سراسری `error` و `unhandledrejection` با بنر فارسی
- تأکید: دادهٔ محلی پاک نمی‌شود

### P1-6 امنیت توکن GitHub
- توکن دیگر در `localStorage` ذخیره نمی‌شود
- فقط `sessionStorage` (با بستن تب پاک می‌شود)
- مهاجرت خودکار توکن قدیمی از localStorage
- دکمه «پاک‌کردن توکن»

### P1-7 UTF-8 و TextDecoder
- سیاست صریح TextDecoder utf-8
- تابع `asaDecodeUtf8` با fallback کنترل‌شده
- هشدار کنسول اگر TextDecoder نباشد

### P1-8 last-known-good
- در data-loader: last-good فقط بعد از validate+apply موفق ذخیره می‌شود
- در شکست شبکه، last-good قبلی برای بازیابی استفاده می‌شود (منطق قبلی حفظ شد)

### P1-9 استقلال فایل توزیعی
- این بسته هر دو را دارد:
  - فایل مستقل: `index.html` با دادهٔ embed (آفلاین بدون پوشه جانبی)
  - نسخه پوشه‌ای: JSONها + SW + لودرها برای میزبانی
- جدا کردن اجباری داده به gz برای نسخهٔ مستقل انجام نشده (الزام تک‌فایلی حفظ شد)

## P2 — مهم

### P2-10 pako
- pako همچنان در HTML مستقل embed است (الزام آفلاین)
- برای نسخه میزبانی‌شده می‌توان بعداً فایل جدا کش کرد؛ CDN تنها منبع نیست

### P2-11 costHtml
- کش صریح پس از decode موفق؛ آزادسازی raw فقط در موفقیت (retry ممکن می‌ماند)

### P2-12 نسخه‌بندی cache
- نام کش با نسخه build (`v15-p0fix`)؛ حذف کش‌های قدیمی asa-cache در activate

## P3 — بهبود

### P3-13 حذف metaهای Pragma/Expires
- از هر دو HTML حذف شد؛ سیاست کش به SW واگذار شد

### P3-14 مدرن‌سازی var→const/let
- به‌صورت تدریجی و سراسری اعمال نشد (ریسک scope طبق سند)
- فایل‌های جدید/اصلاح‌شده با let/const نوشته شدند

## نسخه
`version.json` → `2026-12-15-fullfix`

## آزمون پذیرش پیشنهادی
1. باز کردن `index.html` مستقیم و آفلاین
2. نصب PWA و بررسی start_url / scope
3. در data manager: pull همه با قطع شبکه وسط کار → پیش‌نویس باید بماند
4. بررسی localStorage: نباید کلید token داخل `asa_gh_cfg_v1` باشد
5. خطای عمدی JS → بنر فارسی بدون پاک‌شدن داده
6. دسکتاپ + موبایل


## به‌روزرسانی ادامه (همان روز)

### P1-4 اتمیک کامل در Pull-All
- `ghPullAllStrong` حالا دو فاز دارد: (۱) دریافت+اعتبارسنجی همه در فضای موقت (۲) فقط اگر **هیچ** شکستی نبود، `loadIntoTab` برای همه
- در شکست جزئی: هیچ تبّی جایگزین نمی‌شود؛ پیش‌نویس و دادهٔ فعال سالم می‌مانند

### P2-10 pako جدا برای میزبانی
- فایل `pako.min.js` استخراج شد و به precache SW اضافه شد
- HTML مستقل همچنان pako embed دارد (آفلاین قطعی)
- توضیح در `DISTRIBUTION.md`

### P3-14
- مدرن‌سازی سراسری var→const/let عمداً انجام نشد (ریسک scope طبق سند)
- کدهای جدید با let/const نوشته شدند

## 2026-12-15 — v16-fix-user5 (گزارش کاربر)

### اصول ثابت حفظ شد
- index.html تک‌فایلی برای کاربران، آفلاین، به‌روزرسانی از GitHub/JSON با دکمه

### اصلاحات
1. **فیلتر شاخه/واحد (تجهیزات):** نشان فعال روی دکمه + متن «فیلتر فعال» کنار عنوان شعبه + toast هنگام تغییر
2. **فیلتر کارفرما در تب محصولات:** تطبیق نام کوتاه/کامل در فیلتر ستونی؛ پشتیبان رندر برای نوار عمودی کارفرما + نشان انتخاب
3. **اخطار شروع برنامه:** بنر «دادهٔ محلی پاک نشده» در ۵ ثانیه اول و برای خطاهای شبکه/ResizeObserver نمایش داده نمی‌شود؛ متن ملایم‌تر
4. **سریال سری ۰۰۳:** ترتیب استاندارد `RS-FL3100H-003-{TYPE}-{NUM}` — اصلاح موارد با TYPE قبل از سری
5. **products.json:** type `U/I 003 SINK` → `U/I SINK`؛ سریال‌های SINK با کد `UIS`؛ پر شدن `003-UI-0002`

### فایل‌های تغییر یافته
- index.html
- products.json
- version.json


## 1405/09/01 — ثبت تجهیزات جدید
- ثبت ۷ باکس تجهیزات MDF 2*1، چوبی، دوطبقه و سفید در واحد مونتاژ و تولید؛ تحویل خانم بنایی؛ قیمت هر عدد ۲٬۵۰۰٬۰۰۰ تومان؛ علت خرید: نظم‌دهی به تجهیزات اندازه‌گیری.
- ثبت یک مجموعه موس و کیبورد در واحد مکانیک / شاخه اداری؛ تحویل آقای رضا پور؛ بهای خرید ۱٬۸۰۰٬۰۰۰ تومان.
- ثبت یک فن ۱۲ ولت در واحد مکانیک / شاخه ابزار برقی؛ جهت تهویه اتاق تولید.
- همگام‌سازی equipment.json، equipment-passports.json، passports.json، index.html و فرم شناسنامه فایل‌منیجر.


## 2026-12-17 — ساختار مشخصات مادر تجهیزات
- ایجاد `equipment-templates.json` برای نگهداری یک‌باره مشخصات مشترک کالاهای تکراری.
- افزودن `templateId` به اقلام وابسته؛ اطلاعات اختصاصی، کد اموال و شناسنامه/تاریخچه هر قلم مستقل باقی می‌ماند.
- انتقال مشخصات تکراری ۲۱ گروه شامل ۷۱ قلم به الگوهای مادر (از جمله ۷ باکس MDF و گروه‌های میز و صندلی).
- افزودن پشتیبانی از الگوها در بارگذاری انبار، فایل‌منیجر و Service Worker.


### 2026-12-17 — Inventory & Production template references
Added reversible parent-template references to `inventory.json` and `products.json`. Runtime loaders expand rows before rendering and the data manager compacts data on export/push. Per-item stock, price, code, serial, destinations and histories remain on individual records.


## 2026-12-17 — فشرده‌سازی ارجاعی انبار، تولید و BOM
- `inventory.json` و `products.json` از ساختار مادر/وابسته استفاده می‌کنند؛ موجودی، قیمت، کد کالا، سریال، مقصد و تاریخچه در هر ردیف مستقل می‌مانند.
- `bom-flame.json` و `bom-torch.json` مشخصات مشترک کالا (عنوان، نام فارسی، گروه، خانواده، کد تجاری، قیمت و واحد) را با `code` از `inventory.json` می‌خوانند؛ فقط مقادیر اختصاصی BOM در هر ردیف ذخیره می‌شوند.
- فایل‌منیجر داده‌های دو تب BOM را پیش از نمایش از روی موجودی باز می‌کند و هنگام خروجی دوباره به قالب فشرده `code-v1` تبدیل می‌کند.
- ردیف‌های BOM، کدهای کالا، تعداد، لایه، موقعیت، دیزایناتور و پرچم‌ها حذف یا ادغام نشده‌اند.

## 2026-12-17 — Equipment search duplicate-title fix
- Fixed supplemental equipment hydration to deduplicate by unique asset code / source row ID, never by shared title.
- All seven MDF equipment boxes (03300710–03300716) now remain separate searchable rows.
- Equipment search uses character normalization only; synonym expansion was removed.
