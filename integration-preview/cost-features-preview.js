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
  const toolbar=document.querySelector('#expenses .toolbar'),scan=document.createElement('button'),gallery=document.createElement('button'),file=document.createElement('input');
  scan.className=gallery.className='btn';scan.type=gallery.type='button';scan.textContent='📷 拍照掃描收據';gallery.textContent='選擇照片辨識';file.type='file';file.accept='image/*';file.hidden=true;toolbar.append(scan,gallery,file);
  scan.onclick=()=>{file.setAttribute('capture','environment');file.click()};gallery.onclick=()=>{file.removeAttribute('capture');file.click()};
  async function prepareReceiptImage(file){
    const url=URL.createObjectURL(file),img=new Image();
    try{
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
      const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)throw Error('invalid image');
      const scale=Math.min(2800/Math.max(w,h),Math.sqrt(3500000/(w*h)),Math.max(1,1400/Math.min(w,h)));
      const color=document.createElement('canvas');color.width=Math.max(1,Math.round(w*scale));color.height=Math.max(1,Math.round(h*scale));
      const ctx=color.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,color.width,color.height);ctx.drawImage(img,0,0,color.width,color.height);
      // Detect a light, relatively neutral paper region at low resolution;
      // preserve the full image for another pass if the crop misses anything.
      const probe=document.createElement('canvas'),ratio=Math.min(1,320/Math.max(color.width,color.height));
      probe.width=Math.max(1,Math.round(color.width*ratio));probe.height=Math.max(1,Math.round(color.height*ratio));
      const pc=probe.getContext('2d',{willReadFrequently:true});pc.drawImage(color,0,0,probe.width,probe.height);
      const bounds=receiptCropBounds(probe.width,probe.height,pc.getImageData(0,0,probe.width,probe.height).data);
      let focus=color;
      if(bounds){focus=document.createElement('canvas');const x=Math.floor(bounds.x*color.width),y=Math.floor(bounds.y*color.height),cw=Math.min(color.width-x,Math.ceil(bounds.w*color.width)),ch=Math.min(color.height-y,Math.ceil(bounds.h*color.height));focus.width=cw;focus.height=ch;focus.getContext('2d').drawImage(color,x,y,cw,ch,0,0,cw,ch)}
      probe.width=probe.height=1;
      const adaptive=document.createElement('canvas');const as=Math.min(1,Math.sqrt(2600000/(focus.width*focus.height)));adaptive.width=Math.max(1,Math.round(focus.width*as));adaptive.height=Math.max(1,Math.round(focus.height*as));
      const ac=adaptive.getContext('2d',{willReadFrequently:true});ac.drawImage(focus,0,0,adaptive.width,adaptive.height);const ap=ac.getImageData(0,0,adaptive.width,adaptive.height);receiptAdaptivePixels(adaptive.width,adaptive.height,ap.data);ac.putImageData(ap,0,0);
      const gray=document.createElement('canvas');gray.width=focus.width;gray.height=focus.height;const g=gray.getContext('2d',{willReadFrequently:true});
      g.drawImage(focus,0,0);const data=g.getImageData(0,0,gray.width,gray.height),px=data.data,hist=new Uint32Array(256);
      for(let i=0;i<px.length;i+=4){const v=Math.round(0.299*px[i]+0.587*px[i+1]+0.114*px[i+2]);px[i]=px[i+1]=px[i+2]=v;hist[v]++}
      const count=px.length/4;let low=0,high=255,total=0;while(low<255&&(total+=hist[low])<count*.02)low++;total=0;while(high>0&&(total+=hist[high])<count*.02)high--;
      if(high-low>=35)for(let i=0;i<px.length;i+=4){const v=Math.max(0,Math.min(255,Math.round((px[i]-low)*255/(high-low))));px[i]=px[i+1]=px[i+2]=v}
      g.putImageData(data,0,0);return {color,gray,adaptive,focused:!!bounds,release(){for(const c of [color,focus,gray,adaptive])c.width=c.height=1}};
    }finally{URL.revokeObjectURL(url)}
  }
  async function recognizeReceipt(engine,image,reportProgress){
    let prepared=null,worker=null;
    const results=[],raw=[];
    try{
      try{prepared=await prepareReceiptImage(image)}catch{}
      worker=await engine.createWorker(['jpn','eng'],1,{logger:reportProgress});
      await worker.setParameters({tessedit_pageseg_mode:engine.PSM?.SINGLE_BLOCK||'6',preserve_interword_spaces:'1'});
      const first=await worker.recognize(prepared?.adaptive||prepared?.gray||image);raw.push(first.data.text||'');results.push(parseReceipt(first.data.text));
      if(!results[0].amount||!results[0].name||!results[0].date||!results[0].merchant||results[0].ambiguous||Number(first.data.confidence)<75){
        try{
          await worker.setParameters({tessedit_pageseg_mode:engine.PSM?.SPARSE_TEXT||'11',preserve_interword_spaces:'1'});
          const second=await worker.recognize(prepared?.adaptive||prepared?.gray||image);raw.push(second.data.text||'');results.push(parseReceipt(second.data.text));
        }catch{/* retain available recognition */}
        const merged=mergeReceiptPasses(results);
        if(!merged.amount||!merged.name||!merged.date){
          try{
            if(!merged.amount&&!results.some(r=>r.category||r.merchant))await worker.reinitialize(['jpn','eng','chi_tra'],1);
            await worker.setParameters({tessedit_pageseg_mode:engine.PSM?.SPARSE_TEXT||'11',preserve_interword_spaces:'1'});
            const third=await worker.recognize(prepared?.color||image);raw.push(third.data.text||'');results.push(parseReceipt(third.data.text));
          }catch{/* manual review remains available */}
        }
      }
      return {data:mergeReceiptPasses(results),raw};
    }finally{if(worker)try{await worker.terminate()}catch{}if(prepared)prepared.release()}
  }
  function showReceiptReview(data,raw){
    window.openEdit('expenses');const f=document.querySelector('#editorForm');
    f.elements.date.value=data.date||'';f.elements.date.required=true;
    f.elements.name.value=data.name||'';f.elements.name.required=true;
    if(f.elements.merchant)f.elements.merchant.value=data.merchant||'';
    const selectSuggested=(field,suggestion,fallback='')=>{
      if(!field)return false;
      const opts=Array.from(field.options||[]);
      if(suggestion&&opts.some(o=>o.value===suggestion)){field.value=suggestion;return true}
      if(opts.some(o=>o.value===fallback))field.value=fallback;
      else if(opts.some(o=>o.value===''))field.value='';
      return false;
    };
    const categorySuggested=selectSuggested(f.elements.category,data.category);
    const methodSuggested=selectSuggested(f.elements.paymentMethod,data.paymentMethod,'未填');
    if(f.elements.category&&Array.from(f.elements.category.options||[]).some(o=>o.value===''))f.elements.category.required=true;
    f.elements.amount.value=data.amount?String(data.amount):'';f.elements.amount.required=true;f.elements.amount.min='0';
    const review=document.createElement('div');review.className='field full';
    const note=document.createElement('p');note.style.color=data.amount?'#24663c':'#ae3146';
    note.textContent=data.foreignCurrency?'偵測到非日圓幣別標記，金額未自動填入，請先核對或換算。':data.amount?'已找出 '+data.amountLabel+' 的候選實付金額，請核對收據再儲存。':'無法確定唯一實付金額，請選擇候選或自行填寫，不會任意填入。';
    note.textContent+=' 日期、項目、商家、付款方式及已付款狀態也請核對。';
    note.textContent+=categorySuggested?' 建議分類：'+data.category+'，可自行更改。':' 無法確定支出分類，請自行選擇。';
    if(!methodSuggested)note.textContent+=' 付款方式尚待確認。';
    review.appendChild(note);
    if(data.candidates?.length&&!data.foreignCurrency){
      const label=document.createElement('label');label.textContent='其他辨識候選（點選帶入金額）';
      const select=document.createElement('select');const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='請選擇候選金額';select.appendChild(placeholder);
      for(const c of data.candidates){const opt=document.createElement('option');opt.value=String(c.amount);opt.textContent='¥ '+Number(c.amount).toLocaleString('zh-TW')+' · '+c.label+'（'+c.line.slice(0,80)+'）';select.appendChild(opt)}
      select.onchange=()=>{if(select.value)f.elements.amount.value=select.value};label.appendChild(select);review.appendChild(label);
    }
    const details=document.createElement('details'),summary=document.createElement('summary'),original=document.createElement('textarea');summary.textContent='查看收據辨識原文';original.readOnly=true;original.rows=8;original.style.cssText='width:100%;font:14px/1.5 system-ui,sans-serif;white-space:pre-wrap';original.value=raw.filter(Boolean).map((value,i)=>'--- 第 '+(i+1)+' 次辨識 ---\n'+value).join('\n\n')||'沒有讀取到文字，請重新拍照或手動登錄。';details.append(summary,original);review.appendChild(details);document.querySelector('#editorFields').appendChild(review);
  }
  file.onchange=async()=>{
    const image=file.files?.[0];if(!image)return;scan.disabled=gallery.disabled=true;scan.textContent='辨識中，首次載入可能較久…';
    try{
      if(!window.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=resolve;s.onerror=reject;document.head.appendChild(s)});
      const result=await recognizeReceipt(window.Tesseract,image,m=>{if(m.status==='recognizing text'&&Number.isFinite(m.progress))scan.textContent='辨識中 '+Math.round(m.progress*100)+'%'});
      showReceiptReview(result.data,result.raw);
    }catch(err){alert('收據辨識未完成，請確認收據正向、光線清楚並填滿畫面後重試，或手動新增支出。')}
    finally{scan.disabled=gallery.disabled=false;scan.textContent='📷 拍照掃描收據';file.value=''}
  };
  dashboard();
})();

