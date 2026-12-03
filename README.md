# آسا اترس — نسخه PWA

## آدرس سایت کاربران
```
https://reisimehdi-bot.github.io/Asaatras/
```

## آپلود فایل (دقیق)

صفحه آپلود مستقیم روی شاخه main:
```
https://github.com/reisimehdi-bot/Asaatras/upload/main
```

یا از صفحه اصلی ریپو:
1. برو به https://github.com/reisimehdi-bot/Asaatras
2. دکمه **Add file** → **Upload files**
3. فایل را بکش و رها کن
4. **Commit changes** بزن

## فایل مهم برای موجودی

| فایل | کار |
|------|-----|
| `inventory.json` | موجودی و قیمت — فقط این را برای به‌روزرسانی کاربران ویرایش کن |
| `index.html` | برنامه اصلی (برای سایت) |
| `inventory-loader.js` | لودر خودکار موجودی |
| `version.json` | شماره نسخه |
| `sw.js` | کار آفلاین |

### ویرایش موجودی
1. باز کردن: https://github.com/reisimehdi-bot/Asaatras/blob/main/inventory.json
2. دکمه مداد (Edit)
3. موجودی را عوض کن
4. Commit changes

کاربران با باز کردن فایل standalone یا سایت (وقتی آنلاین باشند) خودکار به‌روز می‌شوند.
