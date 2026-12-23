function remainingKg(material,sales,batch,id) {
  return Number(material.weight)-sales.filter(s=>s.batch===batch&&s.material===id).reduce((sum,s)=>sum+Number(s.weight),0);
}
function validSale(s,remaining) {
  return Number.isFinite(Number(s.weight))&&Number(s.weight)>0&&Number(s.weight)<=remaining+1e-8&&Number.isFinite(Number(s.unit))&&Number(s.unit)>=0&&s.unit!=='';
}
function yenBalance({opening=0,start='',orders=[],expenses=[],sales=[],incomes=[]}) {
  const buys=orders.filter(o=>o.payment==='已付款'&&o.date>=start).reduce((s,o)=>s+Number(o.qty)*Number(o.unit),0);
  const receipts=sales.filter(x=>x.paid&&x.paidDate&&x.paidDate>=start).reduce((s,x)=>s+Number(x.weight)*Number(x.unit),0);
  const costs=expenses.filter(e=>e.payment==='已付款'&&e.date>=start&&(!e.currency||e.currency==='JPY')).reduce((s,e)=>s+Number(e.amount),0);
  const extra=incomes.filter(x=>x.date>=start).reduce((s,x)=>s+Number(x.amount),0);
  return Number(opening)+receipts+extra-buys-costs;
}
function convertFunds(value,rate,from) {
  const v=Number(value),r=Number(rate);
  if(value===''||!Number.isFinite(v)||v<0||!Number.isFinite(r)||r<=0)return null;
  return from==='JPY'?v*r:from==='TWD'?v/r:null;
}
if(typeof module!=='undefined')module.exports={remainingKg,validSale,yenBalance,convertFunds};
