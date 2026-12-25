// Loaded only by the isolated regression server, never by the application build.
import {books} from './qa-fixtures.mjs';
const original=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(url.pathname==='/rest/v1/books'){
    const slug=url.searchParams.get('slug')?.replace(/^eq\./,'');
    return Response.json(slug?books.filter(b=>b.slug===slug):books);
  }
  if(url.pathname==='/rest/v1/vouchers'){
    const code=url.searchParams.get('code')?.replace(/^eq\./,'');
    const voucher={id:'v-baca10',code:'BACA10',percent:10,max_discount:30000,min_subtotal:150000,quota:null,used_count:0,active:true,description:'Hemat 10%, maksimal Rp30.000. Minimum belanja Rp150.000.',expires_at:null};
    return Response.json(code==='BACA10'?voucher:null);
  }
  if(url.pathname==='/rest/v1/rpc/consume_server_rate_limit')return Response.json(true);
  if(!['localhost','127.0.0.1'].includes(url.hostname)) throw new Error('External request blocked in QA fixture server');
  return original(input,init);
};
