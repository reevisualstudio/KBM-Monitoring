'use client';
import {useState} from 'react';
import Shell from '../shell';
import {Kehadiran,Target,useRentang} from '../laporan';
function Isi({me}){
  const r=useRentang(),[tab,setTab]=useState('hadir');
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  return <><h1>Rekap</h1>
    <div className="tab">{[['hadir','Laporan kehadiran'],['target','Target pembelajaran']].map(([k,t])=><button key={k} className={tab===k?'on':''} aria-pressed={tab===k} onClick={()=>setTab(k)}>{t}</button>)}</div>
    {r.filter}{tab==='hadir'?<Kehadiran me={me} dari={r.dari} sampai={r.sampai}/>:<Target dari={r.dari} sampai={r.sampai}/>}</>;
}
export default function P(){return <Shell aktif="/rekap">{me=><Isi me={me}/>}</Shell>}
