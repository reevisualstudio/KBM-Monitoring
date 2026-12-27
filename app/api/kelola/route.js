import {createClient} from '@supabase/supabase-js';
export const dynamic='force-dynamic';
const gagal=(error,status=400)=>Response.json({error},{status});

// Memastikan pemanggil adalah admin atau kepsek yang sudah disetujui
async function periksa(req){
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const {data:{user}}=await db.auth.getUser(req.headers.get('authorization')?.replace('Bearer ',''));
  if(!user) return {db};
  const {data:me}=await db.from('profiles').select('*').eq('id',user.id).single();
  return {db,me:me?.status==='approved'&&['admin','kepsek'].includes(me.role)?me:null};
}
export async function GET(req){
  const {db,me}=await periksa(req);
  if(!me) return gagal('Silakan login sebagai Admin atau Kepala Sekolah',403);
  let q=db.from('profiles').select('id,full_name,username,phone,role,groups(name)').eq('status','pending');
  if(me.role==='kepsek') q=q.eq('group_id',me.group_id).eq('role','guru');
  else q=q.in('role',['guru','kepsek']);
  const [a,g]=await Promise.all([q,db.from('groups').select('id,name').order('name')]);
  if(a.error||g.error) return gagal((a.error||g.error).message,500);
  return Response.json({role:me.role,antre:a.data,groups:g.data});
}
export async function POST(req){
  const {db,me}=await periksa(req);
  if(!me) return gagal('Tidak berwenang',403);
  const b=await req.json();
  // akun Admin dan Owner hanya boleh diubah atau dihapus oleh Owner
  if(['username','password','hapus'].includes(b.aksi)){
    const {data:t}=await db.from('profiles').select('*').eq('id',b.id).maybeSingle();
    if(!t) return gagal('Akun tidak ditemukan',404);
    if((t.role==='admin'||t.owner)&&!me.owner) return gagal('Hanya Owner',403);
    if(t.owner&&b.aksi!=='password') return gagal('Akun Owner tidak bisa diubah atau dihapus');
    if(b.aksi==='password'){
      if(me.role!=='admin') return gagal('Hanya Owner atau Admin',403);
      if(!(b.password?.length>=8)) return gagal('Password minimal 8 karakter');
      // sekaligus memperbaiki akun yang tidak bisa masuk: email disamakan dan kuncian dibuka
      const r=await db.auth.admin.updateUserById(b.id,{password:b.password,email:`${t.username}@kbm.example.com`,email_confirm:true,...(t.status==='approved'&&{ban_duration:'none'})});
      return r.error?gagal(r.error.message):Response.json({ok:true});
    }
  }
  if(b.aksi==='putuskan'){
    if(!['approved','rejected'].includes(b.status)) return gagal('Status tidak valid');
    let q=db.from('profiles').update({status:b.status}).eq('id',b.id).eq('status','pending');
    if(me.role==='kepsek') q=q.eq('group_id',me.group_id).eq('role','guru');
    else q=q.in('role',['guru','kepsek']);
    const {data,error}=await q.select('id,role');
    if(error||!data.length) return gagal(error?.message||'Data tidak ditemukan');
    if(b.status==='approved'&&data[0].role==='kepsek'){
      const k=await db.auth.admin.updateUserById(b.id,{ban_duration:'none'});
      if(k.error){await db.from('profiles').update({status:'pending'}).eq('id',b.id);return gagal(k.error.message)}
    }
    return Response.json({ok:true});
  }
  if(b.aksi==='username'){
    if(me.role!=='admin') return gagal('Hanya Admin',403);
    const u=(b.username||'').trim().toLowerCase();
    if(!/^[a-z0-9._]{3,30}$/.test(u)) return gagal('Username 3-30 huruf kecil, angka, titik, atau garis bawah');
    const {data:lama}=await db.from('profiles').select('username').eq('id',b.id).single();
    const a=await db.auth.admin.updateUserById(b.id,{email:`${u}@kbm.example.com`,email_confirm:true});
    if(a.error) return gagal(a.error.message);
    const p=await db.from('profiles').update({username:u}).eq('id',b.id);
    if(p.error){await db.auth.admin.updateUserById(b.id,{email:`${lama.username}@kbm.example.com`,email_confirm:true});return gagal(p.error.message)}
    return Response.json({ok:true});
  }
  if(b.aksi==='hapus'){
    if(b.id===me.id) return gagal('Akun sendiri tidak bisa dihapus');
    let q=db.from('profiles').select('id').eq('id',b.id).in('role',me.owner?['admin','guru','kepsek','penguji']:me.role==='admin'?['guru','kepsek','penguji']:['guru']);
    if(me.role==='kepsek') q=q.eq('group_id',me.group_id);
    const {data:t}=await q.maybeSingle();
    if(!t) return gagal('Akun tidak ditemukan atau Anda tidak berwenang',404);
    const tc=await db.from('teacher_classes').delete().eq('teacher_id',b.id);
    if(tc.error) return gagal(tc.error.message);
    const p=await db.from('profiles').delete().eq('id',b.id);
    if(p.error){
      if(p.error.code!=='23503') return gagal(p.error.message);
      // punya riwayat: akun dikunci dan disembunyikan, laporan tetap utuh
      const k=await db.auth.admin.updateUserById(b.id,{ban_duration:'876000h'});
      if(k.error) return gagal(k.error.message);
      const u=await db.from('profiles').update({status:'rejected'}).eq('id',b.id);
      return u.error?gagal(u.error.message):Response.json({ok:true,nonaktif:true});
    }
    const a=await db.auth.admin.deleteUser(b.id);
    return a.error?gagal(a.error.message):Response.json({ok:true});
  }
  // membuat akun: Admin semua peran, Kepala Sekolah hanya Penguji
  const peran=['admin','kepsek','guru','penguji'].includes(b.peran)?b.peran:'kepsek';
  if(me.role!=='admin'&&peran!=='penguji') return gagal('Hanya Admin',403);
  if(peran==='admin'&&!me.owner) return gagal('Akun Admin hanya bisa dibuat Owner',403);
  const perluKelompok=peran==='kepsek'||peran==='guru';
  const u=(b.username||'').trim().toLowerCase();
  if(!b.nama||(perluKelompok&&!b.group)||!/^[a-z0-9._]{3,30}$/.test(u)||!(b.password?.length>=8)) return gagal('Data belum lengkap atau tidak valid');
  const {data,error}=await db.auth.admin.createUser({email:`${u}@kbm.example.com`,password:b.password,email_confirm:true});
  if(error) return gagal(error.message);
  const p=await db.from('profiles').insert({id:data.user.id,username:u,full_name:b.nama.trim(),phone:b.hp?.trim()||null,group_id:perluKelompok?b.group:null,role:peran,status:'approved'});
  if(p.error){await db.auth.admin.deleteUser(data.user.id);return gagal(p.error.message)}
  // pastikan akun baru benar-benar bisa dipakai masuk sebelum dinyatakan berhasil
  const coba=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
  const masuk=await coba.auth.signInWithPassword({email:`${u}@kbm.example.com`,password:b.password});
  if(masuk.error){
    await db.from('profiles').delete().eq('id',data.user.id); await db.auth.admin.deleteUser(data.user.id);
    return gagal('Akun tidak bisa dipakai masuk: '+masuk.error.message);
  }
  return Response.json({ok:true,username:u});
}
