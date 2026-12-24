function availableFunds({opening=0,start='',incomes=[],orders=[],expenses=[]}) {
  const included = x => x.date >= start;
  const paid = x => x.payment === '已付款';
  const num = x => Number(x) || 0;
  return num(opening) + incomes.filter(included).reduce((s,x)=>s+num(x.amount),0)
    - orders.filter(x=>included(x)&&paid(x)).reduce((s,x)=>s+num(x.qty)*num(x.unit)*num(x.fx),0)
    - expenses.filter(x=>included(x)&&paid(x)).reduce((s,x)=>s+num(x.amount),0);
}
function inventory(orders,shipments) {
  let total=0; const uncertain=[];
  for(const o of orders) {
    if(o.received === '部分入庫') { uncertain.push(o.id); continue; }
    if(o.received !== '已入庫') continue;
    const sent=shipments.filter(s=>s.purchaseId===o.id && ['已出貨','已到港','完成'].includes(s.status));
    if(sent.some(s=>s.quantity==null || s.quantity==='')) { uncertain.push(o.id); continue; }
    const remaining=Number(o.qty)-sent.reduce((n,s)=>n+Number(s.quantity),0);
    if(!Number.isFinite(remaining) || remaining<0) { uncertain.push(o.id); continue; }
    total+=remaining*Number(o.unit)*Number(o.fx);
  }
  return {total,uncertain};
}
function receiptLines(text){
  return String(text||'').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g,'').split(/\r?\n/).map(x=>x.trim().replace(/([一-龯ぁ-んァ-ヶ])\s+(?=[一-龯ぁ-んァ-ヶ])/g,'$1')).map(x=>x.replace(/(\d)\s*,\s*(?=\d)/g,'$1,')).filter(Boolean);
}
function receiptMoneyTokens(text){
  const tokens=[];
  const pattern=/\d+(?:[, ]\d{3})*(?:\.\d{1,2})?/g;
  for(const m of text.matchAll(pattern)){
    const before=text.slice(0,m.index),after=text.slice(m.index+m[0].length);
    if(/[-−△▲]\s*$/.test(before)||/^\s*(?:[%％点個台本枚年時分秒月日]|[\/\-]\d)/.test(after)||/\d[-\/]\s*$/.test(before))continue;
    if(/^\s*[,.]\d/.test(after))continue;
    const amount=Number(m[0].replace(/[, ]/g,''));
    if(!Number.isFinite(amount)||amount<=0||amount>1e10)continue;
    const marked=/(?:¥|￥|\\|JPY|NT\$|TWD|\$)\s*$/i.test(before)||/^\s*(?:円|JPY|元|TWD)/i.test(after);
    tokens.push({amount,marked});
  }
  const currency=tokens.filter(t=>t.marked);
  return currency.length?currency:tokens;
}
function receiptDate(lines){
  const text=lines.join('\n');
  const valid=(y,m,d)=>{y=Number(y);m=Number(m);d=Number(d);const dt=new Date(Date.UTC(y,m-1,d));return y>=1989&&y<=2100&&dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?String(y)+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'):''};
  for(const m of text.matchAll(/(?:^|[^\d])(20\d{2})\s*[\/.年-]\s*(\d{1,2})\s*[\/.月-]\s*(\d{1,2})(?!\d)/gm)){const d=valid(m[1],m[2],m[3]);if(d)return d}
  for(const m of text.matchAll(/(?:令和|(?:^|[\s(])R)\s*(元|\d{1,2})\s*[\/.年-]\s*(\d{1,2})\s*[\/.月-]\s*(\d{1,2})(?!\d)/gim)){const d=valid(2018+(m[1]==='元'?1:Number(m[1])),m[2],m[3]);if(d)return d}
  return '';
}
function parseReceipt(text){
  const lines=receiptLines(text);
  const labels=[
    {re:/領収(?:金額|額)|お支払(?:い)?(?:金額|額|合計)|ご請求(?:金額|額)|請求(?:金額|額)|支払(?:金額|額)|お会計(?:金額)?|お買上(?:げ)?(?:金額|合計)/i,score:115},
    {re:/税込(?:合計|金額)|合計(?:金額|額)?|総(?:額|計)|總(?:額|計)|grand\s*total|amount\s*due|total/i,score:105},
    {re:/料金|ご利用(?:金額|額)|利用(?:金額|額)|お買上(?:げ)?|金\s*額/i,score:85},
    {re:/税込/i,score:60}
  ];
  const excluded=/内消費税|消費税|税額|税抜|税別|課税対象|対象額|小計|お預り|お預かり|預り|預かり|釣銭|釣り銭|お釣|値引|割引|ポイント|単価|数量|点数|内訳|subtotal|tax\b|change\b|tender/i;
  const candidates=[];
  function add(tokens,score,label,line){for(const t of tokens)candidates.push({amount:t.amount,label,line,score:score+(t.marked?2:0)})}
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(/\bsubtotal\b/i.test(line)&&!/(?:grand\s*total|amount\s*due)/i.test(line))continue;
    if(/^(?:領収書|領収証|レシート|receipt)\s*$/i.test(line))continue;
    const label=labels.map(x=>({m:line.match(x.re),score:x.score})).filter(x=>x.m).sort((a,b)=>b.score-a.score)[0];
    if(!label){
      if(!excluded.test(line))add(receiptMoneyTokens(line).filter(t=>t.marked),35,'金額候選',line);
      continue;
    }
    const m=label.m,before=line.slice(0,m.index),after=line.slice(m.index+m[0].length);
    if(/(?:税抜|税別|小計|消費税|税額|対象|明細)\s*$/.test(before)||/^(?:内訳|点数|対象|割引)/.test(after))continue;
    const priorExclusion=before.match(excluded);
    if(priorExclusion&&!/\d/.test(before.slice(priorExclusion.index+priorExclusion[0].length)))continue;
    const ex=after.match(excluded),segment=ex?after.slice(0,ex.index):after;
    let tokens=receiptMoneyTokens(segment),score=label.score,shown=line;
    if(!tokens.length){
      const prefix=receiptMoneyTokens(before).filter(t=>t.marked);
      if(prefix.length===1)tokens=prefix;
    }
    if(!tokens.length&&!ex&&i+1<lines.length){
      const next=lines[i+1];
      if(!excluded.test(next)&&/^[\s:：¥￥\\$]*(?:JPY\s*)?\d+(?:[, ]\d{3})*(?:\.\d{1,2})?\s*(?:円|JPY|元)?[\s.-]*$/i.test(next)){
        tokens=receiptMoneyTokens(next);score-=3;shown=line+' / '+next;
      }
    }
    if(tokens.length)add(tokens,score,m[0],shown);
  }
  const distinct=new Map();for(const c of candidates){if(!distinct.has(c.amount)||distinct.get(c.amount).score<c.score)distinct.set(c.amount,c)}
  const ranked=[...distinct.values()].sort((a,b)=>b.score-a.score);
  const foreign=/(?:NT\$|\bTWD\b|\bUSD\b|\bEUR\b|\bKRW\b)/i.test(lines.join(' '));
  const top=ranked[0],next=ranked[1],certain=!foreign&&top&&top.score>=80&&(!next||top.score-next.score>=8);
  const name=lines.find(x=>!(/^(?:領収書|領収証|領収票|レシート|利用証明書|receipt|領収)\s*$/i.test(x)||/^(?:\d{4}[/.\-年]|令和\d|R\d|TEL|電話|〒|登録番号|T\d{13})/i.test(x)||labels.some(l=>l.re.test(x))||excluded.test(x)||/^[\d¥￥\\\s.,:/-]+$/.test(x)))||'';
  return {date:receiptDate(lines),name,amount:certain?top.amount:0,amountLabel:certain?top.label:'',candidates:ranked.slice(0,10),ambiguous:!!(top&&!certain),foreignCurrency:foreign};
}
function mergeReceiptPasses(results){
  const rows=results.filter(Boolean);if(!rows.length)return parseReceipt('');
  const first=rows[0],best=rows.find(x=>x.amount)||first,amounts=[...new Set(rows.filter(x=>x.amount>0).map(x=>x.amount))];
  const ranked=new Map();for(const r of rows)for(const c of r.candidates||[]){if(!ranked.has(c.amount)||ranked.get(c.amount).score<c.score)ranked.set(c.amount,c)}
  const foreignCurrency=rows.some(x=>x.foreignCurrency);
  const conflict=foreignCurrency||amounts.length>1||rows.some(x=>x.ambiguous&&x.candidates.some(c=>c.score>=80&&x.candidates[0].score-c.score<8&&c.amount!==best.amount));
  return {date:best.date||first.date,name:best.name||first.name,amount:conflict?0:best.amount,amountLabel:conflict?'':best.amountLabel,candidates:[...ranked.values()].sort((a,b)=>b.score-a.score).slice(0,10),ambiguous:conflict||(!best.amount&&ranked.size>0),foreignCurrency};
}
if(typeof module!=='undefined') module.exports={availableFunds,inventory,parseReceipt,mergeReceiptPasses};
