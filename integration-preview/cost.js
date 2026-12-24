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
  return String(text||'').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g,'').split(/\r?\n/).map(x=>x.trim().replace(/([一-龯ぁ-んァ-ヶ])\s+(?=[一-龯ぁ-んァ-ヶ])/g,'$1')).map(x=>x.replace(/(\d)\s*,\s*(?=\d)/g,'$1,')).map(x=>x.replace(/([¥￥\\$])\s*(\d{1,3}(?:,\s*\d(?:[ \t]*\d){2})+)(?=\s*(?:円|JPY|元)?\s*[-−–—ー]?\s*$)/gi,(_,mark,digits)=>mark+digits.replace(/[ \t]+/g,''))).map(x=>x.replace(/([¥￥\\$])\s*(\d+(?: +\d+)+)(?=\s*(?:円|JPY|元)?\s*[-−–—ー]?\s*$)/gi,(_,mark,digits)=>{const parts=digits.split(/ +/);return parts.every(p=>p.length===1)||(parts[0].length<=3&&parts.slice(1).every(p=>p.length===3))?mark+parts.join(''):mark+digits})).filter(Boolean);
}
function receiptMoneyTokens(text){
  // Several ungrouped numbers following a currency symbol are ambiguous.
  // Valid OCR digit spacing and thousands separators were normalized above.
  if(/[¥￥\\$]\s*\d+(?: +\d+)+(?=\s*(?:円|JPY|元)?\s*[-−–—ー]?\s*$)/i.test(text))return [];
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
  if(!currency.length&&/(?:[¥￥\\$]|\bJPY\b|\bTWD\b)/i.test(text))return [];
  return currency.length?currency:tokens;
}
function receiptDate(lines){
  const text=lines.join('\n');
  const valid=(y,m,d)=>{y=Number(y);m=Number(m);d=Number(d);const dt=new Date(Date.UTC(y,m-1,d));return y>=1989&&y<=2100&&dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?String(y)+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'):''};
  for(const m of text.matchAll(/(?:^|[^\d])(20\d{2})\s*[\/.年-]\s*(\d{1,2})\s*[\/.月-]\s*(\d{1,2})(?!\d)/gm)){const d=valid(m[1],m[2],m[3]);if(d)return d}
  for(const m of text.matchAll(/(?:令和|(?:^|[\s(])R)\s*(元|\d{1,2})\s*[\/.年-]\s*(\d{1,2})\s*[\/.月-]\s*(\d{1,2})(?!\d)/gim)){const d=valid(2018+(m[1]==='元'?1:Number(m[1])),m[2],m[3]);if(d)return d}
  // Toll operators also print a Gregorian two-digit year, often preceded by an apostrophe.
  const toll=/NEXCO|有料道路|通行券|通行料金|料金所|料金徴収所/.test(text);
  for(const m of text.matchAll(/(?:^|[^\d'’‘])(['’‘]?)[ \t]*(\d[ \t]*\d)\s*年\s*(\d(?:[ \t]*\d)?)\s*月\s*(\d(?:[ \t]*\d)?)\s*日/gm)){
    if(!toll&&!m[1])continue;
    const yy=Number(m[2].replace(/\s/g,''));if(yy>49)continue;
    const d=valid(2000+yy,m[3].replace(/\s/g,''),m[4].replace(/\s/g,''));if(d)return d;
  }
  return '';
}
function receiptMetadata(lines){
  const all=lines.join('\n');
  const toll=/有料道路|通行券|通行料金|通行料|料金所|料金徴収所|通行費/.test(all);
  const matches=[
    ['過路費',toll],
    ['油費',/給油|ガソリン|軽油|ハイオク|燃料油/.test(all)],
    ['運費',/宅急便|ゆうパック|配送料|送料|運送費|運賃/.test(all)],
    ['維修',/修理代|整備代|車検|点検整備|タイヤ交換/.test(all)],
    ['餐費',/飲食代|食事代|レストラン|食堂|飲食店/.test(all)]
  ].filter(x=>x[1]);
  const category=matches.length===1?matches[0][0]:'';
  const merchantLines=lines.filter(x=>x.length<=80&&!/お支払|ご利用|ありがとう|領収書|登録番号|電話|TEL|〒|https?:|消費税|合計|[¥￥]|役務|現金/.test(x));
  const merchantCandidates=[...new Set(merchantLines.filter(x=>!/\d{3}|停止|ください|お問い合わせ|お問合せ/.test(x)&&/道路公社|道路株式会社|(?:株式会社|有限会社|合同会社)|[一-龯ぁ-んァ-ヶA-Za-z]{2,}(?:商店|商事|石油|商会|郵便局)$/.test(x)))];
  const brand=merchantLines.find(x=>/NEXCO\s*(?:中日本|西日本|東日本)/.test(x))||'';
  const merchant=merchantCandidates.length===1?merchantCandidates[0]:merchantCandidates.length===0?brand:'';
  const road=lines.map(x=>x.match(/^現金\s*(.+?)(?:\s*[¥￥\\])/)).find(m=>m&&/(?:高速|道路|トンネル)$/.test(m[1]))?.[1]?.trim()||'';
  const place=lines.find(x=>x.length<=70&&!/通行券|領収書|ありがとう|登録番号|電話|TEL|〒|停止|ください|[¥￥]|\d{3}/.test(x)&&/(?:トンネル|有料道路|料金徴収所|料金所)/.test(x))||'';
  let name='';
  if(category==='過路費'){const route=road||place.replace(/^料金所\s*/,'').replace(/(?:有料道路|料金徴収所|料金所|通行料金|通行料)\s*$/,'').trim();name=route?route+'通行費':'道路通行費'}
  if(category==='油費')name='加油費';
  if(category==='運費')name='運費';
  if(category==='維修')name='車輛維修／保養';
  if(category==='餐費')name='餐費';
  const methodLines=lines.filter(x=>!/不可|利用可能|利用可|以外|お使いいただけ|ご利用いただけ/.test(x));
  const methods=[
    ['現金',methodLines.some(x=>/^(?:お支払(?:い)?方法[:： ]*)?現金(?:支払|払い|決済|[:：\s¥￥\\]|\d|$)/.test(x)||/^\(\s*現金\s*\)$/.test(x)||(toll&&/^現金.+[¥￥\\]/.test(x)))],
    ['信用卡',methodLines.some(x=>/^(?:お支払(?:い)?方法[:： ]*)?(?:クレジット(?:カード)?|カード支払|カード決済)(?:[:：\s¥￥\\]|\d|$)/i.test(x))],
    ['電子支付',methodLines.some(x=>/^(?:お支払(?:い)?方法[:： ]*)?(?:電子マネー|交通系IC|PayPay|Suica|PASMO|QUICPay|楽天ペイ)(?:[:：\s¥￥\\]|\d|$)/i.test(x))],
    ['轉帳',methodLines.some(x=>/^(?:お支払(?:い)?方法[:： ]*)?(?:銀行振込|振込|口座振替)(?:[:：\s¥￥\\]|\d|$)/.test(x))]
  ].filter(x=>x[1]);
  return {toll,category,merchant,name,paymentMethod:methods.length===1?methods[0][0]:''};
}
function parseReceipt(text){
  const lines=receiptLines(text),metadata=receiptMetadata(lines);
  const hasTenderOrChange=lines.some(x=>/お預り|お預かり|預り|預かり|釣銭|釣り銭|つり銭|お釣|おつり|change\b|tender/i.test(x));
  const cashLabel=/^(?:お支払(?:い)?方法[:： ]*)?現金(?:支払(?:い)?|払い|決済)?(?=[:：\s¥￥\\]|\d|$)/;
  const labels=[
    {re:/領収(?:金額|額)|お支払(?:い)?(?:金額|額|合計)|ご請求(?:金額|額)|請求(?:金額|額)|支払(?:金額|額)|お会計(?:金額)?|お買上(?:げ)?(?:金額|合計)/i,score:115},
    {re:/税込(?:合計|金額)|合計(?:金額|額)?|総(?:額|計)|總(?:額|計)|grand\s*total|amount\s*due|total/i,score:105},
    {re:/料金(?!所|徴収所|表|案内|センター)|ご利用(?:金額|額)|利用(?:金額|額)|お買上(?:げ)?|金\s*額/i,score:85},
    {re:/税込/i,score:60}
  ];
  const excluded=/内消費税|消費税|税額|税抜|税別|課税対象|対象額|小計|お預り|お預かり|預り|預かり|釣銭|釣り銭|つり銭|お釣|おつり|値引|割引|ポイント|単価|数量|点数|内訳|subtotal|tax\b|change\b|tender/i;
  const candidates=[];
  function add(tokens,score,label,line){for(const t of tokens)candidates.push({amount:t.amount,label,line,score:score+(t.marked?2:0)})}
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(/\bsubtotal\b/i.test(line)&&!/(?:grand\s*total|amount\s*due)/i.test(line))continue;
    if(/^(?:領収書|領収証|レシート|receipt)\s*$/i.test(line))continue;
    const cash=cashLabel.test(line);
    const cashAllowed=cash&&metadata.toll&&!hasTenderOrChange;
    const activeLabels=cashAllowed?[...labels,{re:cashLabel,score:90}]:labels;
    const label=activeLabels.map(x=>({m:line.match(x.re),score:x.score})).filter(x=>x.m).sort((a,b)=>b.score-a.score)[0];
    if(!label){
      if(!excluded.test(line)&&!(cash&&hasTenderOrChange))add(receiptMoneyTokens(line).filter(t=>t.marked),35,cash?'現金（須核對實付）':'金額候選',line);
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
    if(cashAllowed&&cashLabel.test(m[0]))tokens=tokens.filter(t=>t.marked);
    if(tokens.length)add(tokens,score,m[0],shown);
  }
  const distinct=new Map();for(const c of candidates){if(!distinct.has(c.amount)||distinct.get(c.amount).score<c.score)distinct.set(c.amount,c)}
  const ranked=[...distinct.values()].sort((a,b)=>b.score-a.score);
  const foreign=/(?:NT\$|\bTWD\b|\bUSD\b|\bEUR\b|\bKRW\b)/i.test(lines.join(' '));
  const top=ranked[0],next=ranked[1],certain=!foreign&&top&&top.score>=80&&(!next||top.score-next.score>=8);
  return {date:receiptDate(lines),name:metadata.name,merchant:metadata.merchant,category:metadata.category,paymentMethod:metadata.paymentMethod,amount:certain?top.amount:0,amountLabel:certain?top.label:'',candidates:ranked.slice(0,10),ambiguous:!!(top&&!certain),foreignCurrency:foreign};
}
function mergeReceiptPasses(results){
  const rows=results.filter(Boolean);if(!rows.length)return parseReceipt('');
  const first=rows[0],best=rows.find(x=>x.amount)||first,amounts=[...new Set(rows.filter(x=>x.amount>0).map(x=>x.amount))];
  const ranked=new Map();for(const r of rows)for(const c of r.candidates||[]){if(!ranked.has(c.amount)||ranked.get(c.amount).score<c.score)ranked.set(c.amount,c)}
  const foreignCurrency=rows.some(x=>x.foreignCurrency);
  const conflict=foreignCurrency||amounts.length>1||rows.some(x=>x.ambiguous&&x.candidates.some(c=>c.score>=80&&x.candidates[0].score-c.score<8&&c.amount!==best.amount));
  const consistent=key=>{const values=[...new Set(rows.map(r=>r[key]).filter(Boolean))];return values.length===1?values[0]:''};
  return {date:consistent('date'),name:consistent('name'),merchant:consistent('merchant'),category:consistent('category'),paymentMethod:consistent('paymentMethod'),amount:conflict?0:best.amount,amountLabel:conflict?'':best.amountLabel,candidates:[...ranked.values()].sort((a,b)=>b.score-a.score).slice(0,10),ambiguous:conflict||(!best.amount&&ranked.size>0),foreignCurrency};
}
if(typeof module!=='undefined') module.exports={availableFunds,inventory,parseReceipt,mergeReceiptPasses};
