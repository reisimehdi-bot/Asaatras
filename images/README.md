# images — دارایی‌های خارجی فایل اصلی

این پوشه برای فایل‌هایی است که نمی‌خواهید داخل HTML اصلی embed شوند
(عکس، لوگو، JSON کمکی، فونت، …).

## ۱) آپلود

در گیت‌هاب: Add file → Upload files → داخل `images/`

مثال:
- `images/logo.png`
- `images/banner.jpg`
- `images/products/item-001.jpg`

## ۲) لینک در فایل اصلی HTML

### عکس
```html
<img src="https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/images/logo.png" alt="لوگو">
```

### پس‌زمینه CSS
```css
.hero {
  background-image: url("https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/images/banner.jpg");
}
```

### خواندن JSON از گیت‌هاب (جاوااسکریپت)
```js
const url = "https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/images/data.json";
const data = await fetch(url + "?t=" + Date.now()).then(r => r.json());
```

### لینک پایدارتر (CDN jsDelivr)
```
https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/images/logo.png
```

### GitHub Pages (اگر فعال باشد)
```
https://reisimehdi-bot.github.io/Asaatras/images/logo.png
```

## نکته

- نام فایل را انگلیسی و بدون فاصله بگذارید (مثلاً `logo.png`).
- بعد از آپلود چند ثانیه صبر کنید تا raw در دسترس شود.
