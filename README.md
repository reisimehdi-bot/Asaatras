# ASA ATRAS

## ساختار هماهنگ (بدون فشرده‌سازی فایل اصلی)

| فایل | حجم تقریبی | توضیح |
|------|------------|--------|
| `ASA_ATRAS_Main_Obsidian_Black_Cost_Tab_Fixed.html` | ~2.7MB | **اپ اصلی** — خوانا، بدون minify، تب هزینه اصلاح‌شده (V8) |
| `ASA_ATRAS_Inventory_Manager.html` | ~30KB | پوستهٔ مدیریت (سبک) — iframe به دو ماژول |
| `ASA_ATRAS_Inventory_App.html` | ~1.3MB | ماژول مدیریت انبار |
| `ASA_ATRAS_Products_App.html` | ~1.1MB | ماژول مدیریت محصولات |
| `ASA_ATRAS_Inventory_Manager_SelfContained.html` | ~3.2MB | نسخهٔ یک‌فایلی Manager (با base64 داخلی) |

## هماهنگی

- فایل اصلی **فشرده/minify نیست** (۳۵هزار+ خط، CSS و دادهٔ جاسازی‌شده خوانا).
- Manager سبک، دو ماژول را از فایل‌های هم‌پوشه بارگذاری می‌کند (بدون base64).
- نسخهٔ SelfContained همان Manager قبلی است و بدون فایل جانبی کار می‌کند.

## استفاده

1. اپ اصلی را مستقیم در مرورگر باز کنید.
2. برای مدیریت انبار/محصولات یا از نسخه SelfContained استفاده کنید یا سه فایل Manager + دو App را کنار هم بگذارید.

فولدر `images/` در مخزن حفظ شده است.
