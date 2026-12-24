'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
const judul={admin:'Dashboard Admin Desa',kepsek:'Dashboard Kepala Sekolah',guru:'Dashboard Guru'};
function Angka({n}){
  const [v,setV]=useState(0);
  useEffect(()=>{if(n==null) return;let f,mulai;const jalan=t=>{mulai??=t;const p=Math.min((t-mulai)/900,1);setV(Math.round(n*p));if(p<1)f=requestAnimationFrame(jalan)};f=requestAnimationFrame(jalan);return()=>cancelAnimationFrame(f)},[n]);
  return <b>{n==null?'…':v}</b>;
}
function Isi({me}){
  const [d,setD]=useState({});
  useEffect(()=>{(async()=>{const c=db();
    const hitung=t=>c.from(t).select('*',{count:'exact',head:true});
    const [s,k,g,gr]=await Promise.all([hitung('students'),hitung('classes'),hitung('profiles').eq('role','guru').eq('status','approved'),c.from('groups').select('id,name').order('name')]);
    const per=await Promise.all((gr.data||[]).map(async x=>({...x,n:(await hitung('students').eq('group_id',x.id)).count||0})));
    setD({s:s.count,k:k.count,g:g.count,per})})()},[]);
  const kartu=[['Total siswa',d.s],['Total kelas',d.k]];
  if(me.role!=='guru') kartu.push(['Guru aktif',d.g]);
  kartu.push(['Kelompok',d.per?.length]);
  const max=Math.max(1,...(d.per||[]).map(x=>x.n));
  return <><h1>{judul[me.role]}</h1><div>Halo, {me.full_name}</div>
    <div className="cards">{kartu.map(([t,n],i)=><div key={t} className={'card c'+i} style={{animationDelay:i*.1+'s'}}>{t}<Angka n={n}/></div>)}</div>
    <section className="panel"><h2>Siswa per kelompok</h2>
      {!d.per&&<p>Memuat…</p>}
      {d.s===0&&<p>Belum ada data siswa. Data akan muncul setelah import sensus.</p>}
      {d.per?.map(x=><div className="row" key={x.id}><span>{x.name}</span><div className="bar"><i style={{width:x.n/max*100+'%'}}/></div><b>{x.n}</b></div>)}
    </section></>
}
export default function D(){return <Shell aktif="/dashboard">{me=><Isi me={me}/>}</Shell>}
