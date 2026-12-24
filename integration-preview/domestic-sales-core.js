function saleQuantity(s){return s.saleQty===undefined||s.saleQty===null?Number(s.weight):Number(s.saleQty)}
function saleUnitType(s){return s.saleUnitType||'KG'}
function saleAmount(s){return saleQuantity(s)*Number(s.unit)}
function remainingKg(material,sales,batch,id,containers=[]) {
  const shipped=containers.filter(c=>c.status==='已出貨').flatMap(c=>c.lines||[]).filter(x=>x.batch===batch&&x.material===id).reduce((sum,x)=>sum+Number(x.weight),0);
  return Number(material.weight)-shipped-sales.filter(s=>s.batch===batch&&s.material===id).reduce((sum,s)=>sum+Number(s.weight),0);
}
function validSale(s,remaining) {
  return Number.isFinite(Number(s.weight))&&Number(s.weight)>0&&Number(s.weight)<=remaining+1e-8&&Number.isFinite(Number(s.unit))&&Number(s.unit)>=0&&s.unit!=='';
}
function yenBalance({opening=0,start='',asOf=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'}),orders=[],expenses=[],sales=[],incomes=[]}) {
  const inRange=d=>d&&d>=start&&d<=asOf;
  const buys=orders.filter(o=>o.payment==='已付款'&&inRange(o.date)).reduce((s,o)=>s+Number(o.qty)*Number(o.unit),0);
  const receipts=sales.filter(x=>x.paid&&inRange(x.paidDate)).reduce((s,x)=>s+saleAmount(x),0);
  const costs=expenses.filter(e=>e.payment==='已付款'&&inRange(e.date)&&(!e.currency||e.currency==='JPY')).reduce((s,e)=>s+Number(e.amount),0);
  const extra=incomes.filter(x=>inRange(x.date)).reduce((s,x)=>s+Number(x.amount),0);
  return Number(opening)+receipts+extra-buys-costs;
}
function convertFunds(value,rate,from) {
  const v=Number(value),r=Number(rate);
  if(value===''||!Number.isFinite(v)||v<0||!Number.isFinite(r)||r<=0)return null;
  return from==='JPY'?v*r:from==='TWD'?v/r:null;
}
if(typeof module!=='undefined')module.exports={remainingKg,validSale,yenBalance,convertFunds,saleQuantity,saleUnitType,saleAmount};
