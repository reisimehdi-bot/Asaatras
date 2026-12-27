const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync('/mnt/data/ASA_ATRAS_Main_Obsidian_Black_v15_Shared_Loader_FIXED.html','utf8');
const start = html.indexOf('/* ASA_ATRAS_SYNC_CORE_V13');
const end = html.indexOf('</script>', start);
if(start<0||end<0) throw new Error('loader block not found');
const code = html.slice(start,end);
const store = new Map([
  ['asa-inventory-master-revision','v1'],
  ['asa-stock-overrides', JSON.stringify({A:7})]
]);
const localStorage = {
  getItem:k=>store.has(k)?store.get(k):null,
  setItem:(k,v)=>store.set(k,String(v)),
  removeItem:k=>store.delete(k)
};
const stock = {
  contract:'ASA-ATRAS',dataContractVersion:'4.0.0',dataset:'inventory-stock-pricing',keyField:'code',
  exportedAt:'2026-12-27T00:00:00.000Z',version:'v2',totalItems:2,
  items:[{code:'A',stock:5,price:12,stockValue:60},{code:'B',stock:4,price:2,stockValue:8}]
};
const details = {
  contract:'ASA-ATRAS',dataContractVersion:'4.0.0',dataset:'inventory-details',keyField:'code',
  exportedAt:stock.exportedAt,version:stock.version,totalItems:2,
  items:[{code:'A',title:'new title'},{code:'B',title:'new B',keywords:'server keywords'}],
  bom:{
    flame:{dataset:'bom-flame',keyField:'code',exportedAt:stock.exportedAt,version:stock.version,totalItems:1,items:[{code:'A',qty:1,flag:'flame',layerQty:'1',position:'TOP',designator:'IC1'}]},
    torch:{dataset:'bom-torch',keyField:'code',exportedAt:stock.exportedAt,version:stock.version,totalItems:1,items:[{code:'B',qty:2,flag:'torch'}]}
  }
};
let ITEMS=[{code:'A',title:'old title',stock:2,localField:'keep me',flameFlag:'old'},{code:'LOCAL',title:'local only',stock:11,localField:'do not delete'}];
let EMBEDDED_DATA=ITEMS;
let SORTED_ITEMS=ITEMS.slice();
const context = {
  console, Promise, Map, Set, Object, Array, String, Number, Math, Date, Error, AbortController,
  setTimeout, clearTimeout,
  localStorage,
  CustomEvent: class CustomEvent { constructor(type,opts){this.type=type;this.detail=opts&&opts.detail;} },
  navigator:{onLine:true},
  window:{dispatchEvent(){},addEventListener(){},removeEventListener(){},location:{href:'file:///test.html'}},
  fetch: async (url)=>{
    const name=String(url).includes('inventory-stock-pricing.json')?'stock':'details';
    const data=name==='stock'?stock:details;
    return {ok:true,status:200,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify(data)};
  },
  ITEMS, EMBEDDED_DATA, SORTED_ITEMS,
  applyStockOverridesToItems(){const o=JSON.parse(localStorage.getItem('asa-stock-overrides')||'{}');for(const r of ITEMS)if(Object.prototype.hasOwnProperty.call(o,r.code))r.stock=Number(o[r.code]);},
  sortItems(){SORTED_ITEMS=ITEMS.slice();},buildTree(){},renderTable(){},
};
context.window.window=context.window;
vm.createContext(context);
vm.runInContext(code,context,{timeout:5000});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  await wait(100);
  const first=context.window.__ASA_SPLIT_JSON_STATUS;
  const firstRows=context.ITEMS;
  const a=firstRows.find(x=>x.code==='A');
  const local=firstRows.find(x=>x.code==='LOCAL');
  if(first.source!=='github-two-json') throw new Error('first sync did not load: '+JSON.stringify(first));
  if(a.stock!==5) throw new Error('stale override masked remote stock: '+a.stock);
  if(a.title!=='new title'||a.localField!=='keep me') throw new Error('field merge failed');
  if(a.keywords!=='A | new title') throw new Error('keywords were not rebuilt after source field change: '+a.keywords);
  if(firstRows.find(x=>x.code==='B').keywords!=='server keywords') throw new Error('incoming keywords were not accepted');
  if(!local||local.localField!=='do not delete') throw new Error('local-only row was deleted');
  if(!store.has('asa-stock-overrides-backup-v1-before-v2')) throw new Error('previous overrides were not backed up');
  // Same remote version must preserve a fresh local stock change.
  store.set('asa-stock-overrides',JSON.stringify({A:3}));
  const context2={...context,window:{dispatchEvent(){},addEventListener(){},removeEventListener(){},location:{href:'file:///test.html'}},ITEMS:[{code:'A',title:'embedded old',stock:1},{code:'LOCAL',title:'local only',stock:11}],EMBEDDED_DATA:null,SORTED_ITEMS:[]};
  context2.EMBEDDED_DATA=context2.ITEMS; context2.window.window=context2.window;
  context2.applyStockOverridesToItems=function(){const o=JSON.parse(localStorage.getItem('asa-stock-overrides')||'{}');for(const r of context2.ITEMS)if(Object.prototype.hasOwnProperty.call(o,r.code))r.stock=Number(o[r.code]);};
  context2.sortItems=function(){context2.SORTED_ITEMS=context2.ITEMS.slice();};
  vm.createContext(context2); vm.runInContext(code,context2,{timeout:5000});
  await wait(100);
  if(context2.ITEMS.find(x=>x.code==='A').stock!==3) throw new Error('same-version local change was not retained: '+context2.ITEMS.find(x=>x.code==='A').stock);
  console.log(JSON.stringify({firstStatus:first,firstRows:firstRows.length,remoteStock:a.stock,localOnlyPreserved:!!local,keywordsRebuilt:a.keywords,keywordsIncoming:firstRows.find(x=>x.code==='B').keywords,overrideBackup:store.has('asa-stock-overrides-backup-v1-before-v2'),sameVersionLocalOverride:context2.ITEMS.find(x=>x.code==='A').stock},null,2));
})().catch(e=>{console.error(e);process.exit(1);});
