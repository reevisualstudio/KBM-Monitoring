// memanggil /api/kelola dengan sesi yang sedang login
import {db,segarkan} from './client';
export async function api(body){
  const {data:{session}}=await db().auth.getSession();
  const r=await fetch('/api/kelola',{method:'POST',headers:{Authorization:`Bearer ${session?.access_token}`},body:JSON.stringify(body)});
  const j=await r.json(); if(!r.ok) throw new Error(j.error);
  segarkan(); return j;
}
