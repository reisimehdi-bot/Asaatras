/* ASA_ATRAS_SYNC_CORE_V13 — identical offline-first remote loader core in all three apps */
(function(w){
  'use strict';
  if(w.ASA_ATRAS_SYNC_CORE_V13) return;
  var REPO='https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/';
  var MIRROR='https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/';
  var BASES=[REPO,MIRROR];
  var TIMEOUT_MS=14000, RETRIES=2, lastStatus={state:'idle',source:'embedded/offline',at:null,error:null};
  function norm(v){return String(v==null?'':v).trim().normalize('NFKC').toLocaleLowerCase();}
  function fail(message,status){var e=new Error(message);if(status!=null)e.status=status;return e;}
  function sleep(ms){return new Promise(function(resolve){setTimeout(resolve,ms);});}
  function setStatus(state,source,error){lastStatus={state:state,source:source||'',at:new Date().toISOString(),error:error?String(error.message||error):null};try{w.dispatchEvent(new CustomEvent('asa-loader-status-v13',{detail:lastStatus}));}catch(e){}return lastStatus;}
  async function request(base,path){
    var clean=String(path||'').replace(/^\/+/,''),url=base+clean+(clean.indexOf('?')>=0?'&':'?')+'_asa_v13='+Date.now();
    var controller=typeof AbortController==='function'?new AbortController():null;
    var timer=controller?setTimeout(function(){controller.abort();},TIMEOUT_MS):null;
    try{
      var response=await fetch(url,{method:'GET',cache:'no-store',mode:'cors',credentials:'omit',redirect:'follow',signal:controller?controller.signal:undefined,headers:{'Accept':'application/json'}});
      if(!response||!response.ok)throw fail('HTTP '+(response&&response.status||0)+' برای '+clean,response&&response.status);
      var type=String(response.headers&&response.headers.get&&response.headers.get('content-type')||'').toLowerCase();
      var body=await response.text();
      if(!body||!body.trim())throw fail('پاسخ خالی از مخزن برای '+clean);
      var data;
      try{data=JSON.parse(body);}catch(e){throw fail('پاسخ '+clean+' JSON معتبر نیست؛ احتمالاً فایل 404 یا HTML دریافت شده است.');}
      if(type.indexOf('text/html')>=0)throw fail('به‌جای JSON صفحه HTML دریافت شد: '+clean);
      return {data:data,url:url,path:clean};
    }finally{if(timer)clearTimeout(timer);}
  }
  async function fetchJSON(path){
    var errors=[];
    for(var b=0;b<BASES.length;b++){
      for(var attempt=0;attempt<RETRIES;attempt++){
        try{var result=await request(BASES[b],path);setStatus('loaded',result.url);return result.data;}
        catch(e){errors.push(e);if(e&&e.status===404)break;if(attempt<RETRIES-1)await sleep(250*(attempt+1));}
      }
    }
    var last=errors[errors.length-1]||fail('دریافت از GitHub ناموفق بود.');setStatus('offline-fallback','embedded/offline',last);throw last;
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
    if(!section||section.dataset!==dataset||!Array.isArray(section.items)||Number(section.totalItems)!==section.items.length||section.exportedAt!==exportedAt||section.version!==version)throw fail('ساختار/نسخه BOM '+dataset+' معتبر نیست.');
    var seen=new Set();section.items.forEach(function(row){var k=norm(row&&row.code);if(!k)throw fail('کد خالی در '+dataset);if(seen.has(k))throw fail('کد تکراری در '+dataset+': '+String(row.code));seen.add(k);if(!known.has(k))throw fail('کد BOM خارج از فهرست انبار است: '+String(row.code));if(Object.prototype.hasOwnProperty.call(row,'price'))throw fail('قیمت در BOM تکرار شده است: '+String(row.code));});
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
    var both=await Promise.all([fetchJSON('inventory-stock-pricing.json'),fetchJSON('inventory-details.json')]);
    var validated=validateInventoryPair(both[0],both[1]);
    setStatus('validated','GitHub inventory pair');
    return validated;
  }
  function validateProductBundle(payload){
    var rows=readRows(payload);
    if(!Array.isArray(rows)||!rows.length)throw fail('فایل محصولات آرایه معتبر و غیرخالی ندارد.');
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
    setStatus('loading','GitHub product bundle');
    var found=await fetchFirst(paths||['asaatras-products-bundle.json','asa-atras-products-complete.json','products.json']);
    found.rows=validateProductBundle(found.data);
    setStatus('validated','GitHub '+found.path);
    return found;
  }
  w.ASA_ATRAS_SYNC_CORE_V13={version:'13.0.0',repository:'reisimehdi-bot/Asaatras',fetchJSON:fetchJSON,fetchFirst:fetchFirst,fetchInventoryPair:fetchInventoryPair,fetchProductBundle:fetchProductBundle,validateInventoryPair:validateInventoryPair,validateProductBundle:validateProductBundle,getStatus:function(){return Object.assign({},lastStatus);},setStatus:setStatus};
})(window);
