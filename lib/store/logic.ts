import type {Book,Line,Voucher,Order} from './types';
export const money = (n:number) => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
export const slugify = (s:string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const unit = (b:Book,f:string) => f==='ebook' ? (b.ebookPrice ?? b.price) : b.price;
export const isEbookPurchasable = (b:Book) => b.ebookPrice!==undefined && !!b.readable;
export const isEbookComingSoon = (b:Book) => b.ebookPrice!==undefined && !b.readable;
export const available = (b:Book,f:string) => f==='ebook' ? isEbookPurchasable(b) : b.stock>0;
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

export type ShippingEstimate = {
  zone: string;
  regulerDays: string;
  ekspresDays: string;
  regulerCost: number;
  ekspresCost: number;
  freeShipping: boolean;
  remainingForFree: number;
  weightGrams: number;
  billableKg: number;
  sameDayAvailable: boolean;
  sameDayDays?: string;
  sameDayCost?: number;
};

const HARDCOVER_RE = /\b(hc|hardcover|hard cover|limited edition)\b/i;

export function estimateBookWeightGrams(
  book: Pick<Book, 'pages' | 'title' | 'category'>,
): number {
  const isHardcover = HARDCOVER_RE.test(book.title || '');
  const baseCoverGrams = isHardcover ? 220 : 110;
  const pages =
    typeof book.pages === 'number' && Number.isFinite(book.pages) && book.pages > 0
      ? book.pages
      : 260;
  const raw = Math.round((baseCoverGrams + pages * 1.15) / 10) * 10;
  return Math.min(1800, Math.max(180, raw));
}

export function estimateCartWeightGrams(lines: Line[], books: Book[]): number {
  let contentGrams = 0;
  for (const line of lines) {
    if (line.format !== 'fisik' || !Number.isInteger(line.qty) || line.qty < 1) continue;
    const book = books.find((b) => b.slug === line.slug && !b.hidden);
    if (!book) continue;
    contentGrams += estimateBookWeightGrams(book) * line.qty;
  }
  if (contentGrams <= 0) return 0;
  // Include 80 g protective kraft wrap and bubble mailer weight for physical parcels.
  return contentGrams + 80;
}

export function formatWeight(grams: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(grams) ? grams : 0));
  if (safe < 1000) return `${safe} g`;
  const kg = Math.round((safe / 1000) * 100) / 100;
  return `${kg.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`;
}

const SHIPPING_ZONES: {
  zone: string;
  regulerDays: string;
  ekspresDays: string;
  sameDayAvailable?: boolean;
  sameDayDays?: string;
  sameDayCost?: number;
  keywords: RegExp;
  postalPrefixes: RegExp;
}[] = [
  {
    zone: 'Jabodetabek',
    regulerDays: '1-2 hari kerja',
    ekspresDays: '1 hari kerja',
    sameDayAvailable: true,
    sameDayDays: 'Hari yang sama (pesan sebelum 14.00 WIB)',
    sameDayCost: 45000,
    keywords: /\b(jakarta|jakpus|jaksel|jaktim|jakbar|jakut|bogor|depok|tangerang|tangsel|bekasi|serpong|bsd|cikarang|cibubur)\b/i,
    postalPrefixes: /^1[0-7]\d{3}$/,
  },
  {
    zone: 'Pulau Jawa',
    regulerDays: '2-3 hari kerja',
    ekspresDays: '1-2 hari kerja',
    keywords: /\b(bandung|semarang|yogyakarta|jogja|yogya|surabaya|malang|solo|surakarta|cirebon|tasikmalaya|garut|sukabumi|serang|cilegon|banten|purwokerto|tegal|pekalongan|kediri|sidoarjo|gresik|jember|magelang|salatiga|jawa)\b/i,
    postalPrefixes: /^[456]\d{4}$/,
  },
  {
    zone: 'Sumatra, Bali & NTB',
    regulerDays: '3-5 hari kerja',
    ekspresDays: '2-3 hari kerja',
    keywords: /\b(medan|padang|palembang|pekanbaru|lampung|bandar lampung|batam|aceh|banda aceh|bengkulu|jambi|pangkalpinang|bangka|belitung|riau|sumatra|sumatera|denpasar|badung|ubud|gianyar|bali|mataram|lombok|sumbawa|ntb)\b/i,
    postalPrefixes: /^([23]\d{4}|8[0-4]\d{3})$/,
  },
  {
    zone: 'Kalimantan & Sulawesi',
    regulerDays: '4-6 hari kerja',
    ekspresDays: '2-4 hari kerja',
    keywords: /\b(balikpapan|samarinda|pontianak|banjarmasin|palangkaraya|tarakan|kalimantan|makassar|manado|palu|kendari|gorontalo|mamuju|sulawesi)\b/i,
    postalPrefixes: /^(7\d{4}|9[0-6]\d{3})$/,
  },
  {
    zone: 'Maluku, NTT & Papua',
    regulerDays: '5-8 hari kerja',
    ekspresDays: '3-5 hari kerja',
    keywords: /\b(kupang|flores|labuan bajo|sumba|ntt|ambon|ternate|maluku|jayapura|sorong|manokwari|merauke|timika|papua)\b/i,
    postalPrefixes: /^(8[5-7]\d{3}|9[7-9]\d{3})$/,
  },
];

export function estimateShippingZone(
  destination: string,
  orderSubtotal: number,
  weightGrams = 350,
): ShippingEstimate {
  const cleaned = destination.trim();
  const safeSubtotal = Math.max(0, Math.floor(Number.isFinite(orderSubtotal) ? orderSubtotal : 0));
  const safeWeight = Math.max(0, Math.round(Number.isFinite(weightGrams) ? weightGrams : 350));
  const billableKg = safeWeight > 0 ? Math.max(1, Math.ceil(safeWeight / 1000)) : 0;
  const freeShipping = safeSubtotal >= 250000;
  const remainingForFree = Math.max(0, 250000 - safeSubtotal);
  const postalMatch = cleaned.match(/\b(\d{5})\b/)?.[1] || '';

  const matched = SHIPPING_ZONES.find(
    (z) =>
      (postalMatch && z.postalPrefixes.test(postalMatch)) ||
      (cleaned.length >= 2 && z.keywords.test(cleaned)),
  );

  const sameDayAvailable = Boolean(matched?.sameDayAvailable);

  return {
    zone: matched?.zone || 'Seluruh Indonesia',
    regulerDays: matched?.regulerDays || '2-5 hari kerja',
    ekspresDays: matched?.ekspresDays || '1-3 hari kerja',
    regulerCost: freeShipping ? 0 : 18000,
    ekspresCost: freeShipping ? 0 : 30000,
    freeShipping,
    remainingForFree,
    weightGrams: safeWeight,
    billableKg,
    sameDayAvailable,
    ...(sameDayAvailable
      ? {
          sameDayDays: matched?.sameDayDays,
          sameDayCost: freeShipping ? 0 : matched?.sameDayCost,
        }
      : {}),
  };
}

export function suggestFreeShippingFillers(books: Book[], cart: Line[], remaining: number, limit = 3): Book[] {
  if (remaining <= 0 || limit <= 0) return [];
  const inCart = new Set(cart.map((l) => l.slug));
  const candidates = books.filter(
    (b) => !b.hidden && !b.preorder && b.stock > 0 && b.price > 0 && !inCart.has(b.slug),
  );
  // Prefer single books that bridge the remaining gap closely, then high-value nearby picks.
  return [...candidates]
    .sort((a, b) => {
      const aBridges = a.price >= remaining ? 1 : 0;
      const bBridges = b.price >= remaining ? 1 : 0;
      if (aBridges !== bBridges) return bBridges - aBridges;
      const aDist = Math.abs(a.price - remaining);
      const bDist = Math.abs(b.price - remaining);
      if (aDist !== bDist) return aDist - bDist;
      return a.price - b.price;
    })
    .slice(0, limit);
}

// Browser-local identifiers; does not require a secure context.
export function uid(){return globalThis.crypto.randomUUID();}
export function validISBN(value:string){if(/^\d{13}$/.test(value))return [...value].reduce((sum,c,i)=>sum+Number(c)*(i%2?3:1),0)%10===0;if(/^\d{9}[\dXx]$/.test(value))return [...value.toUpperCase()].reduce((sum,c,i)=>sum+(c==='X'?10:Number(c))*(10-i),0)%11===0;return false;}
