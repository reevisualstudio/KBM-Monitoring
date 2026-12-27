'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import {beritahu} from '../konfirmasi';
import {tunggu} from '../loading-layar';
import {kelasAktif} from '../profil-siswa';
import {ambilRiwayat,unduhRiwayat,periodeKelas} from '../riwayat-data';

function Isi({me}){
  const admin=me.role==='admin';
  const [list,setList]=useState(),[groups,setGroups]=useState([]),[gid,setGid]=useState(admin?'':me.group_id),[kls,setKls]=useState(''),[cari,setCari]=useState(''),[msg,setMsg]=useState(''),[buka,setBuka]=useState();
  useEffect(()=>{if(me.role==='guru'||me.role==='penguji') return; (async()=>{
    let semua=[];
    for(let i=0;;i+=1000){
      let q=db().from('students').select('id,full_name,group_id,groups(name),class_students(class_id,end_date,classes(name))').order('full_name').order('id').range(i,i+999);
      if(!admin) q=q.eq('group_id',me.group_id);
      const {data,error}=await q; if(error){setMsg(error.message);break}
      semua=semua.concat(data); if(data.length<1000) break;
    }
    setList(semua); const g=await db().from('groups').select('id,name').order('name'); setGroups(g.data||[]);
  })()},[]);
  if(me.role==='guru'||me.role==='penguji') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  const masuk=(list||[]).filter(s=>!gid||s.group_id===gid);
  const namaKelas=[...new Set(masuk.map(s=>kelasAktif(s)?.classes?.name).filter(Boolean))].sort();
  const tampil=masuk.filter(s=>(!kls||kelasAktif(s)?.classes?.name===kls)&&s.full_name.toLowerCase().includes(cari.toLowerCase()));
  const siswa=s=>({id:s.id,nama:s.full_name,kelompok:s.groups?.name});
  const lihat=s=>tunggu('Memuat riwayat…',async()=>{try{setBuka({s:siswa(s),r:await ambilRiwayat(siswa(s))})}catch(e){beritahu(e.message)}});
  const pdf=()=>tunggu('Membuat PDF…',async()=>{try{await unduhRiwayat(buka.s,buka.r)}catch(e){beritahu(e.message)}});
  return <><h1>Riwayat Nilai</h1><p className="msg" role="alert">{msg}</p>
    <section className="panel saring">
      {admin&&<select aria-label="Kelompok" value={gid} onChange={e=>{setGid(e.target.value);setKls('')}}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      <select aria-label="Kelas" value={kls} onChange={e=>setKls(e.target.value)}><option value="">Semua kelas</option>{namaKelas.map(k=><option key={k}>{k}</option>)}</select>
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/></section>
    {!list?<div className="tunggu"><span className="putar"/></div>:<section className="panel"><h2>Siswa ({tampil.length})</h2>
      <div className="daftar">{tampil.map(s=><div className="baris" key={s.id}><div className="info"><b>{s.full_name}</b><small>{s.groups?.name} | {kelasAktif(s)?.classes?.name||'Belum masuk kelas'}</small></div>
        <button className="btn garis" onClick={()=>lihat(s)}>Riwayat</button></div>)}</div></section>}
    {buka&&<Modal judul={'Riwayat: '+buka.s.nama} tutup={()=>setBuka()}>
      {!buka.r.length&&<p>Belum ada riwayat kelas atau nilai.</p>}
      {buka.r.length>0&&<button type="button" className="btn lebar" onClick={pdf}>Unduh PDF riwayat</button>}
      {buka.r.map(k=><div key={k.nama}><h3>{k.nama}{k.aktif&&' (sekarang)'} | {periodeKelas(k)}</h3>
        {k.harian.map(m=><div className="baris" key={m.judul}><div className="info">{m.judul}</div><b>{m.nilai}%</b></div>)}
        {k.ujian.map(u=><div key={u.paket+u.waktu}><p><small>Ujian {u.paket}</small></p>{u.materi.map(m=><div className="baris" key={m.judul}><div className="info">{m.judul}</div><b>{m.nilai}%</b></div>)}</div>)}
        {!k.harian.length&&!k.ujian.length&&<p><small>Belum ada nilai.</small></p>}</div>)}</Modal>}
  </>;
}
export default function P(){return <Shell aktif="/riwayat">{me=><Isi me={me}/>}</Shell>}
