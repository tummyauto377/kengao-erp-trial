/* Trial features: amounts and records remain in this browser only. */
(() => {
  const key='kengo-integration-preview-funds-jpy-v1';
  const getFunds=()=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
  const setFunds=x=>localStorage.setItem(key,JSON.stringify(x));
  const dashboardNode=document.querySelector('#dashboard');
  const panel=document.createElement('article');
  panel.className='card'; panel.style.marginTop='16px';
  panel.innerHTML='<div class="head"><h3>持有成本與日圓採購資金</h3><button type="button" class="btn" id="fundSetup">設定日圓期初資金</button></div><div id="costSummary"></div><div class="actions"><button type="button" class="btn" id="fundIncome">＋ 新增其他日圓收入</button></div><div id="incomeRows"></div><p class="sub">日圓資金依期初日期起的採購日、支出日及實際收款日計算；僅計入全額已付款／已收款。其他收入請勿重複登錄銷售收款。不含貨櫃運費。舊的台幣期初資金設定不自動換算，請重新設定日圓期初餘額。</p>';
  dashboardNode.appendChild(panel);
  const oldDashboard=dashboard;
  dashboard=function(){
    oldDashboard(); const f=getFunds(), stock=inventory(db.orders.map(o=>({...o,fx:1})),db.shipments);
    const partial=[...db.orders,...db.expenses].filter(x=>x.payment==='部分付款' && (!f||x.date>=f.start)).length;
    let sales=[];try{sales=JSON.parse(localStorage.getItem('kengo-preview-domestic-sales-v1')||'[]')}catch{};
    const balance=f?yenBalance({opening:f.opening,start:f.start,incomes:f.incomes||[],orders:db.orders,expenses:db.expenses,sales}):null;
    document.querySelector('#costSummary').innerHTML=`<div class="record"><span>原採購持有成本（已知部分，未扣新版貨櫃或國內販售）</span><b>¥ ${money(stock.total)}</b></div><div class="record"><span>目前可用採購資金（日圓）</span><b>${balance===null?'尚未設定日圓期初資金':'¥ '+money(balance)}</b></div>`+(stock.uncertain.length?`<p class="sub">⚠ ${stock.uncertain.length} 筆採購有部分入庫、出貨數量缺漏或數量不符，尚未計入成本；請先補正。</p>`:'')+(partial?`<p class="sub">⚠ ${partial} 筆部分付款尚未扣除，請人工確認。</p>`:'');
    document.querySelector('#incomeRows').innerHTML=f?(f.incomes||[]).map((x,i)=>`<div class="record"><span>其他日圓收入 ${esc(x.date)}</span><span>¥ ${money(x.amount)}　<button class="btn danger" type="button" data-income="${i}">刪除</button></span></div>`).join(''):'';
  };
  panel.addEventListener('click',e=>{
    if(e.target.id==='fundSetup'){
      const f=getFunds();const date=prompt('期初餘額日期（YYYY-MM-DD）\n只計入這一天及之後的紀錄。',f?.start||today());if(date===null)return;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return alert('日期格式不正確');
      const raw=prompt('輸入期初可用資金（日圓）',f?.opening??'');if(raw===null)return;
      if(raw.trim()===''||!Number.isFinite(Number(raw))||Number(raw)<0)return alert('請輸入有效的非負金額');
      setFunds({start:date,opening:Number(raw),incomes:f?.incomes||[]});dashboard();
    }
    if(e.target.id==='fundIncome'){
      const f=getFunds();if(!f)return alert('請先設定期初資金');
      const date=prompt('收入日期（YYYY-MM-DD）',today());if(date===null)return;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<f.start)return alert('日期格式不正確或早於期初日期');
      const raw=prompt('其他收入金額（日圓；請勿重複輸入國內販售收款）');if(raw===null)return;if(raw.trim()===''||!Number.isFinite(Number(raw))||Number(raw)<=0)return alert('請輸入大於零的金額');
      (f.incomes??=[]).push({date,amount:Number(raw)});setFunds(f);dashboard();
    }
    if(e.target.dataset.income!==undefined){const f=getFunds();if(confirm('確定刪除這筆收入嗎？')){f.incomes.splice(Number(e.target.dataset.income),1);setFunds(f);dashboard()}}
  });
  schema.shipments.splice(schema.shipments.length-1,0,['quantity','本次出貨數量（與採購單相同單位）','number']);
  const originalOpen=window.openEdit;
  window.openEdit=(type,index=-1)=>{
    originalOpen(type,index);
    const select=document.querySelector('#editorFields select[name="payment"]');
    if(select){
      const label=select.closest('label');select.style.display='none';
      const check=document.createElement('input');check.type='checkbox';check.checked=select.value==='已付款';check.style.cssText='width:22px;min-height:22px;accent-color:#321877';
      const text=document.createElement('span');text.textContent=select.value==='部分付款'?'舊資料為部分付款，請確認後勾選或取消':'勾選代表全額已付款';
      label.append(check,text);check.onchange=()=>{select.value=check.checked?'已付款':'未付款'};
    }
  };
  const form=document.querySelector('#editorForm'), originalSubmit=form.onsubmit;
  form.onsubmit=function(e){
    if(editing.type==='shipments'){
      const values=new FormData(form),status=values.get('status'),id=values.get('purchaseId'),qty=values.get('quantity');
      if(['已出貨','已到港','完成'].includes(status)){
        const order=db.orders.find(o=>o.id===id),nq=Number(qty);
        if(!order||qty===''||!Number.isFinite(nq)||nq<=0){e.preventDefault();return alert('請選擇採購單並輸入大於零的出貨數量。')}
        const other=db.shipments.filter((x,i)=>i!==editing.index&&x.purchaseId===id&&['已出貨','已到港','完成'].includes(x.status));
        if(other.some(x=>x.quantity==null||x.quantity==='')){e.preventDefault();return alert('此採購單有舊出貨資料未填數量，請先補正。')}
        if(other.reduce((sum,x)=>sum+Number(x.quantity),0)+nq>Number(order.qty)){e.preventDefault();return alert('出貨數量超過採購數量。')}
      }
    }
    return originalSubmit.call(this,e);
  };
  const toolbar=document.querySelector('#expenses .toolbar'), scan=document.createElement('button'), file=document.createElement('input');
  scan.className='btn';scan.type='button';scan.textContent='📷 拍照掃描收據';file.type='file';file.accept='image/*';file.setAttribute('capture','environment');file.hidden=true;toolbar.append(scan,file);scan.onclick=()=>file.click();
  file.onchange=async()=>{
    const image=file.files?.[0];if(!image)return;scan.disabled=true;scan.textContent='辨識中，首次載入可能較久…';
    try{
      if(!window.Tesseract) await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';s.onload=resolve;s.onerror=reject;document.head.appendChild(s)});
      const result=await window.Tesseract.recognize(image,'jpn+chi_tra+eng');
      const data=parseReceipt(result.data.text);window.openEdit('expenses');const f=document.querySelector('#editorForm');
      if(data.date)f.elements.date.value=data.date;if(data.name)f.elements.name.value=data.name;if(data.amount)f.elements.amount.value=data.amount;
      alert('辨識完成。請核對日期、項目、金額與幣別（本系統支出為日圓），確認後按儲存。照片不會附加至支出紀錄。');
    }catch(err){alert('無法辨識收據，請檢查網路後重試，或手動新增支出。')}
    finally{scan.disabled=false;scan.textContent='📷 拍照掃描收據';file.value=''}
  };
  dashboard();
})();

