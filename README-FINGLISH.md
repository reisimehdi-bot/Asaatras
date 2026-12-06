# Asa Atras - v8-repo-fixed (Clean + Correct Repo)

## Repo
https://github.com/reisimehdi-bot/Asaatras

## Changes in this version
1. **All hardcoded addresses fixed** → now point to `reisimehdi-bot/Asaatras`
2. Strong loaders (retry up to 8 times + timeout + jitter + parallel fetch)
3. Service Worker cache bumped to force update
4. JSON metadata files also cleaned

### Important files
```
index.html
asa-data-loader.js      ← main strong data loader
inventory-loader.js     ← strong inventory loader
asa-fix.js
sw.js
manifest.webmanifest
version.json
inventory.json / products.json / equipment.json + other JSONs
```

### How to use
1. Upload everything to the root of the `main` branch
2. Hard refresh (Ctrl+F5) or clear site data
3. The loaders will fetch latest data from your own repo

### Daily update
Just replace the JSON files (inventory, products, equipment, ...).  
mode=patch adds new rows without removing existing ones.
