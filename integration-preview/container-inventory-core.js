function positive(value){if(value===undefined||value===null||String(value).trim()==='')return null;const n=Number(value);return Number.isFinite(n)&&n>0?n:null;}
function purchaseWeightKg(order){
  const explicit=order.rawWeightKg;
  return explicit===undefined||explicit===null||String(explicit).trim()===''?(String(order.unitType||'').toUpperCase()==='KG'?positive(order.qty):null):positive(explicit);
}
function purchaseCount(order){const qty=positive(order.qty);return ['台','批'].includes(order.unitType)&&qty!==null&&(order.unitType!=='台'||Number.isInteger(qty))?qty:null}
function stockTotal(list,key){
  if(!list.length)return 0;
  const values=list.map(x=>positive(x[key]));
  return values.some(x=>x===null)?null:values.reduce((a,b)=>a+b,0);
}
function calculateInventory({orders=[],processing={},containers=[],sales=[],legacy=[]}){
  const rows=[];
  for(const order of orders){
    if(!order.id)continue;
    const entries=Array.isArray(processing[order.id])?processing[order.id]:[];
    const raw=purchaseWeightKg(order),knownRaw=raw!==null,count=purchaseCount(order);
    const used=entries.reduce((n,x)=>n+Number(x.weight||0),0);
    const legacyUnknown=legacy.some(x=>x.purchaseId===order.id&&['已出貨','已到港','完成'].includes(x.status));
    let materials=entries.filter(x=>x.kind==='可販售'&&x.id);
    if(!entries.length&&(knownRaw||count!==null)&&order.processingMode==='不需處理'&&order.received==='已入庫')materials=[{id:'__raw__',name:order.item,weight:raw}];
    for(const material of materials){
      const sentLines=containers.filter(c=>c.status==='已出貨').flatMap(c=>c.lines||[]).filter(x=>x.batch===order.id&&x.material===material.id);
      const soldLines=sales.filter(x=>x.batch===order.id&&x.material===material.id);
      const sent=stockTotal(sentLines,'weight'),sold=stockTotal(soldLines,'weight'),weight=positive(material.weight);
      const stockUnit=material.id==='__raw__'&&count!==null?order.unitType:'KG',qty=stockUnit==='KG'?null:count;
      const sentQty=stockUnit==='KG'?null:stockTotal(sentLines,'stockQty'),soldQty=stockUnit==='KG'?null:stockTotal(soldLines,'stockQty');
      const rem=weight===null||sent===null||sold===null?null:weight-sent-sold;
      const maxWeight=weight===null?null:weight-[...sentLines,...soldLines].reduce((n,x)=>n+(positive(x.weight)||0),0);
      const remQty=qty===null||sentQty===null||soldQty===null?null:qty-sentQty-soldQty;
      const notReceived=order.received!=='已入庫',bad=legacyUnknown||notReceived||(rem!==null&&rem< -1e-8)||(remQty!==null&&remQty< -1e-8)||(maxWeight!==null&&maxWeight< -1e-8);
      const remainingQty=bad||remQty===null?null:Math.max(0,remQty);
      let remaining=bad||rem===null?null:Math.max(0,rem);
      if(remainingQty===0)remaining=0;
      rows.push({batch:order.id,item:order.item,material:material.id,name:material.name,weight,shipped:sent,sold,remaining,maxWeight,stockUnit,qty,shippedQty:sentQty,soldQty,remainingQty,pending:material.id==='__raw__'?0:knownRaw?Math.max(0,raw-used):null,legacyUnknown,notReceived,bad});
    }
  }
  return rows;
}
function hasStock(row){
  return !!row&&!row.bad&&row.remaining!==0&&row.remainingQty!==0&&((row.remaining!==null&&row.remaining>1e-8)||(row.remainingQty!==null&&row.remainingQty>1e-8));
}
function stockLabel(row){
  if(!row)return '庫存待核對';
  if(row.legacyUnknown)return '舊出貨待核對';
  if(row.notReceived)return '尚未完全入庫';
  if(row.bad)return '庫存待核對';
  const fmt=x=>Number(x).toLocaleString('zh-TW',{maximumFractionDigits:3});
  const weight=row.remaining===null?'重量待確認':fmt(row.remaining)+' kg';
  return row.stockUnit==='KG'?(row.remaining===null?'庫存待核對':'剩餘 '+weight):'剩餘 '+(row.remainingQty===null?row.stockUnit+'數待核對':fmt(row.remainingQty)+' '+row.stockUnit)+'｜'+weight;
}
function validStockMovement(move,row,requireWeight=false){
  if(!hasStock(row))return false;
  const weight=positive(move.weight),qty=positive(move.stockQty);
  if(move.weight!==null&&move.weight!==undefined&&String(move.weight).trim()!==''&&weight===null)return false;
  if(move.stockQty!==null&&move.stockQty!==undefined&&String(move.stockQty).trim()!==''&&qty===null)return false;
  if(requireWeight&&weight===null)return false;
  if(weight!==null&&row.remaining!==null&&weight>row.remaining+1e-8)return false;
  if(weight!==null&&row.maxWeight!==null&&row.maxWeight!==undefined&&weight>row.maxWeight+1e-8)return false;
  if(qty!==null){
    if(row.stockUnit==='KG'||row.remainingQty===null||qty>row.remainingQty+1e-8||(row.stockUnit==='台'&&!Number.isInteger(qty)))return false;
  }else if(weight===null||row.remaining===null)return false;
  return true;
}
function rawPurchaseEditAllowed({order,next,sales=[],containers=[]}){
  const links=[...sales,...containers.flatMap(c=>c.lines||[])].filter(x=>x.batch===order.id&&x.material==='__raw__');
  if(!links.length)return true;
  if(next.received!=='已入庫'||next.processingMode!=='不需處理')return false;
  const weight=purchaseWeightKg(next),neededWeight=links.reduce((s,x)=>s+(positive(x.weight)||0),0);
  const neededQty=links.reduce((s,x)=>s+(positive(x.stockQty)||0),0),count=purchaseCount(next);
  if(neededWeight>0&&weight!==null&&weight+1e-8<neededWeight)return false;
  if(neededWeight>0&&weight===null&&(count===null||purchaseWeightKg(order)!==null))return false;
  if(neededQty>0&&(next.unitType!==order.unitType||count===null||count+1e-8<neededQty))return false;
  return weight!==null||count!==null;
}
function annualContainers(containers,year){return containers.filter(c=>String(c.date||'').slice(0,4)===String(year));}
function canShip(lines,rows){
  if(!Array.isArray(lines)||!lines.length)return false;
  const totals=new Map();
  for(const line of lines){
    const row=rows.find(x=>x.batch===line.batch&&x.material===line.material);
    if(!validStockMovement(line,row,true))return false;
    const key=JSON.stringify([line.batch,line.material]),prior=totals.get(key)||{weight:0,stockQty:0,knownQty:0};
    totals.set(key,{weight:prior.weight+Number(line.weight),stockQty:prior.stockQty===null||positive(line.stockQty)===null?null:prior.stockQty+Number(line.stockQty),knownQty:prior.knownQty+(positive(line.stockQty)||0)});
  }
  return [...totals].every(([key,move])=>{const [batch,material]=JSON.parse(key),row=rows.find(x=>x.batch===batch&&x.material===material);return (move.knownQty===0||row.remainingQty!==null&&move.knownQty<=row.remainingQty+1e-8)&&validStockMovement(move,row,true)});
}
function calculateOverviewWeights({orders=[],processing={},containers=[],sales=[],legacy=[]}={}){
  const result={receivedKg:0,inventoryKg:0,loadableKg:0,soldKg:0,shippedKg:0,lossKg:0,preparingKg:0,pendingWeightCount:0,partialCount:0,unreceivedCount:0,legacyCount:0,unlinkedCount:0,unknownSaleWeights:0,unknownShipWeights:0};
  const idSet=new Set(orders.filter(o=>o.id).map(o=>o.id));
  const shipped=containers.filter(c=>c.status==='已出貨').flatMap(c=>c.lines||[]);
  const old=legacy.filter(s=>['已出貨','已到港','完成'].includes(s.status));
  const preparing=containers.filter(c=>c.status==='備貨中').flatMap(c=>c.lines||[]);
  result.preparingKg=[...preparing,...legacy.filter(c=>c.status==='備貨中')].reduce((n,x)=>n+(positive(x.weight)||0),0);
  result.unlinkedCount=sales.filter(s=>!idSet.has(s.batch)).length+shipped.filter(s=>!idSet.has(s.batch)).length+old.filter(s=>!idSet.has(s.purchaseId)).length;
  const rows=calculateInventory({orders,processing,containers,sales,legacy});
  for(const order of orders){
    if(order.received!=='已入庫'){if(order.received==='部分入庫')result.partialCount++;else result.unreceivedCount++;continue}
    if(!order.id){result.pendingWeightCount++;continue}
    const raw=purchaseWeightKg(order);
    if(raw!==null)result.receivedKg+=raw;
    const entries=Array.isArray(processing[order.id])?processing[order.id]:[];
    const entryWeights=entries.map(e=>positive(e.weight)),used=entryWeights.reduce((n,v)=>n+(v||0),0);
    const invalidEntries=entryWeights.some(v=>v===null)||(raw!==null&&used>raw+1e-8);
    const loss=entries.filter(e=>e.kind==='損耗').reduce((n,e)=>n+(positive(e.weight)||0),0);
    result.lossKg+=loss;
    const sold=sales.filter(x=>x.batch===order.id),sent=shipped.filter(x=>x.batch===order.id),oldSent=old.filter(x=>x.purchaseId===order.id);
    if(oldSent.length)result.legacyCount++;
    result.soldKg+=sold.reduce((n,x)=>n+(positive(x.weight)||0),0);
    result.shippedKg+=[...sent,...oldSent].reduce((n,x)=>n+(positive(x.weight)||0),0);
    result.unknownSaleWeights+=sold.filter(x=>positive(x.weight)===null).length;
    result.unknownShipWeights+=[...sent,...oldSent].filter(x=>positive(x.weight)===null).length;
    const batchRows=rows.filter(r=>r.batch===order.id);
    const orphanMaterial=[...sold,...sent].some(x=>!batchRows.some(r=>r.material===x.material));
    const rawRow=batchRows.find(r=>r.material==='__raw__');
    const exhausted=!!rawRow&&rawRow.remainingQty===0&&!rawRow.bad;
    const moved=stockTotal([...sold,...sent,...oldSent],'weight');
    const remainder=raw===null||moved===null?null:raw-loss-moved;
    if(exhausted&&!invalidEntries&&!orphanMaterial){/* entire count-based original is gone; zero remains even without measured sale weight */}
    else if(invalidEntries||remainder===null||remainder < -1e-8){result.pendingWeightCount++}
    else result.inventoryKg+=Math.max(0,remainder);
    if(!invalidEntries&&!orphanMaterial&&!(remainder!==null&&remainder < -1e-8)){
      result.loadableKg+=batchRows.filter(r=>!r.bad&&r.remaining!==null).reduce((n,r)=>n+r.remaining,0);
    }
    if(orphanMaterial)result.unlinkedCount++;
  }
  return result;
}
if(typeof module!=='undefined')module.exports={calculateInventory,annualContainers,canShip,purchaseWeightKg,purchaseCount,rawPurchaseEditAllowed,validStockMovement,hasStock,stockLabel,calculateOverviewWeights};
