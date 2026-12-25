// Ringkasan satu anak untuk orang tua, tanpa login. Kuncinya kode acak di QR kartu.
// Hanya nama, kelas, dan persentase yang dikirim; data pribadi lain tidak.
import {createClient} from '@supabase/supabase-js';
export const dynamic='force-dynamic';
const jawab=(isi,status=200)=>Response.json(isi,{status,headers:{'Cache-Control':'no-store'}});
const persen=(a,b)=>b?Math.round(a/b*100):null;

export async function GET(req){
  const kode=new URL(req.url).searchParams.get('k')||'';
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(kode)) return jawab({error:'Kode QR tidak dikenali'},404);
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const gagal=e=>{console.error(e);return jawab({error:'Data belum bisa dimuat. Coba lagi nanti.'},500)};
  const qr=await db.from('student_qr_codes').select('student_id').eq('token',kode).maybeSingle();
  if(qr.error) return gagal(qr.error);
  if(!qr.data) return jawab({error:'Kode QR tidak dikenali'},404);
  const id=qr.data.student_id;
  const [s,k,p]=await Promise.all([
    db.from('students').select('full_name,groups(name)').eq('id',id).single(),
    db.from('class_students').select('class_id,classes(name)').eq('student_id',id).is('end_date',null).maybeSingle(),
    db.from('raport_periode').select('tahun,semester').maybeSingle()]);
  if(s.error||k.error) return gagal(s.error||k.error);
  // semester yang dipakai raport; bila belum diatur, semester yang sedang berjalan
  const n=new Date(), y=n.getMonth()>=6?n.getFullYear():n.getFullYear()-1;
  const {tahun,semester}=p.data||{tahun:y+'/'+(y+1),semester:n.getMonth()>=6?1:2};
  const a=Number(tahun.slice(0,4)), [dari,sampai]=semester===1?[a+'-07-01',a+'-12-31']:[(a+1)+'-01-01',(a+1)+'-06-30'];
  const [h,m,u]=await Promise.all([
    db.from('presensi').select('status,nilai,kegiatan!inner(tanggal,material_id)').eq('student_id',id).gte('kegiatan.tanggal',dari).lte('kegiatan.tanggal',sampai),
    k.data?db.from('materials').select('id,title,target_date,material_classes!inner(class_id)').eq('material_classes.class_id',k.data.class_id).order('target_date').order('title'):{data:[]},
    db.from('pengajian_hadir').select('status,pengajian!inner(tanggal)').eq('student_id',id).gte('pengajian.tanggal',dari).lte('pengajian.tanggal',sampai)]);
  if(h.error||m.error) return gagal(h.error||m.error);
  const nilai={};
  for(const x of [...h.data].sort((a,b)=>a.kegiatan.tanggal.localeCompare(b.kegiatan.tanggal)))
    if(x.nilai!=null&&x.kegiatan.material_id) nilai[x.kegiatan.material_id]=x.nilai;
  const materi=m.data.filter(x=>x.id in nilai||!x.target_date||(x.target_date>=dari&&x.target_date<=sampai))
    .map(x=>({judul:x.title,nilai:nilai[x.id]??null}));
  const hadir=l=>persen(l.filter(x=>x.status==='H').length,l.length);
  return jawab({nama:s.data.full_name,kelompok:s.data.groups?.name||'-',kelas:k.data?.classes?.name||'-',tahun,semester,
    hadir:hadir(h.data),mudai:hadir(u.data||[]),tercapai:persen(materi.filter(x=>x.nilai>=70).length,materi.length),materi});
}
