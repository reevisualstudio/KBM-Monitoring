import {createClient} from '@supabase/supabase-js';
export const dynamic='force-dynamic';

// Dipanggil Vercel Cron sekali sehari (vercel.json) agar proyek Supabase gratis tidak dijeda
export async function GET(){
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const waktu=new Date().toISOString();
  const {error}=await db.from('ping_log').upsert({id:1,waktu});
  return error?Response.json({error:error.message},{status:500}):Response.json({ok:true,waktu});
}
