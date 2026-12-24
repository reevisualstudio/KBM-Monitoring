import {createClient} from '@supabase/supabase-js';
let c; // satu koneksi dipakai ulang
// Simpan hasil baca 30 detik agar pindah menu terasa cepat; dikosongkan setiap ada perubahan data
const cache=new Map();
export const segarkan=()=>cache.clear();
async function cepat(url,init={}){
  const m=(init.method||'GET').toUpperCase(), u=String(url);
  if(m!=='GET'){
    if(m!=='HEAD') cache.clear();
    try{return await fetch(url,init)}finally{if(m!=='HEAD') cache.clear()}
  }
  if(!u.includes('/rest/v1/')) return fetch(url,init);
  const h=new Headers(init.headers), k=[u,h.get('authorization'),h.get('accept'),h.get('range')].join('|');
  const ada=cache.get(k);
  if(ada&&Date.now()-ada.t<30000) return (await ada.r).clone();
  const r=fetch(url,{...init,signal:undefined});
  cache.set(k,{t:Date.now(),r});
  try{const x=await r; if(!x.ok) cache.delete(k); return x.clone()}catch(e){cache.delete(k);throw e}
}
export const db=()=>c??=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{global:{fetch:cepat}});
