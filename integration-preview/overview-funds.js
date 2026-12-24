/* A compact display of the existing JPY funds calculation. */
(() => {
  const welcome=document.querySelector('#dashboard .welcome');if(!welcome)return;
  const style=document.createElement('style');style.textContent='.welcome{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.welcome-title{min-width:0}.overview-funds{border:1px solid #ded4f1;background:#fff;border-radius:14px;padding:11px 16px;min-width:210px;box-shadow:0 6px 22px #26135b0d}.overview-funds span{display:block;font-size:12px;color:#74758a}.overview-funds strong{display:block;color:#321877;font-size:23px;line-height:1.3}.overview-funds small{display:block;color:#74758a;font-size:11px}@media(max-width:500px){.welcome{align-items:flex-start}.overview-funds{width:100%}}';document.head.appendChild(style);
  const title=document.createElement('div');title.className='welcome-title';while(welcome.firstChild)title.appendChild(welcome.firstChild);welcome.appendChild(title);
  const box=document.createElement('div');box.id='overviewFunds';box.className='overview-funds';box.innerHTML='<span>目前可用資金（日圓）</span><strong></strong><small>已付款與已收款，依紀錄日期計算</small>';welcome.appendChild(box);
  function update(){let f=null,sales=[];try{f=JSON.parse(localStorage.getItem('kengo-integration-preview-funds-jpy-v1')||'null');sales=JSON.parse(localStorage.getItem('kengo-preview-domestic-sales-v1')||'[]')}catch{}const show=value=>{box.querySelector('strong').textContent=value;const tile=document.querySelector('#kpis .kpi:nth-child(2)');if(tile){tile.querySelector('span').textContent='目前可用採購資金';tile.querySelector('strong').textContent=value}};if(!f||!f.start||!Number.isFinite(Number(f.opening))){show('尚未設定');return}const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});if(f.start>day){show('期初日期尚未到');return}const balance=yenBalance({opening:f.opening,start:f.start,incomes:f.incomes||[],orders:db.orders,expenses:db.expenses,sales:Array.isArray(sales)?sales:[]});show(Number.isFinite(balance)?'¥ '+Number(balance).toLocaleString('zh-TW',{maximumFractionDigits:2}):'資料待確認')}
  const previous=dashboard;dashboard=function(){previous();update()};update();
})();

/* All-time stock weight is separate from monthly financial summaries. Read existing records only. */
(() => {
  const root=document.querySelector('#dashboard');if(!root)return;
  const style=document.createElement('style');style.textContent='.overview-stock{margin:14px 0}.overview-stock-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}.overview-stock-tile{background:#f6f3ff;border:1px solid #e6ddfb;border-radius:13px;padding:13px;min-width:0}.overview-stock-tile strong{display:block;color:#321877;font-size:clamp(18px,4.5vw,26px);line-height:1.25;overflow-wrap:anywhere}.overview-stock-tile span{font-size:12px;color:#595268}.overview-stock-detail{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:7px;margin-top:12px}.overview-stock-detail div{padding:6px 0;border-bottom:1px solid #ece7f4}.overview-stock-detail b{display:block}.overview-stock-warning{padding:9px 10px;background:#fff4df;color:#80570b;border-radius:9px;margin-top:10px;font-size:12px}@media(max-width:420px){.overview-stock-grid{gap:7px}.overview-stock-tile{padding:9px}}';document.head.appendChild(style);
  const block=document.createElement('article');block.id='overviewStock';block.className='card overview-stock';const welcome=root.querySelector('.welcome');block.style.cssText='flex:0 0 100%;width:100%;margin:0';if(welcome)welcome.appendChild(block);else root.insertBefore(block,root.querySelector('.grid'));
  const read=(key,fallback)=>{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)};
  const fmt=n=>Number(n).toLocaleString('zh-TW',{maximumFractionDigits:3})+' kg';
  function refresh(){
    try{
      const processing=read('kengo-integration-preview-processing-v1',{}),sales=read('kengo-preview-domestic-sales-v1',[]),containers=read('kengo-preview-containers-v1',[]);
      if(!processing||Array.isArray(processing)||typeof processing!=='object'||!Array.isArray(sales)||!Array.isArray(containers))throw Error('invalid stock records');
      const x=calculateOverviewWeights({orders:db.orders,processing,sales,containers,legacy:db.shipments});
      const detail=[['累計已入庫原始重量',x.receivedKg],['國內販售已扣重量',x.soldKg],['貨櫃已出貨重量',x.shippedKg],['已登記損耗重量',x.lossKg],['備貨中（尚未扣除）',x.preparingKg]];
      const warnings=[];
      if(x.pendingWeightCount)warnings.push(x.pendingWeightCount+' 筆已入庫的剩餘重量待核對，未計入庫存總重');
      if(x.partialCount)warnings.push(x.partialCount+' 筆部分入庫待核對，未計入');
      if(x.unreceivedCount)warnings.push(x.unreceivedCount+' 筆尚未入庫，未計入');
      if(x.legacyCount)warnings.push(x.legacyCount+' 筆有舊版出貨，未計入可裝櫃重量，請核對');
      if(x.unlinkedCount)warnings.push(x.unlinkedCount+' 筆出貨／販售連動待核對');
      if(x.unknownSaleWeights||x.unknownShipWeights)warnings.push((x.unknownSaleWeights+x.unknownShipWeights)+' 筆販售或出貨尚缺實際重量，重量明細僅列已確認部分');
      block.innerHTML='<div class="head"><div><h3>目前庫存重量</h3><span class="sub">全期間｜已確認重量，不受月份篩選影響</span></div></div><div class="overview-stock-grid"><div class="overview-stock-tile"><span>庫存剩餘總重</span><strong>'+fmt(x.inventoryKg)+'</strong><span>含待分揀、待處置的在庫商品</span></div><div class="overview-stock-tile"><span>可裝櫃商品總重</span><strong>'+fmt(x.loadableKg)+'</strong><span>直接出貨或已分類的可售材料</span></div></div><div class="overview-stock-detail">'+detail.map(([label,value])=>'<div><span class="sub">'+label+'</span><b>'+fmt(value)+'</b></div>').join('')+'</div><p class="sub">國內販售及確認出貨後自動扣減；備貨中貨櫃尚未扣除。重量足夠仍需核對貨櫃限制及商品體積。</p>'+(warnings.length?'<div class="overview-stock-warning">⚠ '+warnings.join('；')+'</div>':'');
    }catch{block.innerHTML='<h3>目前庫存重量</h3><p class="sub">庫存資料讀取失敗，請先核對，暫不顯示重量合計。</p>'}
  }
  const previous=dashboard;dashboard=function(){previous();refresh()};
  window.addEventListener('kengo-processing-change',refresh);window.addEventListener('kengo-sales-change',refresh);refresh();
})();

function buildDailyReport({date,orders=[],expenses=[],sales=[],containers=[],legacy=[],stock=null,sections=['purchase','domestic','shipment','expense','stock']}={}){
  const available=['purchase','domestic','shipment','expense','stock'];
  const selected=new Set(Array.isArray(sections)?sections.filter(x=>available.includes(x)):available);
  if(!selected.size)return '';
  const number=x=>x===undefined||x===null||String(x).trim()===''?null:(Number.isFinite(Number(x))?Number(x):null);
  const fmt=n=>Number(n).toLocaleString('zh-TW',{maximumFractionDigits:3});
  const yen=n=>n===null?'金額待確認':'¥'+fmt(n);
  const weight=n=>n===null?'重量待確認':fmt(n)+' kg';
  const quantity=(n,unit)=>n===null?'數量待確認':fmt(n)+' '+(unit||'未設定');
  const sum=(a,f)=>a.reduce((s,x)=>s+(f(x)??0),0);
  const calc=(q,p)=>number(q)===null||number(p)===null?null:number(q)*number(p);
  const settled=['已出貨','已到港','完成'];
  const todayOrders=orders.filter(o=>o.date===date),todayExpenses=expenses.filter(e=>e.date===date),todaySales=sales.filter(s=>s.date===date),receipts=sales.filter(s=>s.paid&&s.paidDate===date);
  const todayContainers=containers.filter(c=>c.date===date),todayLegacy=legacy.filter(c=>c.date===date);
  const out=['【建剛貿易｜每日營運紀錄】',date+'（日本時間）',''];
  const line=(x)=>out.push('・'+x);
  const labels=['一','二','三','四','五'];let sectionIndex=0;
  const heading=text=>{if(sectionIndex)out.push('');out.push(labels[sectionIndex++]+'、'+text)};
  if(selected.has('purchase')){
  heading('採購進貨｜'+todayOrders.length+' 筆｜已確認合計 '+yen(sum(todayOrders,o=>calc(o.qty,o.unit))));
  if(!todayOrders.length)line('無紀錄');
  for(const o of todayOrders)line([o.supplier||'未填商家',o.item||'未填商品',quantity(number(o.qty),o.unitType),weight(purchaseWeightKg(o)),yen(calc(o.qty,o.unit))].join('｜'));
  const unknownOrders=todayOrders.filter(o=>purchaseWeightKg(o)===null).length;
  if(todayOrders.some(o=>calc(o.qty,o.unit)===null))out.push('部分採購金額待確認。');
  if(todayOrders.length)out.push('已確認採購原始重量：'+weight(sum(todayOrders,purchaseWeightKg))+(unknownOrders?'（另 '+unknownOrders+' 筆重量待確認）':''));
  }
  if(selected.has('domestic')){
  heading('國內販售｜'+todaySales.length+' 筆｜已確認合計 '+yen(sum(todaySales,s=>calc(s.saleQty??s.weight,s.unit))));
  if(!todaySales.length)line('無紀錄');
  for(const s of todaySales)line([s.batch||'未填單號',s.materialName||'未填品項',s.buyer||'未填買家',quantity(number(s.saleQty??s.weight),saleUnitType(s))+' × '+yen(number(s.unit)),yen(calc(s.saleQty??s.weight,s.unit)),weight(number(s.weight)),s.paid?'已收款':'待收款'].join('｜'));
  if(todaySales.some(s=>calc(s.saleQty??s.weight,s.unit)===null))out.push('部分販售金額待確認。');
  out.push('當日實際售款收入（按收款日期）：'+yen(sum(receipts,s=>calc(s.saleQty??s.weight,s.unit)))+'／'+receipts.length+' 筆');
  }
  if(selected.has('shipment')){
  heading('貨櫃出貨｜'+todayContainers.length+' 筆新版，'+todayLegacy.length+' 筆舊版');
  if(!todayContainers.length&&!todayLegacy.length)line('無紀錄');
  let sentKg=0,preparingKg=0,missingShip=0;
  for(const c of todayContainers){line((c.number||'未填貨櫃號碼')+'｜'+(c.destination||'未填目的地')+'｜'+(c.status||'狀態待確認'));for(const x of c.lines||[]){const w=number(x.weight);out.push('  '+[x.batch||'未連動採購單',x.name||'未填品項',weight(w)].join('｜'));if(w===null)missingShip++;else if(settled.includes(c.status))sentKg+=w;else if(c.status==='備貨中')preparingKg+=w}}
  for(const c of todayLegacy){const w=number(c.weight);line([c.container||c.id||'未填貨櫃號碼',c.destination||'未填目的地',c.purchaseId||'未連動採購單',c.contents||'未填品項',weight(w),c.status||'狀態待確認','舊版'].join('｜'));if(w===null)missingShip++;else if(settled.includes(c.status))sentKg+=w;else if(c.status==='備貨中')preparingKg+=w}
  out.push('已出貨重量：'+weight(sentKg)+'｜備貨中：'+weight(preparingKg)+(missingShip?'｜'+missingShip+' 筆重量待確認':''));
  }
  if(selected.has('expense')){
  heading('一般開支｜'+todayExpenses.length+' 筆');
  const currency=x=>x.currency||'JPY',cc=(v,c)=>v===null?'金額待確認':(c==='JPY'?'¥':c==='TWD'?'NT$':c+' ')+fmt(v);
  if(!todayExpenses.length)line('無紀錄');
  for(const e of todayExpenses)line([e.category||'其他',e.name||'未填項目',...(e.merchant?['商家：'+e.merchant]:[]),cc(number(e.amount),currency(e)),e.payment||'付款待確認',...(e.paymentMethod?['方式：'+e.paymentMethod]:[])].join('｜'));
  for(const c of [...new Set(todayExpenses.map(currency))])out.push('開支合計（'+c+'）：'+cc(sum(todayExpenses.filter(e=>currency(e)===c),e=>number(e.amount)),c));
  if(todayExpenses.some(e=>number(e.amount)===null))out.push('部分開支金額待確認。');
  }
  if(selected.has('stock')){
    heading('目前庫存快照（產生日報當下、非歷史月底）');
    if(stock){out.push('庫存剩餘總重（已確認）：'+weight(stock.inventoryKg),'可裝櫃商品重量（已確認）：'+weight(stock.loadableKg));if(stock.pendingWeightCount||stock.partialCount||stock.legacyCount||stock.unlinkedCount)out.push('備註：部分庫存重量或入庫／出貨連動待核對，不列入未確認重量。')}else line('庫存資料待確認');
  }
  if(selected.has('domestic')||selected.has('expense'))out.push('','※ 按單據日期彙整；未付款／未收款不等於現金支出／收入。');
  return out.join('\n');
}
/* On-device daily text report. It reads records, never uploads or changes them. */
(() => {
  const root=document.querySelector('#dashboard');if(!root)return;
  const panel=document.createElement('article');panel.className='card';panel.id='dailyTextReport';panel.style.margin='12px 0';
  panel.innerHTML='<div class="head"><div><h3>每日營運文字日報</h3><span class="sub">採購、出貨、國內販售與一般開支，依日期統整</span></div></div><div class="form"><label class="field">日報日期（日本時間）<input type="date" id="dailyReportDate"></label><fieldset class="field full" style="border:1px solid #e5e0ed;border-radius:10px;padding:12px"><legend>勾選日報內容（可複選）</legend><div style="display:flex;flex-wrap:wrap;gap:12px 18px"><label style="display:flex;align-items:center;gap:6px;margin:0"><input type="checkbox" class="daily-report-section" value="purchase" checked style="width:20px;height:20px;min-height:20px;accent-color:#321877">採購進貨</label><label style="display:flex;align-items:center;gap:6px;margin:0"><input type="checkbox" class="daily-report-section" value="domestic" checked style="width:20px;height:20px;min-height:20px;accent-color:#321877">國內販售</label><label style="display:flex;align-items:center;gap:6px;margin:0"><input type="checkbox" class="daily-report-section" value="shipment" checked style="width:20px;height:20px;min-height:20px;accent-color:#321877">貨櫃出貨</label><label style="display:flex;align-items:center;gap:6px;margin:0"><input type="checkbox" class="daily-report-section" value="expense" checked style="width:20px;height:20px;min-height:20px;accent-color:#321877">一般開支</label><label style="display:flex;align-items:center;gap:6px;margin:0"><input type="checkbox" class="daily-report-section" value="stock" checked style="width:20px;height:20px;min-height:20px;accent-color:#321877">目前庫存快照</label></div></fieldset><div class="actions"><button type="button" class="btn primary" id="makeDailyReport">一鍵產生文字日報</button><button type="button" class="btn" id="copyDailyReport" disabled>複製日報</button><button type="button" class="btn" id="exportPrivateBackup">下載完整帳務備份</button></div></div><textarea id="dailyReportText" readonly rows="12" style="width:100%;padding:12px;border:1px solid #ded4f1;border-radius:10px;resize:vertical;font:14px/1.6 system-ui,sans-serif" aria-label="每日營運文字日報" placeholder="選擇日期後產生文字日報"></textarea><p class="sub" id="dailyReportStatus">報告於本機產生，不會自動上傳或更改帳務資料。</p>';
  const kpis=root.querySelector('#kpis');const reportHost=kpis?.parentElement||root;reportHost.insertBefore(panel,kpis||null);
  const date=panel.querySelector('#dailyReportDate'),output=panel.querySelector('#dailyReportText'),status=panel.querySelector('#dailyReportStatus'),copy=panel.querySelector('#copyDailyReport');
  date.value=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});
  function read(key,fallback){const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)}
  panel.querySelector('#makeDailyReport').onclick=()=>{
    if(!date.value){status.textContent='請先選擇日期。';return}
    const sections=[...panel.querySelectorAll('.daily-report-section:checked')].map(x=>x.value);
    if(!sections.length){output.value='';copy.disabled=true;status.textContent='請至少勾選一項日報內容。';return}
    try{
      const needStock=sections.includes('stock'),processing=needStock?read('kengo-integration-preview-processing-v1',{}):{},sales=needStock||sections.includes('domestic')?read('kengo-preview-domestic-sales-v1',[]):[],containers=needStock||sections.includes('shipment')?read('kengo-preview-containers-v1',[]):[];
      if(!processing||Array.isArray(processing)||typeof processing!=='object'||!Array.isArray(sales)||!Array.isArray(containers))throw Error('invalid records');
      const stock=needStock?calculateOverviewWeights({orders:db.orders,processing,sales,containers,legacy:db.shipments}):null;
      output.value=buildDailyReport({date:date.value,orders:db.orders,expenses:db.expenses,sales,containers,legacy:db.shipments,stock,sections});copy.disabled=false;status.textContent='已產生，可複製傳送。';
    }catch{output.value='';copy.disabled=true;status.textContent='資料讀取失敗，請先核對原始紀錄。'}
  };
  copy.onclick=async()=>{if(!output.value)return;try{await navigator.clipboard.writeText(output.value);status.textContent='已複製日報。'}catch{output.focus();output.select();status.textContent='已選取日報文字，請使用系統的複製功能。'}};
  panel.querySelector('#exportPrivateBackup').onclick=()=>{
    try{
      const businessKeys=['kengo-integration-preview-db-v1','kengo-integration-preview-processing-v1','kengo-preview-completed-work-v1','kengo-preview-domestic-sales-v1','kengo-preview-containers-v1','kengo-integration-preview-funds-jpy-v1','kengo-preview-fund-exchange-v1'];
      const records={};for(const key of businessKeys){const value=localStorage.getItem(key);if(value!==null)records[key]=JSON.parse(value)}
      if(!Object.prototype.hasOwnProperty.call(records,'kengo-integration-preview-db-v1'))records['kengo-integration-preview-db-v1']=db;
      const payload={schema:'kengo-business-backup-v1',createdAt:new Date().toISOString(),records};
      const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='建剛貿易_私人帳務備份_'+new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'})+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      status.textContent='已產生私人備份。含帳務資料，請勿公開分享。';
    }catch{status.textContent='備份失敗，原資料未更動，請重新嘗試。'}
  };
  const resetReport=()=>{output.value='';copy.disabled=true;status.textContent='請重新產生所選內容的日報。'};date.onchange=resetReport;panel.querySelectorAll('.daily-report-section').forEach(x=>x.onchange=resetReport);
})();
