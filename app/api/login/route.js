import {createClient} from '@supabase/supabase-js';
export async function POST(req){
  const {username='',password=''}=await req.json();
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, off={auth:{persistSession:false}};
  const db=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,off);
  const email=`${username.replace(/\s/g,'').toLowerCase()}@kbm.example.com`;
  let {data,error}=await db.auth.signInWithPassword({email,password});
  // keyboard HP sering menambah spasi di akhir password
  if(error&&password!==password.trim()) ({data,error}=await db.auth.signInWithPassword({email,password:password.trim()}));
  if(error) return Response.json({error:/ban/i.test(error.message)?'Akun dinonaktifkan atau masih menunggu persetujuan':'Username atau password salah'},{status:401});
  // dibaca dengan sesi akun itu sendiri, tanpa koneksi tambahan memakai kunci rahasia
  const {data:p}=await db.from('profiles').select('status').eq('id',data.user.id).single();
  if(p?.status!=='approved') return Response.json({error:'Akun belum disetujui'},{status:403});
  return Response.json({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
}
