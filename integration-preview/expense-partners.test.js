// Synthetic regression tests. Run: node integration-preview/expense-partners.test.js
function runTests(api){
const {expenseCategories,addExpenseCategory,partnerProfiles}=api;let count=0,failed=[];
function test(name,fn){try{fn();count++}catch(e){failed.push(name+': '+e.message)}}
const eq=(v,w)=>{if(JSON.stringify(v)!==JSON.stringify(w))throw Error(JSON.stringify(v)+' !== '+JSON.stringify(w))};
test('legacy and predefined categories retained without mutation',()=>{const db={expenses:[{category:'特殊耗材'},{category:'油費'}]};const before=JSON.stringify(db);const list=expenseCategories(db);eq(list.includes('油費'),true);eq(list.includes('過路費'),true);eq(list.includes('特殊耗材'),true);eq(JSON.stringify(db),before)});
test('explicit custom category is reusable and deduplicated',()=>{const db={expenses:[{category:'特殊耗材'}]};eq(addExpenseCategory(db,'  保險費  '),'保險費');eq(expenseCategories(db).includes('保險費'),true);eq(addExpenseCategory(db,'保險費'),'保險費');eq(db.expenseCategories,['保險費']);eq(addExpenseCategory(db,'特殊耗材'),'特殊耗材');eq(db.expenseCategories,['保險費'])});
test('invalid category rejected without mutation',()=>{const db={expenses:[]};eq(addExpenseCategory(db,'   '),null);eq(addExpenseCategory(db,'a'.repeat(70)),null);eq(JSON.stringify(db),'{"expenses":[]}')});
test('category value with delimiter and markup retained as literal',()=>{const db={};eq(addExpenseCategory(db,'A|<B>'),'A|<B>');eq(expenseCategories(db).includes('A|<B>'),true)});
test('group exact normalized counterparties across purchase and sale without writes',()=>{const orders=[{supplier:'ＡＣＭＥ ',id:'P1',date:'2026-12-01',item:'設備',qty:1,unit:10000,payment:'已付款'},{supplier:'ACME',id:'P2',date:'2026-12-02',item:'零件',qty:2,unit:500,payment:'部分付款'},{supplier:'ACME Japan',qty:1,unit:200}];const sales=[{buyer:'acme',batch:'P1',date:'2026-12-03',materialName:'設備',saleQty:1,saleUnitType:'台',unit:15000,paid:true,paidDate:'2026-12-03'},{buyer:' Acme ',batch:'P2',date:'2026-12-04',materialName:'零件',weight:2,unit:600,paid:false}];const input={orders,sales,suppliers:[['SUP-1','Existing','日本','啟用']]};const before=JSON.stringify(input);const group=partnerProfiles(input);const p=group.find(x=>x.key==='acme');eq(group.length,3);eq([p.purchaseCount,p.saleCount,p.purchaseTotal,p.saleTotal],[2,2,11000,16200]);eq(p.transactions.map(t=>[t.type,t.status]),[['販售','待收款'],['販售','已收款'],['採購','部分付款'],['採購','已付款']]);eq(JSON.stringify(input),before)});
test('invalid amounts not estimated; prototype names safe',()=>{const p=partnerProfiles({orders:[{supplier:'__proto__',qty:'',unit:'1'},{supplier:'__proto__',qty:2,unit:3}],sales:[{buyer:'__proto__',weight:2,unit:'invalid'}]})[0];eq([p.purchaseTotal,p.saleTotal,p.unknownPurchase,p.unknownSale],[6,0,1,1])});
return {count,failed}}

function runUI(core,ui){
 const result=[],assert=(x,l)=>{if(!x)throw Error(l);result.push(l)};
 class E{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.value='';this._label=null;this._html='';this.events={};}
 get options(){return this.children}
 get innerHTML(){return this._html}set innerHTML(v){this._html=v}
 append(...c){this.children.push(...c)}appendChild(c){this.children.push(c);return c}replaceChildren(){this.children=[]}
 closest(){return this._label??=new E('label')}
 after(el){this.afterNode=el}
 querySelectorAll(){return []}
 addEventListener(type,fn){this.events[type]=fn}
 dispatchEvent(e){this.events[e.type]?.(e)}
 }
 const map={},get=s=>map[s]??=new E(),form=get('#editorForm'),sale=get('#domesticForm input[name="buyer"]');
 form.elements={category:new E('select'),supplier:new E('input'),paymentMethod:new E('select')};
 const db={orders:[{supplier:'Supplier A',id:'P1',date:'2026-12-01',item:'Machine',qty:1,unit:10000,payment:'已付款'}],expenses:[{id:'E1',category:'舊分類',name:'舊支出',amount:10,paymentMethod:'舊方式'}],suppliers:[]};
 const read=JSON.stringify([{buyer:'Supplier A',batch:'P1',materialName:'Machine',date:'2026-12-02',saleQty:1,unit:15000,paid:true}]);
 let writes=0,exportResult=null,alerted=false;
 const window={openEdit:(type,index)=>{const old=index>=0?db[type][index]:{};form.elements.category.value=old.category||'其他';form.elements.paymentMethod.value=old.paymentMethod||'';form.elements.supplier.value=old.supplier||''},addEventListener(){}};
 const document={querySelector:get,createElement:tag=>new E(tag),head:new E('head')};
 get('#partnerRole').value='all';const dataBefore=JSON.stringify(db);
 const execute=new Function('document','window','db','localStorage','save','prompt','alert','csv','esc','Event','masters',core+'\n'+ui+'\nreturn {masters};');
 execute(document,window,db,{getItem:()=>read},()=>{writes++},()=> '新分類',()=>{alerted=true},(...args)=>{exportResult=args},v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),class{constructor(type){this.type=type}},()=>{});
 assert(JSON.stringify(db)===dataBefore&&writes===0,'page load never modifies or writes business records');
 assert(get('#partnerRows').innerHTML.includes('Supplier A')&&get('#partnerRows').innerHTML.includes('15,000'),'historical purchases and sales visible');
 window.openEdit('expenses',0);
 assert(form.elements.category.value==='舊分類'&&form.elements.category.required,'old expense category remains selected');
 assert(form.elements.paymentMethod.value==='舊方式','legacy method preserved');
 window.openEdit('expenses');
 assert(form.elements.category.value==='','new expense asks category');
 const add=form.elements.category.closest('label').children.at(-1);add.onclick();
 assert(db.expenseCategories[0]==='新分類'&&writes===1&&form.elements.category.value==='新分類'&&!alerted,'explicit add persists new category and selects it');
 window.openEdit('expenses');
 assert(form.elements.category.options.some(o=>o.value==='新分類'),'custom category available on next transaction');
 window.openEdit('orders');
 const pick=form.elements.supplier.closest('label').afterNode.children.at(-1);pick.value='Supplier A';pick.onchange();
 assert(form.elements.supplier.value==='Supplier A','existing supplier selection fills input');
 form.elements.supplier.value='New shop';form.elements.supplier.dispatchEvent({type:'input'});
 assert(form.elements.supplier.value==='New shop'&&pick.value==='','new supplier remains freely editable');
 const buyerPick=sale.closest('label').afterNode.children.at(-1);buyerPick.value='Supplier A';buyerPick.onchange();
 assert(sale.value==='Supplier A','existing buyer selectable');
 get('#exportExpenses').onclick();
 assert(exportResult[1].includes('付款方式')&&exportResult[1].includes('商家'),'expense CSV includes new fields');
 return result
}
const fs=require('node:fs'),path=require('node:path');
const tests=runTests(require('./expense-partners-core.js'));
for(const fail of tests.failed)console.error(fail);
if(tests.failed.length)process.exitCode=1;
const ui=runUI(fs.readFileSync(path.join(__dirname,'expense-partners-core.js'),'utf8'),fs.readFileSync(path.join(__dirname,'expense-partners-preview.js'),'utf8'));
function expenseEditTest(html){
 const line=html.split("\n").find(l=>l.includes("const next=")&&l.includes("$('#editorForm').onsubmit"));
 const db={orders:[],expenses:[{id:"EXP-001",date:"2026-12-24",name:"old",category:"old",amount:100,currency:"TWD",extra:"keep"}],shipments:[]},form={};let saves=0,closed=false;
 const f=new Function("db","$","n","editing","FormData","save","schema",line);
 f(db,s=>s==="#editorForm"?form:{close(){closed=true}},Number,{type:"expenses",index:0},class{constructor(){return [["date","2026-12-24"],["name","updated"],["category","new"],["amount","200"],["merchant","shop"],["payment","已付款"],["paymentMethod","現金"]]}},()=>{saves++},{});
 form.onsubmit({preventDefault(){},target:form});
 const x=db.expenses[0];return {preserved:x.id==="EXP-001"&&x.currency==="TWD"&&x.extra==="keep",updated:x.amount===200&&x.merchant==="shop"&&x.paymentMethod==="現金",saves,closed}
}
const edit=expenseEditTest(fs.readFileSync(path.join(__dirname,'erp.html'),'utf8'));
if(!edit.preserved||!edit.updated||edit.saves!==1||!edit.closed)throw Error('existing expense edit must retain original id, currency and fields');
console.log('Core: '+tests.count+' passed; UI: '+ui.length+' passed; expense edit: 1 passed.');
