export type Line={name:string;quantity:number;priceMinor:number;productId?:string};
type RecordData={cardPaidAt?:string;refundedMinor?:number;status?:string;$id:string;businessId:string;name:string;totalMinor?:number;priceMinor?:number;discountMinor?:number;deliveryFeeMinor?:number;cashReceivedAt?:string;paymentMethod:string;$createdAt:string};
function escape(value:string){
  return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
const money=(n:number)=>'INR '+(n/100).toFixed(2);
export function billHtml(row:RecordData,lines:Line[],shop:string){
  const paid=row.cashReceivedAt??row.cardPaidAt;
  const refunded=row.refundedMinor??0;
  const total=row.totalMinor??row.priceMinor??0;
  const fee=row.deliveryFeeMinor??0;
  const discount=row.discountMinor??0;
  const items=lines.length?lines:[{name:row.name,quantity:1,priceMinor:total+discount-fee}];
  const subtotal=items.reduce((s,l)=>s+l.quantity*l.priceMinor,0);
  if(![total,discount,fee,refunded,subtotal].every(x=>Number.isSafeInteger(x)&&x>=0)||refunded>total||
     items.some(x=>!Number.isSafeInteger(x.quantity)||x.quantity<1||!Number.isSafeInteger(x.priceMinor)||x.priceMinor<0)||subtotal+fee-discount!==total)throw new Error('Totals do not match. Refresh the order before printing.');
  return '<!doctype html><meta charset="utf-8"><style>body{font:16px sans-serif;color:#152345;padding:35px}header{color:#4054d7;font-weight:bold;font-size:24px}table{border-collapse:collapse;width:100%;margin-top:30px}td,th{text-align:right;padding:12px;border-bottom:1px solid #d0d9ea}td:first-child,th:first-child{text-align:left;word-break:break-word}p{line-height:1.6}small{color:#45546b}</style>'+
    '<header>TownTap</header><h1>'+(row.cashReceivedAt?'Paid invoice and cash receipt':row.cardPaidAt?'Card payment receipt':'Order statement')+'</h1>'+
    '<h2>'+escape(shop)+'</h2><p>Business '+escape(row.businessId)+'<br>Reference '+escape(row.$id)+'<br>Created '+escape(new Date(row.$createdAt).toISOString())+'</p>'+
    '<table><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr>'+
    items.map(line=>'<tr><td>'+escape(line.name)+'</td><td>'+line.quantity+'</td><td>'+money(line.priceMinor)+'</td><td>'+money(line.quantity*line.priceMinor)+'</td></tr>').join('')+
    [['Subtotal',subtotal],['Discount',-discount],['Delivery',fee],['Total',total],...(refunded?[['Returned to card',-refunded],['Net paid',total-refunded]]:[])].map(([label,cost])=>'<tr><th colspan="3">'+label+'</th><td>'+money(Number(cost))+'</td></tr>').join('')+
    '</table><p>'+escape(row.paymentMethod.replaceAll('_',' '))+(paid?' · Received '+escape(new Date(paid).toISOString()):['cancelled','rejected'].includes(row.status??'')?' · No payment recorded':' · Payment pending')+'</p>'+
    '<small>TownTap records the agreed amount. No separate tax is calculated. Contact the seller for a statutory tax invoice.</small>';
}
