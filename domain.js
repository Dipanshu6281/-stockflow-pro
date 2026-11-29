export const rates=[0,5,12,18,28];
export const label=(v,max=80)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max?v.trim():null;
export const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export const money=v=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(v/100);
export function paise(v){if(typeof v!=='string'||!/^\d{1,6}(\.\d{1,2})?$/.test(v))throw Error('Enter a valid amount');const [a,b='']=v.split('.');return Number(a)*100+Number(b.padEnd(2,'0'))}
export function quote(products,cart){
 if(!Array.isArray(cart)||!cart.length||cart.length>40)throw Error('Add 1–40 different products');
 const seen=new Set();
 const lines=cart.map(item=>{
 if(!item||typeof item.id!=='string'||seen.has(item.id)||!int(item.qty,1,1000))throw Error('Invalid cart');seen.add(item.id);
 const p=products.find(p=>p.id===item.id);if(!p||p.active===false||p.stock<item.qty)throw Error('Insufficient stock or unavailable product');
 const subtotal=p.price*item.qty,tax=Math.round(subtotal*p.gst/100);
 return {id:p.id,name:p.name,sku:p.sku,qty:item.qty,price:p.price,cost:p.cost,gst:p.gst,subtotal,tax,total:subtotal+tax};
 });
 return {lines,subtotal:lines.reduce((a,l)=>a+l.subtotal,0),tax:lines.reduce((a,l)=>a+l.tax,0),total:lines.reduce((a,l)=>a+l.total,0),grossProfit:lines.reduce((a,l)=>a+l.subtotal-l.cost*l.qty,0)};
}
export function checkout(state,cart,meta){
 const previous=state.sales.find(s=>s.requestId===meta.requestId);
 if(previous){if(previous.cashier!==meta.cashier)throw Error('Request ID already used');return {state,sale:previous,reused:true}}
 if(state.sales.length>=1000)throw Error('Demo sales limit reached');
 const q=quote(state.products,cart);
 const sale={...q,id:meta.id,requestId:meta.requestId,customer:meta.customer,cashier:meta.cashier,createdAt:meta.createdAt};
 const products=state.products.map(p=>({...p,stock:p.stock-(q.lines.find(l=>l.id===p.id)?.qty||0)}));
 return {state:{...state,products,sales:[sale,...state.sales]},sale,reused:false};
}
export function csvCell(v){let s=String(v??'');if(/^[\s]*[=+\-@]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
