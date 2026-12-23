/* Filter only the current report month's weighted-average rows. */
(() => {
  const card=document.querySelector('.item-average'),head=card?.querySelector('.head'),rows=document.querySelector('#itemAverageRows');
  if(!head||!rows)return;
  const label=document.createElement('label');label.className='average-filter';label.innerHTML='<span>查詢品項 </span><select id="averageItemFilter" aria-label="查詢進貨均價品項"><option value="">全部品項</option></select>';head.appendChild(label);
  const style=document.createElement('style');style.textContent='.average-filter{display:flex;align-items:center;gap:6px;color:#74758a;font-size:13px}.average-filter select{min-height:40px;max-width:200px;border:1px solid #e7e5ee;border-radius:9px;padding:8px;background:#fff;color:#20212b}@media(max-width:600px){.item-average .head{flex-wrap:wrap}.average-filter{width:100%}.average-filter select{flex:1;max-width:none}}';document.head.appendChild(style);
  const select=label.querySelector('select');let selected='';
  function update(){const all=[...rows.querySelectorAll('.avg-row')],names=all.map(row=>row.querySelector('.avg-item b')?.textContent||'').filter(Boolean);if(selected&&!names.includes(selected))selected='';select.replaceChildren(new Option('全部品項',''),...names.map(name=>new Option(name,name)));select.value=selected;all.forEach(row=>{row.hidden=!!selected&&row.querySelector('.avg-item b')?.textContent!==selected;row.style.display=row.hidden?'none':''})}
  select.addEventListener('change',()=>{selected=select.value;update()});const previous=dashboard;dashboard=function(){previous();update()};update();
})();
