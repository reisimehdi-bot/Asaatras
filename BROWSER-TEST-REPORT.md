# گزارش آزمون مرورگری لودر مشترک V13

**نتیجه کلی: PASS**

## main-auto-pair-load — PASS
```json
{
  "test": "main-auto-pair-load",
  "result": "PASS",
  "details": {
    "loaded": true,
    "status": {
      "source": "github-two-json",
      "count": 694,
      "flame": 169,
      "torch": 72,
      "version": "2026.12.26-v16-inventory-694"
    },
    "core": "13.0.0",
    "count": 694
  }
}
```
## inventory-manager-pull-updates-adds-preserves-and-is-idempotent — PASS
```json
{
  "test": "inventory-manager-pull-updates-adds-preserves-and-is-idempotent",
  "result": "PASS",
  "before": 695,
  "first": {
    "count": 696,
    "localOnly": true,
    "result": {
      "added": 1,
      "updated": 1,
      "fieldChanges": 21,
      "localOnly": 1,
      "total": 696,
      "version": "2026.12.26-v16-inventory-694",
      "bomChanged": true
    },
    "core": "13.0.0"
  },
  "second": {
    "count": 696,
    "localOnly": true,
    "remoteNewCount": 1
  },
  "invalidPairRejected": "دو JSON هم‌نسخه و هم‌نوبت نیستند."
}
```
## product-manager-pull-updates-adds-and-is-idempotent — PASS
```json
{
  "test": "product-manager-pull-updates-adds-and-is-idempotent",
  "result": "PASS",
  "before": {
    "products": 382,
    "assets": 337,
    "events": 22
  },
  "afterFirst": {
    "result": {
      "path": "asaatras-products-bundle.json",
      "added": 1,
      "updated": 1,
      "skipped": 381,
      "before": {
        "products": 382,
        "assets": 337,
        "events": 22
      },
      "after": {
        "products": 383,
        "assets": 337,
        "events": 22
      }
    },
    "products": 383,
    "assets": 337,
    "events": 22
  },
  "afterSecond": {
    "products": 383,
    "assets": 337,
    "events": 22
  }
}
```
