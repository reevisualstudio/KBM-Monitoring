'use client';
import {useRef,useState} from 'react';
import Unduh from '../unduh';
import {unduhAbsen} from '../absen';
import Shell from '../shell';
import {Kehadiran,Target,useRentang} from '../laporan';
function Isi({me}){
  const ref=useRef(),r=useRentang(),[tab,setTab]=useState('hadir');
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  return <><h1>Rekap</h1>
    <div className="tab">{[['hadir','Laporan kehadiran'],['target','Target pembelajaran']].map(([k,t])=><button key={k} className={tab===k?'on':''} aria-pressed={tab===k} onClick={()=>setTab(k)}>{t}</button>)}</div>
    {r.filter}<Unduh buat={tab==='hadir'?()=>unduhAbsen(me,r.dari,r.sampai):undefined} sasaran={ref} judul={tab==='hadir'?'Laporan kehadiran':'Laporan target materi'} dari={r.dari} sampai={r.sampai}/>
    <div ref={ref}>{tab==='hadir'?<Kehadiran me={me} dari={r.dari} sampai={r.sampai}/>:<Target dari={r.dari} sampai={r.sampai}/>}</div></>;
}
export default function P(){return <Shell aktif="/rekap">{me=><Isi me={me}/>}</Shell>}
