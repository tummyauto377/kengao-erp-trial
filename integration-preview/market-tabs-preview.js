/* Prototype only. International charts are provided by TradingView. */
(() => {
  const dashboard=document.querySelector('#dashboard');
  const market=document.querySelector('#marketOpen')?.closest('article');
  if(!dashboard||!market)return;
  const style=document.createElement('style');
  style.textContent='.overview-tabs{display:flex;gap:8px;overflow-x:auto;margin:16px 0}.overview-tabs button{white-space:nowrap}.overview-tabs button[aria-selected="true"]{background:#321877;color:white;border-color:#321877}.overview-pane[hidden]{display:none}.chart-note{font-size:13px;color:#6e6579}.chart-frame{height:520px;margin:14px 0}.chart-frame iframe{width:100%;height:100%;border:0}.chart-select{min-height:42px;border:1px solid #e7e5ee;border-radius:9px;padding:8px;max-width:100%}@media(max-width:700px){.chart-frame{height:410px}.overview-tabs button{font-size:13px;padding:8px}}';
  document.head.appendChild(style);
  const tabbar=document.createElement('div');tabbar.className='overview-tabs';tabbar.setAttribute('role','tablist');tabbar.setAttribute('aria-label','總覽分頁');
  tabbar.innerHTML='<button class="btn" role="tab" aria-selected="true" data-overview="summary">營運總覽</button><button class="btn" role="tab" aria-selected="false" data-overview="chart">國際金屬日線</button><button class="btn" role="tab" aria-selected="false" data-overview="vendors">各家業者報價</button>';
  const summary=document.createElement('div');summary.className='overview-pane';summary.dataset.pane='summary';
  [...dashboard.children].filter(node=>node!==market).forEach(node=>summary.appendChild(node));
  const chart=document.createElement('article');chart.className='card overview-pane';chart.dataset.pane='chart';chart.hidden=true;
  chart.innerHTML='<div class="head"><div><h3>國際金屬行情走勢</h3><span class="sub">日線圖，數據由 TradingView 第三方提供</span></div><label><span class="sub">選擇金屬 </span><select class="chart-select" id="metalChart"><option value="CAPITALCOM:XCUUSD">銅（Capital.com）</option><option value="COMEX:ALI1!">鋁（COMEX 期貨）</option><option value="COMEX:TIO1!">鐵礦砂（COMEX 期貨）</option><option value="SHFE:SS1!">不鏽鋼（上海期貨）</option><option value="SHFE:NI1!">鎳（上海期貨）</option><option value="OANDA:XAUUSD">黃金（OANDA）</option><option value="OANDA:XAGUSD">白銀（OANDA）</option><option value="OANDA:XPTUSD">白金（OANDA）</option><option value="OANDA:XPDUSD">鈀（OANDA）</option></select></label></div><p class="chart-note">參考國際金融市場行情，可能延遲，交易時段及報價單位依圖表顯示；不等於回收業者的實際買取價。鐵礦砂不等於廢鐵，不鏽鋼期貨不等於各牌號廢料價；上海期貨資料可能需要 TradingView 帳號。</p><div class="chart-frame" id="chartFrame"><p class="chart-note">開啟本分頁後載入圖表，需要網路。</p></div><a id="chartFallback" href="https://www.tradingview.com/symbols/XCUUSD/" target="_blank" rel="noopener">圖表無法載入？開啟 TradingView 原網站</a>';
  const vendors=document.createElement('div');vendors.className='overview-pane';vendors.dataset.pane='vendors';vendors.hidden=true;
  const rare=document.createElement('article');rare.className='card';rare.innerHTML='<div class="head"><div><h3>日本特殊・稀有金屬參考報價</h3><span class="sub">大阪ヒラノヤ｜日圓／公斤，含稅｜來源標示：2026/12/12 09:00</span></div></div><p class="chart-note">以下為測試用的指定時間快照，不會每日自動更新；品相與成分會影響報價，採購前請點擊來源確認最新價格。</p><div class="table-card"><table><thead><tr><th>品項（日本業者名稱）</th><th class="right">參考價格</th></tr></thead><tbody><tr><td>超硬（硬質合金）</td><td class="right">¥7,000/kg</td></tr><tr><td>純チタン（純鈦）</td><td class="right">¥270/kg</td></tr><tr><td>モリブデン（鉬）</td><td class="right">¥7,000/kg</td></tr><tr><td>タンタル（鉭）</td><td class="right">¥25,000/kg</td></tr><tr><td>純ニッケル（純鎳）</td><td class="right">¥2,250/kg</td></tr><tr><td>ニクロム１種（鎳鉻合金）</td><td class="right">¥1,600/kg</td></tr></tbody></table></div><p><a href="https://hiranoyasan.com/all-items/special_metal_scrap/" target="_blank" rel="noopener">查看大阪ヒラノヤ最新原始報價 ↗</a></p>';
  vendors.append(rare,market);
  dashboard.append(tabbar,summary,chart,vendors);
  let loaded=false;
  function loadChart(){
    const select=document.querySelector('#metalChart'),container=document.querySelector('#chartFrame');
    container.textContent='';
    const widget=document.createElement('div');widget.className='tradingview-widget-container';widget.style.cssText='height:100%;width:100%';
    const slot=document.createElement('div');slot.className='tradingview-widget-container__widget';slot.style.cssText='height:100%;width:100%';widget.appendChild(slot);
    const script=document.createElement('script');script.src='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';script.async=true;script.text=JSON.stringify({autosize:true,symbol:select.value,interval:'D',timezone:'Asia/Taipei',theme:'light',style:'3',locale:'zh_TW',allow_symbol_change:true,calendar:false,hide_side_toolbar:true,support_host:'https://www.tradingview.com'});script.onerror=()=>{container.textContent='圖表載入失敗，請使用下方連結或檢查網路。'};widget.appendChild(script);container.appendChild(widget);
    const pages={'CAPITALCOM:XCUUSD':'https://www.tradingview.com/symbols/XCUUSD/','COMEX:ALI1!':'https://www.tradingview.com/symbols/COMEX-ALI1%21/','COMEX:TIO1!':'https://www.tradingview.com/symbols/COMEX-TIO1%21/','SHFE:SS1!':'https://www.tradingview.com/symbols/SHFE-SS1%21/','SHFE:NI1!':'https://www.tradingview.com/symbols/SHFE-NI1%21/','OANDA:XAUUSD':'https://www.tradingview.com/symbols/XAUUSD/','OANDA:XAGUSD':'https://www.tradingview.com/symbols/XAGUSD/','OANDA:XPTUSD':'https://www.tradingview.com/symbols/XPTUSD/','OANDA:XPDUSD':'https://www.tradingview.com/symbols/XPDUSD/'};document.querySelector('#chartFallback').href=pages[select.value];loaded=true;
  }
  tabbar.addEventListener('click',e=>{const button=e.target.closest('[data-overview]');if(!button)return;tabbar.querySelectorAll('[role=tab]').forEach(x=>x.setAttribute('aria-selected',String(x===button)));dashboard.querySelectorAll('.overview-pane').forEach(x=>{x.hidden=x.dataset.pane!==button.dataset.overview});if(button.dataset.overview==='chart'&&!loaded)loadChart()});
  document.querySelector('#metalChart').addEventListener('change',loadChart);
})();
