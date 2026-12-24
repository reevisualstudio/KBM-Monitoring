'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
const KAT=['Usia Dini','PAUD','Caberawit','PraRemaja','Remaja','PraNikah 1','PraNikah 2','PraNikah 3','PraNikah 4','Usia Nikah'];
const umur=t=>t?Math.floor((Date.now()-new Date(t))/31557600000):'-';
function Isi(){
  const [list,setList]=useState(),[cari,setCari]=useState(()=>new URLSearchParams(location.search).get('q')||''),[kel,setKel]=useState(''),[kat,setKat]=useState('');
  useEffect(()=>{db().from('students').select('id,full_name,gender,birth_date,category,groups(name)').order('full_name').then(r=>setList(r.data||[]))},[]);
  const semua=list||[];
  const tampil=semua.filter(s=>s.full_name.toLowerCase().includes(cari.toLowerCase())&&(!kel||s.groups?.name===kel)&&(!kat||s.category===kat));
  const kelompok=[...new Set(tampil.map(s=>s.groups?.name))].sort();
  return <><h1>Siswa ({tampil.length})</h1><section className="panel">
    <input placeholder="Cari nama…" value={cari} onChange={e=>setCari(e.target.value)}/>
    <select value={kel} onChange={e=>setKel(e.target.value)}><option value="">Semua kelompok</option>{[...new Set(semua.map(s=>s.groups?.name))].sort().map(k=><option key={k}>{k}</option>)}</select>
    <select value={kat} onChange={e=>setKat(e.target.value)}><option value="">Semua kategori</option>{KAT.map(k=><option key={k}>{k}</option>)}</select></section>
    {!list&&<p>Memuat…</p>}{list&&!tampil.length&&<p>Tidak ada data.</p>}
    {kelompok.map(g=><section className="panel" key={g}><h2>{g} ({tampil.filter(s=>s.groups?.name===g).length})</h2>
      {KAT.map(k=>{const r=tampil.filter(s=>s.groups?.name===g&&s.category===k);
        return r.length>0&&<details key={k} open={!!(cari||kat)}><summary>{k} ({r.length})</summary><div className="scroll"><table><tbody>
          {r.map(s=><tr key={s.id}><td>{s.full_name}</td><td>{s.gender}</td><td>{umur(s.birth_date)} th</td></tr>)}</tbody></table></div></details>})}
    </section>)}</>
}
export default function P(){return <Shell aktif="/siswa">{()=><Isi/>}</Shell>}
