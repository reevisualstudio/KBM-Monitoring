'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
const KKM=70; // nilai minimal agar dianggap tercapai
function Isi({me}){
  const [d,setD]=useState(),[msg,setMsg]=useState('');
  useEffect(()=>{if(me.role==='guru') return; const c=db();
    Promise.all([
      c.from('materials').select('id,title,target_date,material_classes(class_id)').order('target_date'),
      c.from('classes').select('id,name,groups(name),class_students(student_id,end_date)'),
      c.from('kegiatan').select('class_id,material_id,presensi(student_id,nilai)').not('material_id','is',null).order('tanggal')
    ]).then(([m,k,g])=>{const e=m.error||k.error||g.error; if(e) setMsg(e.message); setD({m:m.data||[],k:k.data||[],g:g.data||[]})})},[]);
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  function hitung(materi,kelas){
    const anggota=kelas.class_students.filter(x=>!x.end_date).map(x=>x.student_id), nilai={};
    for(const g of d.g) if(g.material_id===materi&&g.class_id===kelas.id)
      for(const p of g.presensi) if(p.nilai!=null) nilai[p.student_id]=p.nilai; // nilai terbaru dipakai
    const v=anggota.filter(i=>i in nilai).map(i=>nilai[i]), lulus=v.filter(n=>n>=KKM).length;
    return {total:anggota.length,dinilai:v.length,lulus,rata:v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):'-',p:anggota.length?Math.round(lulus/anggota.length*100):0};
  }
  return <><h1>Laporan target materi</h1><p className="msg" role="alert">{msg}</p>
    {!d&&<div className="tunggu"><span className="putar"/></div>}
    {d&&!d.m.length&&<p>Belum ada materi. Kepala Sekolah dapat menambahkannya di menu Materi.</p>}
    {d?.m.map(m=><section className="panel" key={m.id}><h2>{m.title}</h2>
      {m.target_date&&<small>Target selesai {new Date(m.target_date).toLocaleDateString('id-ID')}</small>}
      {!m.material_classes.length&&<p>Belum ada kelas untuk materi ini.</p>}
      {m.material_classes.map(x=>{const k=d.k.find(y=>y.id===x.class_id); if(!k) return null; const h=hitung(m.id,k);
        return <div key={x.class_id}><h3>{k.name}, {k.groups?.name}: {h.p}% tercapai</h3>
          <div className="bar"><i style={{width:h.p+'%'}}/></div>
          <small>{h.lulus} dari {h.total} murid tercapai, {h.dinilai} sudah dinilai, rata-rata {h.rata}</small></div>})}
    </section>)}</>
}
export default function P(){return <Shell aktif="/target">{me=><Isi me={me}/>}</Shell>}
