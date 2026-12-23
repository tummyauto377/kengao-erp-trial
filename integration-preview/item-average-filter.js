/* Filter only the current report month's weighted-average rows. */
(() => {
  const card=document.querySelector('.item-average'),head=card?.querySelector('.head'),rows=document.querySelector('#itemAverageRows');
  if(!head||!rows)return;
  const page=document.createElement('section');page.id='itemAverage';page.className='view';page.innerHTML='<div class="toolbar"><div><h2>單一品項進貨均價</h2><span class="sub">依上方報表月份及採購數量加權計算</span></div></div>';card.style.marginTop='0';page.appendChild(card);document.querySelector('.page').appendChild(page);
  const desktop=document.createElement('button');desktop.dataset.view='itemAverage';desktop.textContent='品項均價查詢';const nav=document.querySelector('.nav');nav.insertBefore(desktop,nav.querySelector('[data-view="batches"]'));
  const mobile=document.createElement('button');mobile.dataset.view='itemAverage';mobile.innerHTML='<b>∑</b>均價';const mobileNav=document.querySelector('.mobile-nav');mobileNav.insertBefore(mobile,mobileNav.querySelector('[data-view="batches"]'));
  const show=()=>{view('itemAverage');document.querySelector('#title').textContent='品項均價查詢'};desktop.onclick=mobile.onclick=show;
  const label=document.createElement('label');label.className='average-filter';label.innerHTML='<span>查詢品項 </span><select id="averageItemFilter" aria-label="查詢進貨均價品項"><option value="">全部品項</option></select>';head.appendChild(label);
  const style=document.createElement('style');style.textContent='.average-filter{display:flex;align-items:center;gap:6px;color:#74758a;font-size:13px}.average-filter select{min-height:40px;max-width:200px;border:1px solid #e7e5ee;border-radius:9px;padding:8px;background:#fff;color:#20212b}@media(max-width:600px){.item-average .head{flex-wrap:wrap}.average-filter{width:100%}.average-filter select{flex:1;max-width:none}}';document.head.appendChild(style);
  const select=label.querySelector('select');let selected='';
  function update(){const all=[...rows.querySelectorAll('.avg-row')],names=all.map(row=>row.querySelector('.avg-item b')?.textContent||'').filter(Boolean);if(selected&&!names.includes(selected))selected='';select.replaceChildren(new Option('全部品項',''),...names.map(name=>new Option(name,name)));select.value=selected;all.forEach(row=>{row.hidden=!!selected&&row.querySelector('.avg-item b')?.textContent!==selected;row.style.display=row.hidden?'none':''})}
  select.addEventListener('change',()=>{selected=select.value;update()});const previous=dashboard;dashboard=function(){previous();update()};update();
})();
