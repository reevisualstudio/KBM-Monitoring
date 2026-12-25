'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {db} from '../client';
import Shell from '../shell';
import Ikon from '../ikon';
const KAT=['Usia Dini','PAUD','Caberawit','PraRemaja','Remaja','PraNikah 1','PraNikah 2','PraNikah 3','PraNikah 4','Usia Nikah'];
const RUMPUN=[['Anak-anak','#4a7fa7',KAT.slice(0,3)],['Remaja','#1d6b4f',KAT.slice(3,5)],['PraNikah','#b7893f',KAT.slice(5,9)],['Usia Nikah','#a45a52',KAT.slice(9)]];
let cache;
function Lingkar({p}){
  return <svg className="cincin lingkar" viewBox="0 0 44 44" role="img" aria-label={Math.round(p)+'%'}>
    <circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray={`${p} 100`} style={{opacity:p?1:0}}/>
    <text x="22" y="26" textAnchor="middle">{Math.round(p)}%</text></svg>;
}
// angka 0 sampai 1 selama 1,2 detik, diulang setiap Beranda dibuka
function useNaik(siap){
  const [f,setF]=useState(0);
  useEffect(()=>{if(!siap) return; if(matchMedia('(prefers-reduced-motion:reduce)').matches) return setF(1);
    let id,mulai;
    const jalan=t=>{mulai??=t; const x=Math.min((t-mulai)/1200,1); setF(1-(1-x)**3); if(x<1) id=requestAnimationFrame(jalan)};
    id=requestAnimationFrame(jalan); return()=>cancelAnimationFrame(id)},[siap]);
  return f;
}
function Isi({me}){
  const [d,setD]=useState(cache?.id===me.id?cache:null);
  useEffect(()=>{(async()=>{const c=db();
    const [s,k,a,g]=await Promise.all([
      c.from('students').select('group_id,category'),
      c.from('classes').select('id',{count:'exact',head:true}),
      c.from('class_students').select('id',{count:'exact',head:true}).is('end_date',null),
      c.from('groups').select('id,name').order('name')]);
    setD(cache={id:me.id,s:s.data||[],k:k.count||0,a:a.count||0,g:g.data||[]})})()},[]);
  const f=useNaik(!!d);
  if(!d) return <p>Memuat…</p>;
  const total=d.s.length, persen=n=>total?Math.round(n/total*100):0;
  let awal=0;
  const rumpun=RUMPUN.map(([t,w,k])=>{const n=d.s.filter(x=>k.includes(x.category)).length,p=total?n/total*100:0,r={t,w,n,p,awal};awal+=p;return r});
  return <div className="dash"><div>
    <form className="cari" action="/siswa"><Ikon n="cari"/><input name="q" placeholder="Cari nama murid…" aria-label="Cari nama murid"/></form>
    <h2>Akses cepat</h2><div className="grid">
      <Link className="akses utama" href="/siswa"><Ikon n="siswa"/><b>Siswa</b><small>{total} murid</small></Link>
      <Link className="akses" href="/kelas"><Ikon n="folder"/><b>Kelas</b><small>{d.k} kelas</small></Link>
      <Link className="akses" href="/profil"><Ikon n="profil"/><b>Profil</b><small>{me.full_name}</small></Link></div>
    <h2>Kelompok</h2><div className="grid">{d.g.map(g=>{const n=d.s.filter(x=>x.group_id===g.id).length;
      return <Link className="folder" href="/siswa" key={g.id}><div className="atas"><Ikon n="masjid" s={34}/><Lingkar p={persen(n)*f}/></div><b>{g.name}</b><small>{n} murid</small></Link>})}</div>
    <section className="panel"><h2>Kategori per kelompok</h2><div className="scroll"><table>
      <thead><tr><th>Kategori</th>{d.g.map(g=><th key={g.id}>{g.name}</th>)}<th>Total</th></tr></thead>
      <tbody>{KAT.map(k=><tr key={k}><td>{k}</td>{d.g.map(g=><td key={g.id}>{d.s.filter(x=>x.group_id===g.id&&x.category===k).length}</td>)}<td><b>{d.s.filter(x=>x.category===k).length}</b></td></tr>)}</tbody></table></div></section>
  </div><aside>
    <section className="panel gauge"><h2>Halo, {me.full_name}</h2>
      <svg viewBox="0 0 200 110">{rumpun.map(r=>r.p>0&&<path key={r.t} d="M15 100A85 85 0 01185 100" pathLength="100" stroke={r.w} strokeDasharray={`${r.p*f} 100`} strokeDashoffset={-r.awal*f}/>)}
        <text x="100" y="88" textAnchor="middle" fontSize="30" fontWeight="700">{total}</text><text x="100" y="106" textAnchor="middle" fontSize="11" fill="#8a9aa6">total murid</text></svg>
      {rumpun.map(r=><div className="item" key={r.t}><i style={{background:r.w}}>{Math.round(r.p*f)}%</i><span>{r.t}</span><b>{r.n}</b></div>)}</section>
    <section className="panel"><h2>{me.role==='guru'?'Masuk kelas Anda':'Sudah masuk kelas'}: {Math.round(persen(d.a)*f)}%</h2>
      <div className="bar"><i style={{width:persen(d.a)*f+'%'}}/></div><p><small>{d.a} dari {total} murid</small></p>
      <Link className="btn" href="/kelas">Atur kelas</Link></section>
  </aside></div>
}
export default function D(){return <Shell aktif="/dashboard">{me=><Isi me={me}/>}</Shell>}
