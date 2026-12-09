# آسا اترس — v10 Strong (ریپوی شما: reisimehdi-bot/Asaatras)

## ریپوی اصلی (دسترسی شما)
- GitHub: https://github.com/reisimehdi-bot/Asaatras
- Raw: https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/
- Pages: https://reisimehdi-bot.github.io/Asaatras/

پشتیبان اختیاری: `reisimehdidw-2/Asaatras`

---

## فایل تکی برای کاربر
`Asaatras-v10-strong-single.html`
- آفلاین کامل کار می‌کند (دادهٔ embed شده داخل فایل)
- آنلاین از GitHub JSON آپدیت می‌گیرد
- لودرهای قوی داخل خود فایل embed شده‌اند (حتی بدون پوشهٔ جانبی)

## پوشه کامل
همه فایل‌های JSON + لودر + sw.js

## لودر v10 چه می‌کند؟
1. محلی اول، سپس primary، سپس backup
2. race موازی (اولین پاسخ سالم برنده)
3. MAX_RETRY=14 + timeout 28s + jitter
4. cache در localStorage برای آفلاین
5. poll هر ~45–50 ثانیه وقتی آنلاین
6. Service Worker با skipWaiting
7. رویداد `online` → همگام‌سازی فوری

## آپدیت روزانه
فقط JSON را در ریپوی **reisimehdi-bot/Asaatras** ویرایش و پوش کنید.
