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
  const block=document.createElement('article');block.id='overviewStock';block.className='card overview-stock';root.insertBefore(block,root.querySelector('.grid'));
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
