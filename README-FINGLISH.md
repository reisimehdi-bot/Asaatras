# آسا اترس — v12 Strong (ریپوی شما: reisimehdi-bot/Asaatras)

## ریپوی اصلی (دسترسی شما)
- GitHub: https://github.com/reisimehdi-bot/Asaatras
- Raw: https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/
- Pages: https://reisimehdi-bot.github.io/Asaatras/
- CDN: https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/

پشتیبان اختیاری: `reisimehdidw-2/Asaatras`

---

## فایل تکی برای کاربر
همان `index.html` این پکیج (نسخهٔ تکی):
- آفلاین کامل کار می‌کند (دادهٔ embed شده داخل فایل)
- آنلاین از GitHub / jsDelivr JSON آپدیت می‌گیرد
- لودرهای v12 Strong داخل خود فایل embed شده‌اند (حتی بدون پوشهٔ جانبی)

## پوشه کامل
همه فایل‌های JSON + لودر + sw.js

## لودر v12 Strong چه می‌کند؟
1. محلی اول، سپس **jsDelivr**، سپس raw گیت‌هاب، سپس backup
2. race موازی واقعی (اولین پاسخ سالم برنده) — جدا برای local و remote
3. سه فایل بزرگ (products / equipment / inventory) **هم‌زمان** کشیده می‌شوند
4. timeout بالاتر برای فایل‌های بزرگ (۳۸–۵۵ ثانیه)
5. MAX_RETRY + jitter + cache در localStorage
6. poll هر ~۴۰ ثانیه وقتی آنلاین
7. Service Worker با skipWaiting
8. رویداد `online` و visibility → همگام‌سازی فوری

## آپدیت روزانه
فقط JSON را در ریپوی **reisimehdi-bot/Asaatras** ویرایش و پوش کنید.
لودرهای داخل index.html و فایل‌های جدا هماهنگ‌اند (نسخهٔ تکی و لینک هر دو کار می‌کنند).
