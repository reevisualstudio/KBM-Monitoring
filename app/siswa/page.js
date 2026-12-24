'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
function Isi(){
  const [list,setList]=useState(),[cari,setCari]=useState(''),[kat,setKat]=useState('');
  useEffect(()=>{db().from('students').select('id,full_name,gender,birth_date,category,groups(name)').order('full_name').then(r=>setList(r.data||[]))},[]);
  const umur=t=>t?Math.floor((Date.now()-new Date(t))/31557600000):'-';
  const tampil=(list||[]).filter(s=>s.full_name.toLowerCase().includes(cari.toLowerCase())&&(!kat||s.category===kat));
  return <><h1>Siswa ({tampil.length})</h1><section className="panel">
    <input placeholder="Cari nama…" value={cari} onChange={e=>setCari(e.target.value)}/>
    <select value={kat} onChange={e=>setKat(e.target.value)}><option value="">Semua kategori</option>
      {[...new Set((list||[]).map(s=>s.category))].map(k=><option key={k}>{k}</option>)}</select>
    {!list&&<p>Memuat…</p>}{list&&!tampil.length&&<p>Tidak ada data.</p>}
    <div className="scroll"><table><thead><tr><th>Nama</th><th>L/P</th><th>Umur</th><th>Kategori</th><th>Kelompok</th></tr></thead>
      <tbody>{tampil.map(s=><tr key={s.id}><td>{s.full_name}</td><td>{s.gender}</td><td>{umur(s.birth_date)}</td><td>{s.category}</td><td>{s.groups?.name}</td></tr>)}</tbody></table></div>
  </section></>
}
export default function P(){return <Shell aktif="/siswa">{()=><Isi/>}</Shell>}
