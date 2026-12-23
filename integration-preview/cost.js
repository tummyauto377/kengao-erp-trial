function availableFunds({opening=0,start='',incomes=[],orders=[],expenses=[]}) {
  const included = x => x.date >= start;
  const paid = x => x.payment === '已付款';
  const num = x => Number(x) || 0;
  return num(opening) + incomes.filter(included).reduce((s,x)=>s+num(x.amount),0)
    - orders.filter(x=>included(x)&&paid(x)).reduce((s,x)=>s+num(x.qty)*num(x.unit)*num(x.fx),0)
    - expenses.filter(x=>included(x)&&paid(x)).reduce((s,x)=>s+num(x.amount),0);
}
function inventory(orders,shipments) {
  let total=0; const uncertain=[];
  for(const o of orders) {
    if(o.received === '部分入庫') { uncertain.push(o.id); continue; }
    if(o.received !== '已入庫') continue;
    const sent=shipments.filter(s=>s.purchaseId===o.id && ['已出貨','已到港','完成'].includes(s.status));
    if(sent.some(s=>s.quantity==null || s.quantity==='')) { uncertain.push(o.id); continue; }
    const remaining=Number(o.qty)-sent.reduce((n,s)=>n+Number(s.quantity),0);
    if(!Number.isFinite(remaining) || remaining<0) { uncertain.push(o.id); continue; }
    total+=remaining*Number(o.unit)*Number(o.fx);
  }
  return {total,uncertain};
}
function parseReceipt(text) {
  const lines=String(text).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const date=String(text).match(/\b(20\d{2})[\/.年-](\d{1,2})[\/.月-](\d{1,2})/);
  const total=lines.find(x=>/總計|合計|總額|税込|お買上|total/i.test(x));
  const nums=total?.match(/[\d,]+(?:\.\d{1,2})?/g);
  return {date:date?`${date[1]}-${date[2].padStart(2,'0')}-${date[3].padStart(2,'0')}`:'',name:lines[0]||'',amount:nums?Number(nums[nums.length-1].replaceAll(',','')):0};
}
if(typeof module!=='undefined') module.exports={availableFunds,inventory,parseReceipt};
