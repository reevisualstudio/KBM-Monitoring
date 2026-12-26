// Ringkasan satu anak untuk orang tua, tanpa login. Kuncinya kode acak di QR kartu.
// Hanya nama, kelompok, kelas, umur, kehadiran, dan nilai ujian yang dikirim.
import {createClient} from '@supabase/supabase-js';
export const dynamic='force-dynamic';
const jawab=(isi,status=200)=>Response.json(isi,{status,headers:{'Cache-Control':'no-store'}});
const umur=t=>{if(!t) return null; const l=new Date(t), n=new Date(); return n.getFullYear()-l.getFullYear()-(n<new Date(n.getFullYear(),l.getMonth(),l.getDate())?1:0)};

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
    db.from('students').select('full_name,birth_date,groups(name)').eq('id',id).single(),
    db.from('class_students').select('classes(name)').eq('student_id',id).is('end_date',null).maybeSingle(),
    db.from('raport_periode').select('tahun,semester').maybeSingle()]);
  if(s.error||k.error) return gagal(s.error||k.error);
  // semester yang dipakai raport; bila belum diatur, semester yang sedang berjalan
  const n=new Date(), y=n.getMonth()>=6?n.getFullYear():n.getFullYear()-1;
  const {tahun,semester}=p.data||{tahun:y+'/'+(y+1),semester:n.getMonth()>=6?1:2};
  const a=Number(tahun.slice(0,4)), [dari,sampai]=semester===1?[a+'-07-01',a+'-12-31']:[(a+1)+'-01-01',(a+1)+'-06-30'];
  const [ngaji,mudai,ikut]=await Promise.all([
    db.from('presensi').select('status,nilai,kegiatan!inner(tanggal,material_id)').eq('student_id',id).gte('kegiatan.tanggal',dari).lte('kegiatan.tanggal',sampai),
    db.from('pengajian_hadir').select('status,pengajian!inner(tingkat,tanggal)').eq('student_id',id).gte('pengajian.tanggal',dari).lte('pengajian.tanggal',sampai),
    db.from('ujian_peserta').select('ujian!inner(id,paket_id,waktu)').eq('student_id',id).gte('ujian.waktu',dari+'T00:00:00+07:00').lte('ujian.waktu',sampai+'T23:59:59+07:00')]);
  if(ngaji.error) return gagal(ngaji.error);
  // kehadiran per bulan: {ngaji:[hadir,jumlah], kelompok:.., desa:.., daerah:..}
  const bulan={};
  const catat=(tanggal,jenis,status)=>{const v=(bulan[tanggal.slice(0,7)]??={})[jenis]??=[0,0]; if(status==='H') v[0]++; v[1]++};
  for(const x of ngaji.data) catat(x.kegiatan.tanggal,'ngaji',x.status);
  for(const x of mudai.data||[]) catat(x.pengajian.tanggal,x.pengajian.tingkat,x.status);
  // pencapaian materi per bulan dari nilai harian guru (nilai terbaru dalam bulan itu)
  const perBulan={};
  for(const x of [...ngaji.data].sort((a,b)=>a.kegiatan.tanggal.localeCompare(b.kegiatan.tanggal)))
    if(x.nilai!=null&&x.kegiatan.material_id) (perBulan[x.kegiatan.tanggal.slice(0,7)]??={})[x.kegiatan.material_id]=x.nilai;
  let bulanan=[];
  const idMateri=[...new Set(Object.values(perBulan).flatMap(o=>Object.keys(o)))];
  if(idMateri.length){
    const t=await db.from('materials').select('id,title').in('id',idMateri);
    if(t.error) return gagal(t.error);
    bulanan=Object.keys(perBulan).sort().map(b=>({bulan:b,materi:Object.entries(perBulan[b]).map(([i,n])=>({judul:t.data.find(m=>m.id===i)?.title||'-',nilai:n}))}));
  }
  // materi dari hasil ujian terbaru tiap paket
  let materi=[];
  if(ikut.data?.length){
    const v=await db.from('ujian_nilai').select('ujian_id,butir_id,nilai').eq('student_id',id).in('ujian_id',ikut.data.map(x=>x.ujian.id));
    if(v.error) return gagal(v.error);
    const paket={};
    for(const u of ikut.data.map(x=>x.ujian).sort((a,b)=>new Date(a.waktu)-new Date(b.waktu))) if(v.data.some(x=>x.ujian_id===u.id)) paket[u.paket_id]=u;
    const ids=Object.keys(paket).map(Number);
    if(ids.length){
      const b=await db.from('ujian_butir').select('id,paket_id,urutan,nama').in('paket_id',ids).order('paket_id').order('urutan');
      if(b.error) return gagal(b.error);
      materi=b.data.map(x=>{const n=v.data.find(y=>y.ujian_id===paket[x.paket_id].id&&y.butir_id===x.id);return {judul:x.nama,nilai:n?n.nilai*25:null}});
    }
  }
  return jawab({nama:s.data.full_name,kelompok:s.data.groups?.name||'-',kelas:k.data?.classes?.name||'-',umur:umur(s.data.birth_date),tahun,semester,
    bulan:Object.keys(bulan).sort().map(b=>({bulan:b,...bulan[b]})),bulanan,materi});
}
