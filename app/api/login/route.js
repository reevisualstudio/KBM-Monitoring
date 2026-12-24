import {createClient} from '@supabase/supabase-js';
export async function POST(req){
  const {username='',password=''}=await req.json();
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, off={auth:{persistSession:false}};
  const db=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,off);
  const {data,error}=await db.auth.signInWithPassword({email:`${username.trim().toLowerCase()}@kbm.example.com`,password});
  if(error) return Response.json({error:'Username atau password salah'},{status:401});
  const admin=createClient(url,process.env.SUPABASE_SECRET_KEY,off);
  const {data:p}=await admin.from('profiles').select('status').eq('id',data.user.id).single();
  if(p?.status!=='approved') return Response.json({error:'Akun belum disetujui'},{status:403});
  return Response.json({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
}
