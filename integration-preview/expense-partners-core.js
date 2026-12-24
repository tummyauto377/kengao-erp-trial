/* Local-only expense categories and partner history; never modifies transaction records. */
const defaultExpenseCategories=['油費','過路費','運費','維修','餐費','倉庫租金','水電費','通訊費','工具設備','辦公用品','手續費','稅金及行政費','其他'];
function expenseCategories(data={}){
  const custom=Array.isArray(data.expenseCategories)?data.expenseCategories:[],old=Array.isArray(data.expenses)?data.expenses.map(e=>e?.category):[];
  return [...new Set([...defaultExpenseCategories,...custom,...old].filter(x=>typeof x==='string'&&x.trim()))];
}
function addExpenseCategory(data,name){
  const clean=String(name??'').trim();if(!clean||clean.length>64||/[\x00-\x1f\x7f]/.test(clean))return null;
  const existing=expenseCategories(data).find(x=>x.normalize('NFKC').trim().toLowerCase()===clean.normalize('NFKC').toLowerCase());
  if(existing)return existing;
  if(data.expenseCategories!==undefined&&!Array.isArray(data.expenseCategories))return null;
  (data.expenseCategories??=[]).push(clean);return clean;
}
function partnerNameKey(value){return typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase():''}
function partnerTransactionAmount(q,u){
  if(q==null||u==null||String(q).trim()===''||String(u).trim()==='')return null;
  q=Number(q);u=Number(u);return Number.isFinite(q)&&Number.isFinite(u)&&q>0&&u>=0&&Number.isFinite(q*u)?q*u:null;
}
function partnerProfiles({orders=[],sales=[],suppliers=[]}={}){
  const profiles=new Map();
  function ensure(name){const key=partnerNameKey(name);if(!key)return null;if(!profiles.has(key))profiles.set(key,{key,name:name.trim(),supplier:false,buyer:false,purchaseCount:0,saleCount:0,purchaseTotal:0,saleTotal:0,unknownPurchase:0,unknownSale:0,transactions:[]});return profiles.get(key)}
  for(const supplier of suppliers){const p=ensure(Array.isArray(supplier)?supplier[1]:supplier?.name);if(p)p.supplier=true}
  for(const o of orders){if(!o)continue;const p=ensure(o.supplier);if(!p)continue;const qty=o.qty,value=partnerTransactionAmount(qty,o.unit);p.supplier=true;p.purchaseCount++;if(value===null)p.unknownPurchase++;else p.purchaseTotal+=value;p.transactions.push({type:'採購',date:o.date||'',id:o.id||'',item:o.item||'',qty,unitType:o.unitType||'未設定',amount:value,status:o.payment||'付款待確認'})}
  for(const s of sales){if(!s)continue;const p=ensure(s.buyer);if(!p)continue;const qty=s.saleQty??s.weight,value=partnerTransactionAmount(qty,s.unit);p.buyer=true;p.saleCount++;if(value===null)p.unknownSale++;else p.saleTotal+=value;p.transactions.push({type:'販售',date:s.date||'',id:s.batch||'',item:s.materialName||'',qty,unitType:s.saleUnitType||'KG',amount:value,status:s.paid?'已收款':'待收款',paidDate:s.paid?s.paidDate||'':''})}
  for(const p of profiles.values())p.transactions.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  return [...profiles.values()].sort((a,b)=>a.name.localeCompare(b.name,'ja'));
}
if(typeof module!=='undefined')module.exports={expenseCategories,addExpenseCategory,partnerNameKey,partnerProfiles};
