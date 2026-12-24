// Synthetic OCR item-name regression tests.
function runRouteTests(api){
const {parseReceipt:p,mergeReceiptPasses:m}=api;
const receipt=(line)=>'領収書\n料金所 福岡西\n\'26年12月24日\n通行料金 ¥630\n'+line;
const cases=[
['split route lines',m([p(receipt('現金\n都市高速')),p('通行料金 ¥630\n現金 都市高速 ¥630')]).name,'都市高速通行費（福岡西）'],
['前原 separate route',p(receipt('現金\n前原道路')).name,'前原道路通行費（福岡西）'],
['route disagreements generic',m([p(receipt('現金\n都市高速')),p(receipt('現金\n前原道路'))]).name,'道路通行費'],
['generic fallback when inconsistent toll names',m([p('料金所 A\n通行料金 ¥630'),p('料金所 B\n通行料金 ¥630')]).name,'道路通行費'],
['specific route beats generic pass',m([p('通行料金 ¥630\n現金'),p('通行料金 ¥630\n都市高速')]).name,'都市高速通行費'],
['known tunnel preserved',p('三瀬トンネル有料道路\n佐賀県道路公社\n現金 ¥370').name,'三瀨隧道通行費'],
['unknown category not invented',m([p('合計 ¥100')]).name,''],
['ambiguous amount still blank',m([p('通行料金 ¥630'),p('通行料金 ¥150')]).amount,0],
['matching amount unaffected',m([p(receipt('現金\n都市高速')),p('通行料金 ¥630\n現金 都市高速 ¥630')]).amount,630]
];return cases.map(([name,actual,expected])=>({name,actual,expected,pass:actual===expected}))}
const results=runRouteTests(require('./cost.js'));for(const r of results)if(!r.pass){console.error(r);process.exitCode=1}console.log(results.filter(r=>r.pass).length+'/'+results.length+' passed');