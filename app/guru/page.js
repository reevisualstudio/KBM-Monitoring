'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
function Daftar({judul,orang,kelas}){
  return <section className="panel"><h2>{judul} ({orang.length})</h2>
    {!orang.length&&<p>Belum ada data.</p>}
    <div className="daftar gulung">{orang.map(o=><div className="baris" key={o.id}><div className="info"><b>{o.full_name}</b>
      <small>{[o.username,o.groups?.name,o.phone].filter(Boolean).join(' | ')}</small>
      {kelas&&<small>Kelas: {o.teacher_classes.map(t=>t.classes?.name).join(', ')||'belum ada'}</small>}</div>
      {o.phone&&<a href={'tel:'+o.phone}>Telepon</a>}</div>)}</div></section>;
}
function Isi({me}){
  const [list,setList]=useState(),[msg,setMsg]=useState(''),[cari,setCari]=useState('');
  useEffect(()=>{if(me.role==='guru') return;
    let q=db().from('profiles').select('id,full_name,username,phone,role,groups(name),teacher_classes(classes(name))')
      .in('role',['guru','kepsek']).eq('status','approved').order('full_name');
    if(me.role==='kepsek') q=q.eq('group_id',me.group_id).eq('role','guru');
    q.then(r=>{if(r.error) setMsg(r.error.message); setList(r.data||[])})},[]);
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  const cocok=r=>(list||[]).filter(o=>o.role===r&&o.full_name.toLowerCase().includes(cari.toLowerCase()));
  return <><h1>Daftar guru</h1><p className="msg" role="alert">{msg}</p>
    <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
    {!list?<p>Memuat…</p>:<div className={me.role==='admin'?'belah rata':''}>
      <Daftar judul="Guru" orang={cocok('guru')} kelas/>
      {me.role==='admin'&&<Daftar judul="Kepala Sekolah" orang={cocok('kepsek')}/>}</div>}</>
}
export default function P(){return <Shell aktif="/guru">{me=><Isi me={me}/>}</Shell>}
