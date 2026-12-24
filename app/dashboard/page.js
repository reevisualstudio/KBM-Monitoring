'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
const judul={admin:'Dashboard Admin Desa',kepsek:'Dashboard Kepala Sekolah',guru:'Dashboard Guru'};
const KAT=['Usia Dini','PAUD','Caberawit','PraRemaja','Remaja','PraNikah 1','PraNikah 2','PraNikah 3','PraNikah 4','Usia Nikah'];
let cache;
function Isi({me}){
  const [d,setD]=useState(cache?.id===me.id?cache:null);
  useEffect(()=>{(async()=>{const c=db();
    const [s,k,g,gr]=await Promise.all([
      c.from('students').select('group_id,category'),
      c.from('classes').select('id',{count:'exact',head:true}),
      c.from('profiles').select('id',{count:'exact',head:true}).eq('role','guru').eq('status','approved'),
      c.from('groups').select('id,name').order('name')]);
    setD(cache={id:me.id,s:s.data||[],k:k.count,g:g.count,gr:gr.data||[]})})()},[]);
  if(!d) return <><h1>{judul[me.role]}</h1><p>Memuat…</p></>;
  const n=(gid,kat)=>d.s.filter(x=>(!gid||x.group_id===gid)&&(!kat||x.category===kat)).length;
  const kartu=[['Total siswa',d.s.length],['Total kelas',d.k],['Kelompok',d.gr.length]];
  if(me.role!=='guru') kartu.push(['Guru aktif',d.g]);
  const max=Math.max(1,...d.gr.map(x=>n(x.id)));
  return <><h1>{judul[me.role]}</h1><div>Halo, {me.full_name}</div>
    <div className="cards">{kartu.map(([t,v],i)=><div key={t} className={'card c'+i}>{t}<b>{v}</b></div>)}</div>
    <section className="panel"><h2>Siswa per kelompok</h2>
      {d.gr.map(x=><div className="row" key={x.id}><span>{x.name}</span><div className="bar"><i style={{width:n(x.id)/max*100+'%'}}/></div><b>{n(x.id)}</b></div>)}</section>
    <section className="panel"><h2>Kategori usia per kelompok</h2><div className="scroll"><table>
      <thead><tr><th>Kategori</th>{d.gr.map(x=><th key={x.id}>{x.name}</th>)}<th>Total</th></tr></thead>
      <tbody>{KAT.map(k=><tr key={k}><td>{k}</td>{d.gr.map(x=><td key={x.id}>{n(x.id,k)}</td>)}<td><b>{n(null,k)}</b></td></tr>)}</tbody></table></div></section></>
}
export default function D(){return <Shell aktif="/dashboard">{me=><Isi me={me}/>}</Shell>}
