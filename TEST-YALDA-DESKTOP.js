const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync('/mnt/data/ASA_ATRAS_Main_Obsidian_Black_v15_Shared_Loader_FIXED.html','utf8');
const conversionMatch = html.match(/function gregorianToJalali\(gy,gm,gd\)\{[\s\S]*?\n\}/);
const occasionMatch = html.match(/<script id="asa-occasion-js">([\s\S]*?)<\/script>/);
if (!conversionMatch || !occasionMatch) throw new Error('Calendar functions not found');
const conversionCode = conversionMatch[0];
const occasionCode = occasionMatch[1];
const NativeDate = Date;
function makeSandbox(iso){
  class FixedDate extends NativeDate {
    constructor(...args){ super(...(args.length ? args : [iso])); }
    static now(){ return new NativeDate(iso).getTime(); }
  }
  const window = {};
  const document = {readyState:'loading',addEventListener(){},getElementById(){return null;}};
  const ctx = {window,document,Date:FixedDate,console,Math,Array,Object,String,Number,Set,Map};
  vm.createContext(ctx);
  vm.runInContext(conversionCode,ctx);
  vm.runInContext(occasionCode,ctx);
  return window;
}
const onYaldaDay = makeSandbox('2026-12-21T12:00:00');
const afterYalda = makeSandbox('2026-12-27T12:00:00');
const yaldaToday = onYaldaDay.listNearOccasions(30).shamsi.filter(x=>x.title.includes('یلدا'));
const yaldaAfter = afterYalda.listNearOccasions(30).shamsi.filter(x=>x.title.includes('یلدا'));
if (yaldaToday.length !== 1 || yaldaToday[0].offset !== 0) throw new Error('Yalda should appear only on 30 Azar, 2026-12-21: '+JSON.stringify(yaldaToday));
if (yaldaAfter.length !== 0) throw new Error('Past Yalda must not show in future list: '+JSON.stringify(yaldaAfter));
const count = (html.match(/title:'شب یلدا'/g)||[]).length;
if (count !== 1) throw new Error('Expected exactly one Yalda occurrence in the calendar source, got '+count);
if (html.includes("m:10,d:7, title:'شب یلدا")) throw new Error('Invalid 7 Dey Yalda placeholder remains');
if (!html.includes('asa-windows-15inch-desktop-polish-v1')) throw new Error('Desktop polish not applied');
console.log(JSON.stringify({yaldaOnDate2026_12_21:yaldaToday.length, yaldaInFutureStarting2026_12_27:yaldaAfter.length, canonicalYaldaEntries:count, invalidDeyDuplicateRemoved:true, desktopProfile:'Windows 15/15.6-inch (1366×768 and 1920×1080)'},null,2));
