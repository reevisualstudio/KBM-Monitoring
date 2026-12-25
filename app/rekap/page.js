'use client';
import {useEffect,useRef,useState} from 'react';
import {db} from '../client';
import {tanya,beritahu} from '../konfirmasi';
import {tunggu} from '../loading-layar';
import Unduh from '../unduh';
import {unduhAbsen} from '../absen';
import Shell from '../shell';
import PerAnak from '../pencapaian-anak';
import {Kehadiran,Target,useRentang} from '../laporan';
function Isi({me}){
  const ref=useRef(),r=useRentang(),[tab,setTab]=useState('hadir');
  const [kelas,setKelas]=useState([]),[gid,setGid]=useState(me.role==='admin'?'':me.group_id),[kid,setKid]=useState(''),[versi,setVersi]=useState(0);
  useEffect(()=>{db().from('classes').select('id,name,group_id,groups(name)').order('name').then(x=>setKelas(x.data||[]))},[]);
  const pilihan=kelas.filter(k=>!gid||k.group_id===gid);
  const kelompok=[...new Map(kelas.map(k=>[k.group_id,k.groups?.name]))];
  const ids=kid?[kid]:gid?pilihan.map(k=>k.id):null;
  async function hapus(k){
    if(!await tanya('Hapus kegiatan '+k.nama+' beserta absensi dan nilainya?',{ya:'Ya, hapus',bahaya:true})) return;
    await tunggu('Menghapus…',async()=>{
      const {data,error}=await db().from('kegiatan').delete().eq('id',k.id).select('id');
      if(error||!data.length) return beritahu(error?.message||'Tidak bisa dihapus: tidak punya izin');
      setVersi(v=>v+1);
    });
  }
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  return <><h1>Rekap</h1>
    <div className="tab">{[['hadir','Laporan kehadiran'],['target','Pencapaian Materi']].map(([k,t])=><button key={k} className={tab===k?'on':''} aria-pressed={tab===k} onClick={()=>setTab(k)}>{t}</button>)}</div>
    {r.filter}
    {<section className="panel saring">
      {me.role==='admin'&&<select aria-label="Kelompok" value={gid} onChange={e=>{setGid(e.target.value);setKid('')}}><option value="">Semua kelompok</option>{kelompok.map(([i,n])=><option key={i} value={i}>{n}</option>)}</select>}
      <select aria-label="Kelas" value={kid} onChange={e=>setKid(e.target.value)}><option value="">Semua kelas</option>{pilihan.map(k=><option key={k.id} value={k.id}>{k.name}{!gid&&', '+k.groups?.name}</option>)}</select></section>}
    <Unduh sasaran={ref} judul={tab==='hadir'?'Laporan kehadiran':'Pencapaian materi'} dari={r.dari} sampai={r.sampai}
      buat={tab==='hadir'?()=>unduhAbsen(me,r.dari,r.sampai,ids):undefined}/>
    <div ref={ref}>{tab==='hadir'?<Kehadiran me={me} dari={r.dari} sampai={r.sampai} ids={ids} hapus={hapus} versi={versi}/>:<Target dari={r.dari} sampai={r.sampai} ids={ids}/>}</div>
    {tab==='target'&&<PerAnak me={me} ids={ids} dari={r.dari} sampai={r.sampai}/>}</>;
}
export default function P(){return <Shell aktif="/rekap">{me=><Isi me={me}/>}</Shell>}
