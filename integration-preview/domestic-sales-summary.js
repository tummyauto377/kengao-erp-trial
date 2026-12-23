/* Sale totals are income, not a replacement for inventory-cost accounting. */
(() => {
  const key='kengo-preview-domestic-sales-v1';
  const fmt=x=>Number(x).toLocaleString('zh-TW',{maximumFractionDigits:2});
  function refresh(){
    let all=[];try{const value=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(value))all=value}catch{}
    const valid=all.filter(s=>Number.isFinite(Number(s.weight))&&Number.isFinite(Number(s.unit)));
    const month=document.querySelector('#reportMonth').value, current=valid.filter(s=>String(s.date||'').slice(0,7)===month);
    const sum=a=>a.reduce((v,s)=>v+Number(s.weight)*Number(s.unit),0),received=current.filter(s=>s.paid),unpaid=current.filter(s=>!s.paid);
    let box=document.querySelector('#domesticSalesSummary');if(!box){box=document.createElement('div');box.id='domesticSalesSummary';document.querySelector('#monthRecords').appendChild(box)}
    box.innerHTML=`<div class="record"><span>本月國內販售金額（日圓）</span><b>¥ ${fmt(sum(current))}</b></div><div class="record"><span>本月販售：已收款／待收款</span><b>¥ ${fmt(sum(received))} ／ ¥ ${fmt(sum(unpaid))}</b></div><div class="record"><span>國內販售累計金額（日圓）</span><b>¥ ${fmt(sum(valid))}</b></div><p class="sub">按販售日期統計，不是利潤；已收款依各筆目前收款狀態顯示，不代表該月實際收款額。</p>`;
  }
  const previous=dashboard;dashboard=function(){previous();refresh()};refresh();
})();
