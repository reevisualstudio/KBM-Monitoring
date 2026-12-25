'use client';
import {useEffect,useState} from 'react';
import {db} from './client';
import {tunggu} from './loading-layar';
import {beritahu} from './konfirmasi';
import {kelasAktif} from './profil-siswa';
import {unduhPencapaian} from './pencapaian-pdf';

export default function PerAnak({me,ids,dari,sampai}){
  const [list,setList]=useState(),[cari,setCari]=useState(''),[msg,setMsg]=useState(''),[berisi,setBerisi]=useState(new Set());
  useEffect(()=>{(async()=>{
    let semua=[];
    for(let i=0;;i+=1000){
      let q=db().from('students').select('id,full_name,group_id,groups(name),class_students(class_id,end_date,classes(name))').order('full_name').order('id').range(i,i+999);
      if(me.role!=='admin') q=q.eq('group_id',me.group_id);
      const {data,error}=await q; if(error){setMsg(error.message);break}
      semua=semua.concat(data); if(data.length<1000) break;
    }
    const m=await db().from('material_classes').select('class_id');
    if(m.error) setMsg(m.error.message);
    setBerisi(new Set((m.data||[]).map(x=>x.class_id))); setList(semua);
  })()},[]);
  const tampil=(list||[]).filter(s=>{const k=kelasAktif(s);return k&&(!ids||ids.includes(k.class_id))&&s.full_name.toLowerCase().includes(cari.toLowerCase())});
  const unduh=s=>tunggu('Membuat PDF…',async()=>{try{await unduhPencapaian(s,kelasAktif(s),dari,sampai)}catch(e){beritahu(e.message)}});
  return <section className="panel"><h2>Unduh pencapaian per anak ({tampil.length})</h2><p className="msg" role="alert">{msg}</p>
    <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
    {!list?<div className="tunggu"><span className="putar"/></div>:!tampil.length&&<p>Tidak ada data.</p>}
    <div className="daftar">{tampil.map(s=><div className="baris" key={s.id}><div className="info"><b>{s.full_name}</b><small>{s.groups?.name} | {kelasAktif(s).classes?.name}{!berisi.has(kelasAktif(s).class_id)&&' | Belum ada materi'}</small></div>
      <button className="btn garis" disabled={!berisi.has(kelasAktif(s).class_id)} onClick={()=>unduh(s)}>Unduh PDF</button></div>)}</div></section>;
}
