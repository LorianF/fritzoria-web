import type {Book,Line,Voucher,Order} from './types';
export const money = (n:number) => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
export const slugify = (s:string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const unit = (b:Book,f:string) => f==='ebook' ? (b.ebookPrice ?? b.price) : b.price;
export const available = (b:Book,f:string) => f==='ebook' ? b.ebookPrice!==undefined : b.stock>0;
export const isEbookPurchasable = (b:Book) => b.ebookPrice!==undefined && !!b.readable;
export function isVoucherExpired(v:Voucher|undefined){
 return Boolean(v?.expiresAt && Date.parse(v.expiresAt)<=Date.now());
}
export function isVoucherAvailable(v:Voucher|undefined){
 if(!v||!v.active)return false;
 if(isVoucherExpired(v))return false;
 if(v.quota!=null&&(v.usedCount||0)>=v.quota)return false;
 return true;
}
export function voucherUsable(v:Voucher|undefined,subtotal:number){
 return isVoucherAvailable(v) && subtotal>=v!.min;
}
export function totals(lines:Line[],books:Book[],v:Voucher|undefined,courier:string) {
 const valid=lines.map(l=>({...l,book:books.find(b=>b.slug===l.slug&&!b.hidden)}));
 const subtotal=valid.reduce((s,l)=>s+(l.book?unit(l.book,l.format)*l.qty:0),0);
 const physical=lines.some(l=>l.format==='fisik');
 const discount=voucherUsable(v,subtotal)?Math.min(v!.max,Math.floor(subtotal*v!.percent/100)):0;
 const shipping=physical?(subtotal-discount>=250000?0:courier==='Ekspres'?30000:18000):0;
 return {subtotal,discount,shipping,total:subtotal-discount+shipping,physical};
}
export function cartError(lines:Line[],books:Book[]) {
 if(!lines.length)return 'Keranjang masih kosong.';
 const seen=new Set<string>();
 for(const l of lines){
  if(l.format!=='fisik'&&l.format!=='ebook')return 'Format buku tidak valid.';
  const key=`${l.slug}:${l.format}`;
  if(seen.has(key))return 'Terdapat item duplikat di keranjang.';
  seen.add(key);
  const b=books.find(b=>b.slug===l.slug&&!b.hidden);
  if(!b)return 'Ada buku yang sudah tidak tersedia. Hapus dari keranjang.';
  if(!Number.isInteger(l.qty)||l.qty<1)return 'Jumlah buku tidak valid.';
  if(l.format==='ebook'){
   if(!isEbookPurchasable(b))return `E-book ${b.title} belum tersedia untuk dibeli.`;
   if(l.qty!==1)return 'E-book hanya dapat dibeli satu salinan.';
  }else{
   if(!available(b,l.format)||l.qty>b.stock)return `Stok ${b.title} tidak mencukupi.`;
  }
 }
 return '';
}
export const isPaid = (o:Order) => (o.method==='COD' ? ['Selesai','Retur diajukan'] : ['Diproses','Dikirim','Selesai','Retur diajukan']).includes(o.status);
export function ratingFor(slug:string,reviews:{slug:string;rating:number;hidden?:boolean}[]){const rs=reviews.filter(r=>r.slug===slug&&!r.hidden);return {count:rs.length,rating:rs.length?rs.reduce((n,r)=>n+r.rating,0)/rs.length:0};}

// Browser-local identifiers; does not require a secure context.
export function uid(){return globalThis.crypto.randomUUID();}
export function validISBN(value:string){if(/^\d{13}$/.test(value))return [...value].reduce((sum,c,i)=>sum+Number(c)*(i%2?3:1),0)%10===0;if(/^\d{9}[\dXx]$/.test(value))return [...value.toUpperCase()].reduce((sum,c,i)=>sum+(c==='X'?10:Number(c))*(10-i),0)%11===0;return false;}
