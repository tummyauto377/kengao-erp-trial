/* Extra expense fields and searchable local partner records. */
(()=>{
  const form=document.querySelector('#editorForm'), master=document.querySelector('#master');
  const readSales=()=>{try{const raw=localStorage.getItem('kengo-preview-domestic-sales-v1'),rows=raw?JSON.parse(raw):[];return Array.isArray(rows)?rows:[]}catch{return []}};
  const profiles=()=>partnerProfiles({orders:db.orders||[],sales:readSales(),suppliers:db.suppliers||[]});
  const opts=(select,values,selected='',placeholder='請選擇')=>{
    select.replaceChildren();
    const blank=document.createElement('option');blank.value='';blank.textContent=placeholder;select.appendChild(blank);
    for(const value of values){const opt=document.createElement('option');opt.value=value;opt.textContent=value;select.appendChild(opt)}
    select.value=values.includes(selected)?selected:'';
  };
  function attachPartnerPicker(input){
    const label=input.closest('label'),field=document.createElement('label'),select=document.createElement('select');
    field.className='field';field.append('快速選擇既有商家（也可直接輸入新名稱）',select);
    function refresh(){
      const names=profiles().map(p=>p.name),matching=names.find(n=>partnerNameKey(n)===partnerNameKey(input.value));
      opts(select,names,matching||'','選擇既有商家（選填）');
    }
    select.onchange=()=>{if(select.value){input.value=select.value;input.dispatchEvent(new Event('input',{bubbles:true}))}};
    input.addEventListener('input',()=>{const name=[...select.options].find(o=>o.value&&partnerNameKey(o.value)===partnerNameKey(input.value));select.value=name?.value||''});
    label.after(field);refresh();return refresh;
  }
  const open=window.openEdit;
  window.openEdit=(type,index=-1)=>{
    if(type!=='orders')document.querySelector('#editorFields').oninput=null;
    open(type,index);
    if(type==='orders'){attachPartnerPicker(form.elements.supplier);return}
    if(type!=='expenses')return;
    const old=index>=0?db.expenses[index]:{},select=form.elements.category,method=form.elements.paymentMethod;
    const populate=selected=>opts(select,expenseCategories(db),selected,'請選擇支出分類');
    populate(old?.category||'');select.required=true;
    if(method){const values=['現金','信用卡','轉帳','電子支付','其他'];if(old?.paymentMethod&&!values.includes(old.paymentMethod))values.push(old.paymentMethod);opts(method,values,old?.paymentMethod||'','未填（選填）')}
    const add=document.createElement('button');add.type='button';add.className='btn';add.textContent='＋ 自訂分類';
    add.onclick=()=>{
      const raw=prompt('新增支出分類名稱（將保留供下次使用）');if(raw===null)return;
      const before=JSON.stringify(db.expenseCategories??null),name=addExpenseCategory(db,raw);
      if(!name)return alert('請輸入有效的分類名稱（最多 64 字）。');
      if(JSON.stringify(db.expenseCategories??null)!==before)save();
      populate(name);
    };
    select.closest('label').appendChild(add);
  };
  const saleInput=document.querySelector('#domesticForm input[name="buyer"]');
  if(saleInput){const refresh=attachPartnerPicker(saleInput);document.querySelector('#newDomesticSale').addEventListener('click',refresh,true)}
  const card=document.createElement('article');card.className='card';card.style.marginTop='16px';
  card.innerHTML='<div class="head"><div><h3>往來商家／客戶檔案</h3><p class="sub">採購及國內販售後自動整理，不必重複建立商家。既有紀錄亦會顯示。</p></div></div><div class="partner-filter"><input id="partnerSearch" class="search" placeholder="商家名稱、品項或採購單號" aria-label="搜尋往來商家"><select id="partnerRole" class="search" aria-label="往來類型"><option value="all">全部往來商家</option><option value="supplier">採購供應商</option><option value="buyer">販售買家</option></select></div><p class="sub">全期間交易；資料依商家名稱比對，同名歸在一起。未填商家名稱的交易不列入。</p><div id="partnerRows"></div>';
  master.appendChild(card);
  const style=document.createElement('style');style.textContent='.partner-filter{display:flex;gap:8px;flex-wrap:wrap}.partner-filter .search{flex:1 1 160px;min-width:0}.partner-entry{border:1px solid var(--line);border-radius:12px;margin-top:10px;padding:12px}.partner-entry summary{cursor:pointer;list-style:revert;overflow-wrap:anywhere}.partner-entry summary b{font-size:16px}.partner-entry summary .tag{margin:4px 0 4px 6px}.partner-totals{display:flex;gap:10px;flex-wrap:wrap;padding:12px 0}.partner-totals span{border:1px solid var(--line);border-radius:9px;padding:8px 12px;background:#faf9fc}.partner-entry .table-card{box-shadow:none}.partner-entry td{vertical-align:top}';document.head.appendChild(style);
  const yenFmt=value=>value===null?'待確認':'¥ '+Number(value).toLocaleString('zh-TW',{maximumFractionDigits:2});
  function drawPartners(){
    const rows=document.querySelector('#partnerRows'),query=partnerNameKey(document.querySelector('#partnerSearch').value),role=document.querySelector('#partnerRole').value;
    const expanded=new Set([...rows.querySelectorAll('details[open]')].map(d=>d.dataset.key));
    const list=profiles().filter(p=>(role==='all'||p[role])&&(!query||p.key.includes(query)||p.transactions.some(t=>partnerNameKey(t.item).includes(query)||partnerNameKey(t.id).includes(query))));
    rows.innerHTML=list.map(p=>`<details class="partner-entry" data-key="${esc(p.key)}" ${expanded.has(p.key)?'open':''}><summary><b>${esc(p.name)}</b>${p.supplier?'<span class="tag">供應商</span>':''}${p.buyer?'<span class="tag ok">買家</span>':''}<span class="sub">　採購 ${p.purchaseCount} 筆 · 販售 ${p.saleCount} 筆</span></summary><div class="partner-totals"><span>累計採購 <b>${yenFmt(p.purchaseTotal)}</b>${p.unknownPurchase?'（另 '+p.unknownPurchase+' 筆待確認）':''}</span><span>累計販售 <b>${yenFmt(p.saleTotal)}</b>${p.unknownSale?'（另 '+p.unknownSale+' 筆待確認）':''}</span></div>${p.transactions.length?'<div class="table-card"><table><thead><tr><th>日期</th><th>類型</th><th>採購單／品項</th><th>數量</th><th class="right">金額</th><th>收付款狀態</th></tr></thead><tbody>'+p.transactions.map(t=>`<tr><td>${esc(t.date)}</td><td>${esc(t.type)}</td><td>${esc(t.id)}<br>${esc(t.item)}</td><td>${esc(t.qty??'待確認')} ${esc(t.unitType)}</td><td class="right">${yenFmt(t.amount)}</td><td>${esc(t.status)}${t.paidDate?'<br>'+esc(t.paidDate):''}</td></tr>`).join('')+'</tbody></table></div>':'<p class="sub">尚無交易紀錄。</p>'}</details>`).join('')||'<p class="empty">沒有符合條件的往來商家。</p>';
  }
  document.querySelector('#partnerSearch').oninput=drawPartners;document.querySelector('#partnerRole').onchange=drawPartners;
  const oldMasters=masters;masters=function(){oldMasters();drawPartners()};
  window.addEventListener('kengo-sales-change',drawPartners);
  document.querySelector('#exportExpenses').onclick=()=>csv('每日支出_日圓.csv',['單號','日期','項目','分類','商家','金額（日圓）','付款狀態','付款方式','備註'],db.expenses.filter(x=>!x.currency||x.currency==='JPY').map(x=>[x.id,x.date,x.name,x.category,x.merchant||'',x.amount,x.payment,x.paymentMethod||'',x.note]));
  drawPartners();
})();
