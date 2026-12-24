function purchaseWeightKg(order){
  const explicit=order.rawWeightKg;
  const raw=explicit===undefined||explicit===null||String(explicit).trim()===''?(String(order.unitType||'').toUpperCase()==='KG'?Number(order.qty):NaN):Number(explicit);
  return Number.isFinite(raw)&&raw>0?raw:null;
}
function calculateInventory({orders=[],processing={},containers=[],sales=[],legacy=[]}){
  const rows=[];
  for(const order of orders){
    if(!order.id)continue;
    const entries=Array.isArray(processing[order.id])?processing[order.id]:[];
    const raw=purchaseWeightKg(order),knownRaw=raw!==null;
    const used=entries.reduce((n,x)=>n+Number(x.weight||0),0);
    const legacyUnknown=legacy.some(x=>x.purchaseId===order.id&&['已出貨','已到港','完成'].includes(x.status));
    let materials=entries.filter(x=>x.kind==='可販售'&&x.id);
    if(!entries.length&&knownRaw&&order.processingMode==='不需處理'&&order.received==='已入庫')materials=[{id:'__raw__',name:order.item,weight:raw}];
    for(const material of materials){
      const sent=containers.filter(c=>c.status==='已出貨').flatMap(c=>c.lines||[]).filter(x=>x.batch===order.id&&x.material===material.id).reduce((n,x)=>n+Number(x.weight),0);
      const sold=sales.filter(x=>x.batch===order.id&&x.material===material.id).reduce((n,x)=>n+Number(x.weight),0);
      const rem=Number(material.weight)-sent-sold;
      const notReceived=order.received!=='已入庫';
      rows.push({batch:order.id,item:order.item,material:material.id,name:material.name,weight:Number(material.weight),shipped:sent,sold,remaining:legacyUnknown||notReceived||!Number.isFinite(rem)||rem< -1e-8?null:Math.max(0,rem),pending:knownRaw?(material.id==='__raw__'?0:Math.max(0,raw-used)):null,legacyUnknown,notReceived});
    }
  }
  return rows;
}
function rawPurchaseEditAllowed({order,next,sales=[],containers=[]}){
  const links=[...sales,...containers.flatMap(c=>c.lines||[])].filter(x=>x.batch===order.id&&x.material==='__raw__');
  if(!links.length)return true;
  const needed=links.reduce((s,x)=>s+Number(x.weight),0),weight=purchaseWeightKg(next);
  return next.received==='已入庫'&&next.processingMode==='不需處理'&&weight!==null&&Number.isFinite(needed)&&weight+1e-8>=needed;
}
function annualContainers(containers,year){return containers.filter(c=>String(c.date||'').slice(0,4)===String(year));}
function canShip(lines,rows){
  if(!Array.isArray(lines)||!lines.length)return false;
  const totals=new Map();
  for(const line of lines){const w=Number(line.weight);if(!line.batch||!line.material||!Number.isFinite(w)||w<=0)return false;const key=JSON.stringify([line.batch,line.material]);totals.set(key,(totals.get(key)||0)+w)}
  return [...totals].every(([key,weight])=>{const [batch,material]=JSON.parse(key),row=rows.find(x=>x.batch===batch&&x.material===material);return row&&row.remaining!==null&&weight<=row.remaining+1e-8});
}
if(typeof module!=='undefined')module.exports={calculateInventory,annualContainers,canShip,purchaseWeightKg,rawPurchaseEditAllowed};
