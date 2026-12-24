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
function receiptCropBounds(width,height,pixels){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<12||height<12||pixels.length<width*height*4)return null;
  const size=width*height,mask=new Uint8Array(size),queue=new Int32Array(size);
  for(let p=0;p<size;p++){
    const i=p*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
    if(pixels[i+3]>127&&lo>=85&&hi-lo<=Math.max(21,hi*.26))mask[p]=1;
  }
  let best=null;
  for(let start=0;start<size;start++){
    if(mask[start]!==1)continue;
    let n=0,tail=1,minX=width,maxX=0,minY=height,maxY=0;queue[0]=start;mask[start]=2;
    while(n<tail){const p=queue[n++],x=p%width,y=(p/width)|0;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      const push=q=>{if(mask[q]===1){mask[q]=2;queue[tail++]=q}};
      if(x>0)push(p-1);if(x<width-1)push(p+1);if(y>0)push(p-width);if(y<height-1)push(p+width);
    }
    if(!best||tail>best.count){const rows=new Uint32Array(height);for(let i=0;i<tail;i++){const p=queue[i];rows[(p/width)|0]++}best={count:tail,minX,maxX,minY,maxY,rows};}
  }
  if(!best)return null;
  const peakY=Math.max(...best.rows);
  while(best.minY<best.maxY&&best.rows[best.minY]<peakY*.42)best.minY++;
  while(best.maxY>best.minY&&best.rows[best.maxY]<peakY*.42)best.maxY--;
  const w=best.maxX-best.minX+1,h=best.maxY-best.minY+1,area=w*h;
  if(w<width*.24||h<height*.18||area<size*.10||area>size*.94||best.count/area<.40||w/h<.18||w/h>4)return null;
  const padX=Math.max(2,Math.round(w*.035)),padY=Math.max(2,Math.round(h*.035));
  const x=Math.max(0,best.minX-padX),y=Math.max(0,best.minY-padY),right=Math.min(width,best.maxX+1+padX),bottom=Math.min(height,best.maxY+1+padY);
  return {x:x/width,y:y/height,w:(right-x)/width,h:(bottom-y)/height};
}

function receiptAdaptivePixels(width,height,pixels){
  const size=width*height;if(!size||size>6000000||pixels.length<size*4)return pixels;
  const luminance=new Uint8Array(size),stride=width+1,integral=new Uint32Array(stride*(height+1));
  for(let y=0;y<height;y++){let row=0;for(let x=0;x<width;x++){const p=y*width+x,i=p*4,v=Math.round(.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]);luminance[p]=v;row+=v;integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+row}}
  const radius=Math.max(8,Math.round(Math.min(width,height)*.025));
  for(let y=0;y<height;y++){const y0=Math.max(0,y-radius),y1=Math.min(height,y+radius+1);
    for(let x=0;x<width;x++){const x0=Math.max(0,x-radius),x1=Math.min(width,x+radius+1),sum=integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0],mean=sum/((y1-y0)*(x1-x0)),p=y*width+x,i=p*4,v=Math.max(0,Math.min(255,Math.round(255-(mean-luminance[p])*4)));pixels[i]=pixels[i+1]=pixels[i+2]=v}
  }
  return pixels;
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
function genericExpenseName(category){return ({'過路費':'道路通行費','油費':'加油費','運費':'運費','維修':'車輛維修／保養','餐費':'餐費'})[category]||''}
function tollRouteName(route,station=''){return route+'通行費'+(station&&route!=='三瀨隧道'?'（'+station+'）':'')}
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
  // NEXCO prints the operator logo and region/customer-service text separately.
  // Require both the brand and an unambiguous region marker; don't infer from a phone number.
  const west=category==='過路費'&&/NEXCO/i.test(all)&&/西日本(?:お客さま|お客様|高速道路|[ \t]*$)/m.test(all)&&!/NEXCO\s*(?:東日本|中日本)|(?:東日本|中日本)お客(?:さま|様)/.test(all);
  const merchant=merchantCandidates.length===1?merchantCandidates[0]:merchantCandidates.length===0?(west?'西日本高速道路株式会社':brand):'';
  const road=lines.map(x=>x.match(/^現金\s*(.+?)(?:\s*[¥￥\\])/)).find(m=>m&&/(?:高速|道路|トンネル)$/.test(m[1]))?.[1]?.trim()||'';
  const place=lines.find(x=>x.length<=70&&!/通行券|領収書|ありがとう|登録番号|電話|TEL|〒|停止|ください|[¥￥]|\d{3}/.test(x)&&/(?:トンネル|有料道路|料金徴収所|料金所)/.test(x))||'';
  const validStation=x=>/^[一-龯ぁ-んァ-ヶ]{2,12}$/.test(x)&&!/では|停止|ください|電話|問合|お客|領収|通行|現金|料金|ありがとう/.test(x);
  const station=category==='過路費'?(lines.map((x,i)=>{
    const match=x.match(/^料金所\s*(.*)$/);if(!match)return '';
    const v=match[1].trim()||lines[i+1]||'';return validStation(v)?v:'';
  }).find(Boolean)||''):'';
  const routeHints=category==='過路費'?[
    ...(/都市高速/.test(all)?['都市高速']:[]),
    ...(/前原道路/.test(all)?['前原道路']:[]),
    ...(/三[瀬瀨]トンネル/.test(all)||(/瀬トンネル有料道路/.test(all)&&merchant==='佐賀県道路公社')?['三瀨隧道']:[])
  ]:[];
  let name='';
  if(category==='過路費'){const placeName=place.replace(/^料金所\s*/,'').replace(/(?:有料道路|料金徴収所|料金所|通行料金|通行料)\s*$/,'').trim();const route=road||station||(/^[一-龯ぁ-んァ-ヶ]{2,30}$/.test(placeName)&&!/入口|料金所|停止|ください/.test(placeName)?placeName:'');name=route?route+'通行費':'道路通行費';if(/^(?:三瀬|三瀨)トンネル$/.test(route)||(route==='瀬トンネル'&&merchant==='佐賀県道路公社'))name='三瀨隧道通行費';if(routeHints.length===1)name=tollRouteName(routeHints[0],station);else if(routeHints.length>1)name='道路通行費'}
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
  return {toll,category,merchant,name,routeHints,station,paymentMethod:methods.length===1?methods[0][0]:''};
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
    // Sparse OCR can emit the amount before the label, on its own line.
    // Do not accept distant or unlabeled numbers, cash tender, or change.
    const reverseCash=cashAllowed&&!tokens.length&&cashLabel.test(m[0])&&!after.trim();
    const reverseToll=metadata.toll&&/^[|:：\s]*通行料金[|:：\s]*$/.test(line);
    if((reverseCash||reverseToll)&&i>0){
      const prev=lines[i-1];
      if(/^[\s¥￥\\]*[¥￥\\]\s*\d+(?:[, ]\d{3})*\s*(?:円)?\s*[-−–—ー]?\s*$/.test(prev)){
        const prior=receiptMoneyTokens(prev).filter(t=>t.marked);
        if(prior.length){if(!tokens.length)score-=3;tokens=[...tokens,...prior];shown=prev+' / '+line+(shown!==line?' / '+shown:'')}
      }
    }
    if(cashAllowed&&cashLabel.test(m[0]))tokens=tokens.filter(t=>t.marked);
    if(tokens.length)add(tokens,score,m[0],shown);
  }
  const distinct=new Map();for(const c of candidates){if(!distinct.has(c.amount)||distinct.get(c.amount).score<c.score)distinct.set(c.amount,c)}
  const ranked=[...distinct.values()].sort((a,b)=>b.score-a.score);
  const foreign=/(?:NT\$|\bTWD\b|\bUSD\b|\bEUR\b|\bKRW\b)/i.test(lines.join(' '));
  const top=ranked[0],next=ranked[1],certain=!foreign&&top&&top.score>=80&&(!next||top.score-next.score>=8);
  return {date:receiptDate(lines),name:metadata.name,merchant:metadata.merchant,category:metadata.category,routeHints:metadata.routeHints,station:metadata.station,paymentMethod:metadata.paymentMethod,amount:certain?top.amount:0,amountLabel:certain?top.label:'',candidates:ranked.slice(0,10),ambiguous:!!(top&&!certain),foreignCurrency:foreign};
}
function mergeReceiptPasses(results){
  const rows=results.filter(Boolean);if(!rows.length)return parseReceipt('');
  const first=rows[0],best=rows.find(x=>x.amount)||first,amounts=[...new Set(rows.filter(x=>x.amount>0).map(x=>x.amount))];
  const ranked=new Map();for(const r of rows)for(const c of r.candidates||[]){if(!ranked.has(c.amount)||ranked.get(c.amount).score<c.score)ranked.set(c.amount,c)}
  const foreignCurrency=rows.some(x=>x.foreignCurrency);
  const conflict=foreignCurrency||amounts.length>1||rows.some(x=>x.ambiguous&&x.candidates.some(c=>c.score>=80&&x.candidates[0].score-c.score<8&&c.amount!==best.amount));
  // Prefer metadata from passes with a confirmed, matching amount; partial
  // low-quality passes must not erase a complete reading from a stronger pass.
  const reliable=!conflict&&best.amount?rows.filter(r=>r.amount===best.amount):[];
  const unique=(list,key)=>[...new Set(list.map(r=>r[key]).filter(Boolean))];
  const consistent=key=>{const good=unique(reliable,key);if(good.length)return good.length===1?good[0]:'';const values=unique(rows,key);return values.length===1?values[0]:''};
  const category=consistent('category'),generic=genericExpenseName(category);
  let name=consistent('name');
  if(category&&generic){
    const relevant=rows.filter(r=>r.category===category);
    const routeHints=[...new Set(relevant.flatMap(r=>r.routeHints||[]))];
    if(category==='過路費'&&routeHints.length){
      if(routeHints.length===1&&!conflict){const stations=unique(relevant,'station');name=tollRouteName(routeHints[0],stations.length===1?stations[0]:'')}
      else name=generic;
    }else if(!name||name===generic){const moreSpecific=unique(relevant,'name').filter(n=>n!==generic);name=moreSpecific.length===1&&!conflict?moreSpecific[0]:generic}
  }
  return {date:consistent('date'),name,merchant:consistent('merchant'),category,paymentMethod:consistent('paymentMethod'),amount:conflict?0:best.amount,amountLabel:conflict?'':best.amountLabel,candidates:[...ranked.values()].sort((a,b)=>b.score-a.score).slice(0,10),ambiguous:conflict||(!best.amount&&ranked.size>0),foreignCurrency};
}
if(typeof module!=='undefined') module.exports={availableFunds,inventory,parseReceipt,mergeReceiptPasses,receiptCropBounds,receiptAdaptivePixels};
