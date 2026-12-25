'use client';
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';

function Lingkar({judul,p}){
  return <div><svg className="cincin lingkar besar" viewBox="0 0 44 44" role="img" aria-label={judul+' '+(p??'belum ada data')}>
    <circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray={`${p||0} 100`} style={{opacity:p?1:0}}/>
    <text x="22" y="26" textAnchor="middle">{p==null?'-':p+'%'}</text></svg><b>{judul}</b></div>;
}
export default function Anak(){
  const {kode}=useParams(),[d,setD]=useState(),[msg,setMsg]=useState('');
  useEffect(()=>{fetch('/api/anak?k='+encodeURIComponent(kode),{cache:'no-store'}).then(r=>r.json())
    .then(j=>j.error?setMsg(j.error):setD(j)).catch(()=>setMsg('Gagal terhubung. Periksa internet lalu muat ulang.'))},[kode]);
  return <main className="anak"><div className="kop"><img src="/logo.png" alt="" width="36" height="36"/>KBM Monitoring</div>
    {msg&&<p className="msg" role="alert">{msg}</p>}{!d&&!msg&&<div className="tunggu"><span className="putar"/></div>}
    {d&&<><section className="panel"><h1>{d.nama}</h1><p>{d.kelas} | Kelompok {d.kelompok}<br/><small>TA {d.tahun}, semester {d.semester}</small></p></section>
      <section className="panel ringkas"><Lingkar judul="Kehadiran ngaji" p={d.hadir}/><Lingkar judul="Materi tercapai" p={d.tercapai}/>
        {d.mudai!=null&&<Lingkar judul="Pengajian muda/i" p={d.mudai}/>}</section>
      <section className="panel"><h2>Pencapaian materi</h2>{!d.materi.length&&<p>Belum ada materi.</p>}
        {d.materi.map((m,i)=><div key={i} className="satu"><div><span>{m.judul}</span><b>{m.nilai==null?'Belum dinilai':m.nilai+'%'}</b></div>
          <div className="bar"><i style={{width:(m.nilai||0)+'%'}}/></div></div>)}</section></>}
  </main>;
}
