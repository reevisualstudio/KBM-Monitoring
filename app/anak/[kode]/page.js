'use client';
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import {jenisTampil,persen,namaBulan,total,tercapai} from '../data';
import {unduhAnak} from '../pdf-anak';

function Lingkar({judul,p}){
  return <div><svg className="cincin lingkar besar" viewBox="0 0 44 44" role="img" aria-label={judul+' '+(p??'belum ada data')}>
    <circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray={`${p||0} 100`} style={{opacity:p?1:0}}/>
    <text x="22" y="26" textAnchor="middle">{p==null?'-':p+'%'}</text></svg><b>{judul}</b></div>;
}
const Batang=({label,p,warna})=><div className="satu"><div><span>{label}</span><b>{p==null?'Belum dinilai':p+'%'}</b></div>
  <div className="bar"><i style={{width:(p||0)+'%',background:warna}}/></div></div>;

export default function Anak(){
  const {kode}=useParams(),[d,setD]=useState(),[msg,setMsg]=useState(''),[sibuk,setSibuk]=useState(false);
  const jenis=d?jenisTampil(d):[];
  useEffect(()=>{fetch('/api/anak?k='+encodeURIComponent(kode),{cache:'no-store'}).then(r=>r.json())
    .then(j=>j.error?setMsg(j.error):setD(j)).catch(()=>setMsg('Gagal terhubung. Periksa internet lalu muat ulang.'))},[kode]);
  async function unduh(){
    setSibuk(true);
    try{await unduhAnak(d)}catch(e){setMsg('PDF gagal dibuat: '+e.message)}
    setSibuk(false);
  }
  return <main className="anak"><div className="kop"><img src="/ppg.png" alt="" width="40" height="40"/>KBM Monitoring</div>
    {msg&&<p className="msg" role="alert">{msg}</p>}{!d&&!msg&&<div className="tunggu"><span className="putar"/></div>}
    {d&&<><section className="panel"><h1>{d.nama}</h1>
        <dl>{[['Kelompok',d.kelompok],['Kelas',d.kelas],['Umur',d.umur==null?'-':d.umur+' tahun']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <button className="btn lebar" disabled={sibuk} onClick={unduh}>{sibuk?'Membuat PDF…':'Unduh laporan lengkap (PDF)'}</button></section>
      <section className="panel"><h2>Ringkasan TA {d.tahun}, semester {d.semester}</h2><div className="ringkas">
        {jenis.map(([k,label])=>{const t=total(d,k);return t[1]?<Lingkar key={k} judul={label} p={persen(t)}/>:null})}
        <Lingkar judul="Materi tercapai" p={tercapai(d)}/></div></section>
      <section className="panel"><div className="judul"><h2>Kehadiran per bulan</h2></div>
        {!d.bulan.length&&<p>Belum ada data kehadiran.</p>}
        {d.bulan.map(b=><div key={b.bulan}><h3>{namaBulan(b.bulan)}</h3>{jenis.map(([k,label,warna])=>b[k]&&<Batang key={k} label={label+' ('+b[k][0]+'/'+b[k][1]+')'} p={persen(b[k])} warna={warna}/>)}</div>)}</section>
      <section className="panel"><h2>Pencapaian materi per bulan</h2>
        {!d.bulanan.length&&<p>Belum ada penilaian materi dari guru.</p>}
        {d.bulanan.map(b=><div key={b.bulan}><h3>{namaBulan(b.bulan)}</h3>{b.materi.map((m,i)=><Batang key={i} label={m.judul} p={m.nilai} warna={m.nilai>=70?undefined:'#d99a1e'}/>)}</div>)}</section>
      <section className="panel"><h2>Hasil evaluasi semester</h2>
        {!d.materi.length&&<p>Belum ada hasil ujian pada semester ini.</p>}
        {d.materi.map((m,i)=><Batang key={i} label={m.judul} p={m.nilai} warna={m.nilai>=70?undefined:'#d99a1e'}/>)}</section></>}
  </main>;
}
