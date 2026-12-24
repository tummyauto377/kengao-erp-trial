// Synthetic regression checks. Run: node integration-preview/receipt-photo.test.js
const api=require('./cost.js');
function testImageProcessing(api){
 const {receiptCropBounds,receiptAdaptivePixels}=api;
 const pixels=(w,h,fn)=>{const px=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;px.set([...fn(x,y),255],i)}return px};
 const w=120,h=160,wood=[175,125,72],paper=[215,209,197];
 const b=receiptCropBounds(w,h,pixels(w,h,(x,y)=>x>=10&&x<105&&y>=40&&y<120?paper:wood));
 if(!b||b.x>.10||b.y>.26||b.x+b.w<.875||b.y+b.h<.75||b.w>.9||b.h>.65)throw Error('receipt crop missed paper or included background');
 if(receiptCropBounds(w,h,pixels(w,h,()=>paper))!==null)throw Error('full paper should not crop');
 if(receiptCropBounds(w,h,pixels(w,h,()=>wood))!==null)throw Error('wood should not crop');
 const a=pixels(60,60,(x,y)=>{const z=140+x;if(x===30&&y>20&&y<40)return[20,20,20];return[z,z,z]});
 receiptAdaptivePixels(60,60,a);
 if(a[(30*60+30)*4]>40||a[(30*60+5)*4]<230||a[(30*60+55)*4]<230)throw Error('local shadow correction lost text or retained shading');
 return 4
}
const count=testImageProcessing(api);
const rows=['トンネル有料道路','県道路公社 ル\n2026年1月2日','瀬トンネル有料道路\n佐賀県道路公社\n2026年1月2日\nFE $8\n¥540\n現 金'].map(api.parseReceipt);
const m=api.mergeReceiptPasses(rows);
if(m.amount!==540||m.name!=='三瀨隧道通行費'||m.merchant!=='佐賀県道路公社'||m.category!=='過路費'||m.paymentMethod!=='現金')throw Error('sparse amount before cash label or metadata merge failed');
if(api.parseReceipt('通行券\n¥1000\n現金\nお釣り ¥550').amount)throw Error('cash tender must not be auto filled');
if(api.parseReceipt('レシート\n¥1000\n現金').amount)throw Error('generic unlabeled cash must not be auto filled');
console.log('Image processing: '+count+' passed; receipt parser: 3 passed');
