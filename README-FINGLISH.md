# Asa Atras - v7-fixed (Finglish clean package)

## Chi tooye in package hast?
Pakage kamel va eslah-shode baraye risheye shakheye `main` repo:
https://github.com/reisimehdidw-2/Asaatras

### Tagheerat in noskhe:
1. Scroll ofoghi tab 2 (mahsoolat) eslah shod.
2. Adress-ha check shod — hame loader-ha be raw.githubusercontent.com/reisimehdidw-2/Asaatras/main/ eshare midan.
3. Loader ghavi baraye file-haye feshorde (Base64 Stage-A): timeout 20/25s, retry ta 8 bar ba jitter, fetch movazi.
4. 4 JSON makhsoos baraye:
   - branch-transfers.json  →  jabejaii beyn shakhe-ha (10 radif)
   - consignment-sends.json →  ersal amani (8 radif)
   - product-dispatch.json  →  ersal mahsool (10 radif)
   - equipment-transfers.json →  enteghal tajhizat be shakhe-ha (10 radif)

### File-haye asasi (hame ba name English/Finglish):
```
index.html
asa-data-loader.js
inventory-loader.js
asa-fix.js
sw.js
manifest.webmanifest
icon-192.svg / icon-512.svg
inventory.json          (693 item)
products.json           (382 item)
equipment.json          (331 item)
passports.json
equipment-passports.json
costs.json
branch-transfers.json
consignment-sends.json
product-dispatch.json
equipment-transfers.json
version.json
toolbox-contents/
```

### Upload be GitHub:
1. Repo → Code → main
2. Add file → Upload files → hame file-ha (bedoon folder ezafe) ro upload kon
3. Commit to main
4. Hard refresh (Ctrl+F5) dar browser

### Update roozane:
Faghat in file-ha ro avaz kon:
inventory.json, products.json, equipment.json, passports.json, costs.json,
branch-transfers.json, consignment-sends.json, product-dispatch.json, equipment-transfers.json

mode=patch  →  radif jadid ezafe mishe (na replace).

### Note:
- Repo GitHub alan empty/404 hast. Local file-ha avaliyat daran.
- Font-ha diga kharab nemishan chon name file-ha Finglish/English hast.
