# ASA Package v16 Final

## محتویات — هیچ فایل اصلی خراب نشده

| فایل | وضعیت |
|------|--------|
| **index.html** (1.9MB) | برنامه اصلی — **بدون تغییر** |
| **asa_data_manager-16.html** | Data Manager اصلی + overlay اصلاحات v16 |
| **همه JSONها** | اصلی و معتبر (products 382، inventory 693، …) |

## اصلاحات فقط روی Data Manager
1. حذف رکورد در ادغام (fullReplace هنگام آپلود JSON کامل)
2. تشخیص انتقال شعب با productSerial
3. همگام fromBranch/toBranch روی محصولات
4. فیلتر شاخه در تب محصولات

## اجرا
- برنامه اصلی: index.html
- مدیریت داده: asa_data_manager-16.html
