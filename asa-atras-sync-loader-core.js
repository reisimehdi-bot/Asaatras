/* ASA_ATRAS_SYNC_CORE_V14 — one shared offline-first JSON loader for Main + Managers */
(function(w){
  'use strict';
  if(w.ASA_ATRAS_SYNC_CORE_V14) return;
  var OWNER='reisimehdi-bot', REPO_NAME='Asaatras', BRANCH='main';
  var REPO='https://raw.githubusercontent.com/'+OWNER+'/'+REPO_NAME+'/'+BRANCH+'/';
  var MIRROR='https://cdn.jsdelivr.net/gh/'+OWNER+'/'+REPO_NAME+'@'+BRANCH+'/';
  var BASES=[REPO,MIRROR], API='https://api.github.com/repos/'+OWNER+'/'+REPO_NAME;
  var TIMEOUT_MS=14000, API_TIMEOUT_MS=9000, RETRIES=2;
  var lastStatus={state:'idle',source:'embedded/offline',at:null,error:null};
  var memoryRevision='';
  var DATA_FILES={
    inventory:['inventory-stock-pricing.json','inventory-details.json'],
    products:['asaatras-products-bundle.json','asa-atras-products-complete.json','products.json'],
    equipment:['equipment.json']
  };
  function norm(v){return String(v==null?'':v).trim().normalize('NFKC').toLocaleLowerCase();}
  function fail(message,status){var e=new Error(message);if(status!=null)e.status=status;return e;}
  function sleep(ms){return new Promise(function(resolve){setTimeout(resolve,ms);});}
  function setStatus(state,source,error){lastStatus={state:state,source:source||'',at:new Date().toISOString(),error:error?String(error.message||error):null};try{w.dispatchEvent(new CustomEvent('asa-loader-status-v14',{detail:lastStatus}));}catch(e){}return lastStatus;}
  async function fetchJsonUrl(url,timeout,headers){
    var controller=typeof AbortController==='function'?new AbortController():null;
    var timer=controller?setTimeout(function(){controller.abort();},timeout||TIMEOUT_MS):null;
    try{
      var response=await fetch(url,{method:'GET',cache:'no-store',mode:'cors',credentials:'omit',redirect:'follow',signal:controller?controller.signal:undefined,headers:headers||{'Accept':'application/json'}});
      if(!response||!response.ok)throw fail('HTTP '+(response&&response.status||0)+' برای '+url,response&&response.status);
      var type=String(response.headers&&response.headers.get&&response.headers.get('content-type')||'').toLowerCase();
      var body=await response.text();
      if(!body||!body.trim())throw fail('پاسخ خالی دریافت شد: '+url);
      var data;try{data=JSON.parse(body);}catch(e){throw fail('پاسخ JSON معتبر نیست؛ احتمالاً HTML یا فایل نامعتبر دریافت شده است: '+url);}
      if(type.indexOf('text/html')>=0)throw fail('به‌جای JSON صفحه HTML دریافت شد: '+url);
      return data;
    }finally{if(timer)clearTimeout(timer);}
  }
  async function request(base,path){
    var clean=String(path||'').replace(/^\/+/,''),url=base+clean+(clean.indexOf('?')>=0?'&':'?')+'_asa_v14='+Date.now();
    return {data:await fetchJsonUrl(url,TIMEOUT_MS,{'Accept':'application/json'}),url:url,path:clean};
  }
  async function fetchJSON(path){
    if(!path||typeof path!=='string'||path.indexOf('..')>=0)throw fail('مسیر JSON نامعتبر است.');
    var errors=[];
    for(var b=0;b<BASES.length;b++){
      for(var attempt=0;attempt<RETRIES;attempt++){
        try{var result=await request(BASES[b],path);setStatus('loaded',result.url);return result.data;}
        catch(e){errors.push(e);if(e&&e.status===404)break;if(attempt<RETRIES-1)await sleep(250*(attempt+1));}
      }
    }
    var last=errors[errors.length-1]||fail('دریافت از GitHub ناموفق بود.');setStatus('offline-fallback','embedded/offline',last);throw last;
  }
  async function fetchJSONSet(paths){
    if(!Array.isArray(paths)||!paths.length)throw fail('فهرست JSONها خالی یا نامعتبر است.');
    var unique=Array.from(new Set(paths.map(function(p){return String(p||'').trim();}).filter(Boolean)));
    var values=await Promise.all(unique.map(function(path){return fetchJSON(path);}));
    var out={};unique.forEach(function(path,i){out[path]=values[i];});
    setStatus('validated','JSON set: '+unique.length+' files');return out;
  }
  async function fetchFirst(paths){
    var errors=[];
    for(var i=0;i<(paths||[]).length;i++){
      try{return {path:paths[i],data:await fetchJSON(paths[i])};}
      catch(e){errors.push(e);}
    }
    var last=errors[errors.length-1]||fail('هیچ فایل داده معتبری در مخزن پیدا نشد.');setStatus('offline-fallback','embedded/offline',last);throw last;
  }
  function readRows(payload){
    if(Array.isArray(payload))return payload;
    if(payload&&Array.isArray(payload.items))return payload.items;
    if(payload&&Array.isArray(payload.products))return payload.products;
    if(payload&&payload.inventory&&Array.isArray(payload.inventory.products))return payload.inventory.products;
    if(payload&&Array.isArray(payload.data))return payload.data;
    return null;
  }
  function uniqueMap(rows,label){
    if(!Array.isArray(rows))throw fail(label+' فاقد آرایه items است.');
    var map=new Map();
    rows.forEach(function(row){var k=norm(row&&row.code);if(!k)throw fail(label+' دارای code خالی است.');if(map.has(k))throw fail(label+' دارای code تکراری است: '+String(row.code));map.set(k,row);});
    return map;
  }
  function validateSection(section,dataset,known,exportedAt,version){
    if(!section||section.dataset!==dataset||!Array.isArray(section.items)||Number(section.totalItems)!==section.items.length||section.keyField!=='code'||section.exportedAt!==exportedAt||section.version!==version)throw fail('ساختار/نسخه BOM '+dataset+' معتبر نیست.');
    var seen=new Set();
    section.items.forEach(function(row){
      var k=norm(row&&row.code);if(!k)throw fail('کد خالی در '+dataset);if(seen.has(k))throw fail('کد تکراری در '+dataset+': '+String(row.code));seen.add(k);
      if(!known.has(k))throw fail('کد BOM خارج از فهرست انبار است: '+String(row.code));
      ['price','title','faName','group','family','commercial','unit','stock','stockValue'].forEach(function(f){if(Object.prototype.hasOwnProperty.call(row,f))throw fail('فیلد '+f+' نباید تکراری در '+dataset+' باشد: '+String(row.code));});
    });
  }
  function validateInventoryPair(stock,details){
    function ds(o,name){return !!(o&&typeof o==='object'&&o.contract==='ASA-ATRAS'&&o.dataset===name&&o.keyField==='code'&&Array.isArray(o.items)&&Number(o.totalItems)===o.items.length&&o.items.length>0);}
    if(!ds(stock,'inventory-stock-pricing')||!ds(details,'inventory-details'))throw fail('ساختار/نام dataset دو JSON معتبر نیست.');
    if(Number(String(stock.dataContractVersion||'0').split('.')[0])<4||Number(String(details.dataContractVersion||'0').split('.')[0])<4)throw fail('قرارداد داده نسخه ۴ یا بالاتر لازم است.');
    if(!stock.exportedAt||stock.exportedAt!==details.exportedAt||stock.version!==details.version)throw fail('دو JSON هم‌نسخه و هم‌نوبت نیستند.');
    var sm=uniqueMap(stock.items,'موجودی/قیمت'),dm=uniqueMap(details.items,'مشخصات');
    if(sm.size!==dm.size)throw fail('تعداد کدهای دو JSON برابر نیست.');
    sm.forEach(function(_,k){if(!dm.has(k))throw fail('کد در JSON دوم یافت نشد: '+k);});
    stock.items.forEach(function(row){['stock','price'].forEach(function(f){var v=row[f];if(v!==undefined&&v!==null&&v!==''&&(!Number.isFinite(Number(v))||Number(v)<0))throw fail('مقدار نامعتبر '+f+' برای '+row.code);});if(Object.prototype.hasOwnProperty.call(row,'stockValue')){var st=Number(row.stock),pr=row.price==null||row.price===''?0:Number(row.price),expected=Number.isFinite(st)&&st>=0&&Number.isFinite(pr)&&pr>=0?st*pr:null;if(expected===null?row.stockValue!==null:(!Number.isFinite(Number(row.stockValue))||Math.abs(Number(row.stockValue)-expected)>1e-6))throw fail('stockValue ناسازگار برای '+row.code);}});
    var summaries=['boardQty','layerQty','position','designator','torchQty','flameFlag','torchFlag'];
    details.items.forEach(function(row){['stock','price','stockValue'].concat(summaries).forEach(function(f){if(Object.prototype.hasOwnProperty.call(row,f))throw fail('مالکیت فیلد '+f+' در JSON دوم تکراری است: '+row.code);});});
    if(!details.bom||!details.bom.flame||!details.bom.torch)throw fail('هر دو BOM فلیم و تورچ باید در JSON دوم باشند.');
    validateSection(details.bom.flame,'bom-flame',sm,details.exportedAt,details.version);
    validateSection(details.bom.torch,'bom-torch',sm,details.exportedAt,details.version);
    return {stock:stock,details:details,stockBy:sm,detailsBy:dm};
  }
  async function fetchInventoryPair(){
    setStatus('loading','GitHub inventory pair');
    var both=await Promise.all([fetchJSON(DATA_FILES.inventory[0]),fetchJSON(DATA_FILES.inventory[1])]);
    var validated=validateInventoryPair(both[0],both[1]);
    setStatus('validated','GitHub inventory pair');return validated;
  }
  function validateStockSnapshot(stock){
    function ds(o){return !!(o&&typeof o==='object'&&o.contract==='ASA-ATRAS'&&o.dataset==='inventory-stock-pricing'&&o.keyField==='code'&&Array.isArray(o.items)&&Number(o.totalItems)===o.items.length&&o.items.length>0);}
    if(!ds(stock))throw fail('ساختار JSON موجودی/قیمت معتبر نیست.');
    if(Number(String(stock.dataContractVersion||'0').split('.')[0])<4)throw fail('نسخه قرارداد داده موجودی باید ۴ یا بالاتر باشد.');
    if(!stock.version||!stock.exportedAt)throw fail('نسخه یا زمان خروجی JSON موجودی خالی است.');
    var by=uniqueMap(stock.items,'موجودی/قیمت');
    stock.items.forEach(function(row){
      if(!Object.prototype.hasOwnProperty.call(row,'stock'))throw fail('فیلد stock برای '+row.code+' وجود ندارد.');
      ['stock','price'].forEach(function(f){var v=row[f];if(v!==undefined&&v!==null&&v!==''&&(!Number.isFinite(Number(v))||Number(v)<0))throw fail('مقدار نامعتبر '+f+' برای '+row.code);});
      if(Object.prototype.hasOwnProperty.call(row,'stockValue')){
        var st=row.stock==null||row.stock===''?NaN:Number(row.stock),pr=row.price==null||row.price===''?0:Number(row.price);
        var expected=Number.isFinite(st)&&st>=0&&Number.isFinite(pr)&&pr>=0?st*pr:null;
        if(expected===null?row.stockValue!==null:(!Number.isFinite(Number(row.stockValue))||Math.abs(Number(row.stockValue)-expected)>1e-6))throw fail('stockValue ناسازگار برای '+row.code);
      }
    });
    return {stock:stock,stockBy:by};
  }
  async function fetchStockSnapshot(){
    setStatus('loading','GitHub stock snapshot');
    var stock=await fetchJSON(DATA_FILES.inventory[0]);
    var validated=validateStockSnapshot(stock);
    setStatus('validated','GitHub stock snapshot');return validated;
  }
  function validateProductBundle(payload){
    var rows=readRows(payload);if(!Array.isArray(rows)||!rows.length)throw fail('فایل محصولات آرایه معتبر و غیرخالی ندارد.');
    var identities=new Set();
    for(var i=0;i<rows.length;i++){
      var row=rows[i];if(!row||typeof row!=='object'||Array.isArray(row))throw fail('ردیف نامعتبر در فایل محصولات.');
      var code=String(row['کد کالا']||row.code||row.serial||row['شماره سریال']||'').trim();
      var part=String(row['کد تجاری']||row.partNo||row['Part Number']||row['پارت نامبر']||'').trim().toUpperCase();
      if(code){var identity=norm(code)+'|'+part;if(identities.has(identity))throw fail('هویت تکراری کالا در Bundle محصولات: '+identity);identities.add(identity);}
    }
    return rows;
  }
  async function fetchProductBundle(paths){
    setStatus('loading','GitHub product bundle');var found=await fetchFirst(paths||DATA_FILES.products);
    found.rows=validateProductBundle(found.data);setStatus('validated','GitHub '+found.path);return found;
  }
  function bundleContainsEquipmentState(payload){
    return !!(payload&&!Array.isArray(payload)&&(payload.assets||payload.equipment||payload.productLifecycle||payload.trackingCustomers||payload.lifecycleEvents||payload.destinations));
  }
  async function fetchAllConfigured(){
    setStatus('loading','all configured JSON datasets');
    var out={inventory:null,products:null,equipment:null,errors:{}};
    var settled=await Promise.allSettled([fetchInventoryPair(),fetchProductBundle()]);
    if(settled[0].status==='fulfilled')out.inventory=settled[0].value;else out.errors.inventory=String(settled[0].reason&&settled[0].reason.message||settled[0].reason);
    if(settled[1].status==='fulfilled')out.products=settled[1].value;else out.errors.products=String(settled[1].reason&&settled[1].reason.message||settled[1].reason);
    /* The complete product bundle already owns assets/equipment; avoid a duplicate GET. */
    if(!out.products||!bundleContainsEquipmentState(out.products.data)){
      try{out.equipment=await fetchJSON(DATA_FILES.equipment[0]);}
      catch(e){out.errors.equipment=String(e&&e.message||e);}
    }
    if(!out.inventory&&!out.products&&!out.equipment)throw fail('هیچ‌یک از مجموعه‌های JSON دریافت نشد.');
    setStatus('validated','configured datasets');return out;
  }
  async function apiJSON(path){
    var url=API+path;
    return fetchJsonUrl(url,API_TIMEOUT_MS,{'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
  }
  async function checkRepositoryChanges(previousSha){
    setStatus('checking','GitHub commit metadata');
    var list=await apiJSON('/commits?sha='+encodeURIComponent(BRANCH)+'&per_page=1');
    var latest=Array.isArray(list)&&list[0]&&list[0].sha;
    if(!latest)throw fail('شناسه آخرین Commit از GitHub دریافت نشد.');
    if(!previousSha)return {changed:true,initial:true,latestSha:latest,files:[]};
    if(previousSha===latest)return {changed:false,latestSha:latest,files:[]};
    var comparison;
    try{comparison=await apiJSON('/compare/'+encodeURIComponent(previousSha)+'...'+encodeURIComponent(latest));}
    catch(compareError){
      /* پس از بازنویسی تاریخچه مخزن، SHA قبلی ممکن است قابل مقایسه نباشد؛ یک همگام‌سازی کامل امن انجام بده. */
      if(compareError&& (compareError.status===404||compareError.status===422))return {changed:true,initial:true,historyReset:true,latestSha:latest,files:[]};
      throw compareError;
    }
    var files=(comparison&&Array.isArray(comparison.files)?comparison.files:[]).map(function(x){return String(x.filename||'');}).filter(Boolean);
    return {changed:files.some(function(path){return /\.json$/i.test(path);}),initial:false,latestSha:latest,files:files};
  }
  var REVISION_KEY='asa-atras-main-last-json-commit-v14';
  function getRepositoryRevision(){try{return localStorage.getItem(REVISION_KEY)||memoryRevision;}catch(e){return memoryRevision;}}
  function saveRepositoryRevision(sha){if(!sha)return;memoryRevision=String(sha);try{localStorage.setItem(REVISION_KEY,memoryRevision);}catch(e){}}
  w.ASA_ATRAS_SYNC_CORE_V14={
    version:'14.0.0',repository:OWNER+'/'+REPO_NAME,branch:BRANCH,
    dataFiles:DATA_FILES,fetchJSON:fetchJSON,fetchJSONSet:fetchJSONSet,fetchFirst:fetchFirst,
    fetchInventoryPair:fetchInventoryPair,fetchProductBundle:fetchProductBundle,fetchAllConfigured:fetchAllConfigured,
    validateInventoryPair:validateInventoryPair,validateStockSnapshot:validateStockSnapshot,fetchStockSnapshot:fetchStockSnapshot,validateProductBundle:validateProductBundle,
    checkRepositoryChanges:checkRepositoryChanges,getRepositoryRevision:getRepositoryRevision,saveRepositoryRevision:saveRepositoryRevision,
    getStatus:function(){return Object.assign({},lastStatus);},setStatus:setStatus
  };
})(window);
