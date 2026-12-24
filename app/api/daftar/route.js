import {createClient} from '@supabase/supabase-js';
export const dynamic='force-dynamic';
const server=()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const gagal=(error,status=400)=>Response.json({error},{status});

export async function GET(){
  const {data,error}=await server().from('groups').select('id,name').order('name');
  return error?gagal(error.message,500):Response.json(data);
}
export async function POST(req){
  const {nama='',username='',password='',ulang='',hp='',group='',peran='guru'}=await req.json();
  const u=username.trim().toLowerCase();
  if(!nama.trim()||!hp||!group||!/^[a-z0-9._]{3,30}$/.test(u)) return gagal('Data belum lengkap atau username tidak valid');
  if(password.length<8||password!==ulang) return gagal('Password minimal 8 karakter dan harus sama');
  if(!['guru','kepsek'].includes(peran)) return gagal('Pilihan akun tidak valid');
  const db=server();
  const {data,error}=await db.auth.admin.createUser({email:`${u}@kbm.example.com`,password,email_confirm:true});
  if(error) return gagal('Gagal mendaftar: '+error.message);
  // Kepala Sekolah dikunci sampai disetujui Admin, jadi tidak bisa login sama sekali
  if(peran==='kepsek'){
    const k=await db.auth.admin.updateUserById(data.user.id,{ban_duration:'876000h'});
    if(k.error){await db.auth.admin.deleteUser(data.user.id);return gagal('Gagal mendaftar: '+k.error.message)}
  }
  const p=await db.from('profiles').insert({id:data.user.id,username:u,full_name:nama.trim(),phone:hp,group_id:group,role:peran,status:'pending'});
  if(p.error){await db.auth.admin.deleteUser(data.user.id);return gagal(p.error.message)}
  return Response.json({ok:true});
}
