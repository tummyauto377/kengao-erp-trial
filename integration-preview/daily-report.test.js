// Synthetic daily report tests: run node integration-preview/daily-report.test.js
const fs=require('node:fs'),path=require('node:path');
function runDailyReportTests(build){
const data={date:'2026-12-24',orders:[{id:'PO-secret',supplier:'商家甲',item:'機械',qty:2,unitType:'台',rawWeightKg:500,unit:20000,received:'已入庫',payment:'已付款'}],expenses:[{name:'油費支出',category:'油費',amount:1000,payment:'已付款'}],sales:[{batch:'PO-secret',materialName:'機械',buyer:'買家乙',date:'2026-12-24',saleQty:1,saleUnitType:'台',weight:250,unit:30000,paid:true,paidDate:'2026-12-24'}],containers:[{number:'CON1',date:'2026-12-24',destination:'台灣',status:'已出貨',lines:[]}],legacy:[],stock:{inventoryKg:250,loadableKg:250}};
data.orders[0].date=data.expenses[0].date=data.date;
const p=build({...data,sections:['purchase']}),sale=build({...data,sections:['domestic']}),both=build({...data,sections:['purchase','shipment']}),all=build(data),expense=build({...data,sections:['expense']}),none=build({...data,sections:[]}),stock=build({...data,sections:['stock']});
return [
['purchase five fields',p.includes('商家甲｜機械｜2 台｜500 kg｜¥40,000')&&!p.includes('PO-secret')&&!p.includes('已付款')&&!p.includes('已入庫')],
['purchase only',!p.includes('國內販售')&&!p.includes('貨櫃出貨')&&!p.includes('一般開支')&&!p.includes('目前庫存快照')],
['domestic only',sale.includes('一、國內販售')&&sale.includes('買家乙')&&!sale.includes('採購進貨')&&!sale.includes('一般開支')],
['combined sections sequential',both.includes('一、採購進貨')&&both.includes('二、貨櫃出貨')&&!both.includes('國內販售')&&!both.includes('一般開支')],
['expense only',expense.includes('一、一般開支')&&expense.includes('油費支出')&&!expense.includes('採購進貨')],
['stock only',stock.includes('一、目前庫存快照')&&!stock.includes('採購進貨')&&!stock.includes('一般開支')],
['default all',all.includes('採購進貨')&&all.includes('國內販售')&&all.includes('貨櫃出貨')&&all.includes('一般開支')&&all.includes('目前庫存快照')],
['empty selection rejected',none==='']
]}
const source=fs.readFileSync(path.join(__dirname,'overview-funds.js'),'utf8');const code=source.slice(source.indexOf('function buildDailyReport'),source.indexOf('/* On-device daily text report'));
const build=new Function('purchaseWeightKg','saleUnitType',code+';return buildDailyReport')(require('./container-inventory-core.js').purchaseWeightKg,require('./domestic-sales-core.js').saleUnitType);
const result=runDailyReportTests(build);for(const [name,pass] of result){if(!pass){console.error(name);process.exitCode=1}}console.log(result.filter(r=>r[1]).length+'/'+result.length+' passed');
const ui=source.slice(source.indexOf('/* On-device daily text report'));
const uiResult=new Function('code',"const input={value:'2026-12-24'},output={value:''},status={textContent:''},copy={disabled:true},make={},backup={};let checks=['purchase','domestic','shipment','expense','stock'].map(value=>({value,checked:true}));const els={'#dailyReportDate':input,'#dailyReportText':output,'#dailyReportStatus':status,'#copyDailyReport':copy,'#makeDailyReport':make,'#exportPrivateBackup':backup};const panel={style:{},querySelector:k=>els[k],querySelectorAll:k=>k.endsWith(':checked')?checks.filter(c=>c.checked):checks};const root={querySelector:()=>({parentElement:{insertBefore(){}}})};const db={orders:[],expenses:[],shipments:[]};let readCalls=0,buildCalls=[],stockCalls=0;new Function('document','localStorage','db','buildDailyReport','calculateOverviewWeights',code)({querySelector:()=>root,createElement:()=>panel},{getItem:()=>{readCalls++;return null}},db,d=>{buildCalls.push(d);return d.sections.join(',')},()=>{stockCalls++;return {}});checks.forEach(c=>c.checked=c.value==='purchase');make.onclick();const purchase=output.value==='purchase'&&readCalls===0&&stockCalls===0&&!copy.disabled;checks[1].checked=true;checks[1].onchange();const invalidation=output.value===''&&copy.disabled;make.onclick();const mixed=output.value==='purchase,domestic'&&readCalls===1;checks.forEach(c=>c.checked=false);make.onclick();const none=copy.disabled&&status.textContent.includes('至少');return {purchase,invalidation,mixed,none}")(ui);
for(const [name,pass] of Object.entries(uiResult))if(!pass){console.error(name);process.exitCode=1}
console.log('UI checks: '+Object.values(uiResult).filter(Boolean).length+'/'+Object.keys(uiResult).length+' passed');
