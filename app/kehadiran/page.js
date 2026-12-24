'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
const persen=(a,b)=>b?Math.round(a/b*100):0;
function Isi({me}){
  const [bulan,setBulan]=useState(()=>new Date().toLocaleDateString('en-CA').slice(0,7));
  const [data,setData]=useState(),[msg,setMsg]=useState('');
  useEffect(()=>{if(!bulan) return; setData(); setMsg('');
    const [y,m]=bulan.split('-').map(Number), akhir=bulan+'-'+new Date(y,m,0).getDate();
    let q=db().from('kegiatan').select('id,nama,tanggal,class_id,classes(name,groups(name)),profiles(full_name),presensi(student_id,status,students(full_name))')
      .gte('tanggal',bulan+'-01').lte('tanggal',akhir).order('tanggal');
    if(me.role==='guru') q=q.eq('guru_id',me.id);
    q.then(r=>{if(r.error) setMsg(r.error.message); setData(r.data||[])})},[bulan]);
  const kelas={};
  for(const k of data||[]){
    const x=kelas[k.class_id]??={nama:[k.classes?.name,k.classes?.groups?.name].filter(Boolean).join(', '),keg:[],murid:{},h:0,n:0};
    x.keg.push(k);
    for(const p of k.presensi){
      const s=x.murid[p.student_id]??={nama:p.students?.full_name||'-',H:0,I:0,S:0,A:0};
      s[p.status]++; x.n++; if(p.status==='H') x.h++;
    }
  }
  return <><div className="judul"><h1>{me.role==='guru'?'Kehadiran':'Laporan kehadiran'}</h1>
      <input className="kecil" style={{width:'auto',margin:0}} type="month" aria-label="Bulan" value={bulan} onChange={e=>setBulan(e.target.value)}/></div>
    <p className="msg" role="alert">{msg}</p>
    {!data&&<div className="tunggu"><span className="putar"/></div>}
    {data&&!data.length&&<p>Belum ada kegiatan di bulan ini.</p>}
    {Object.entries(kelas).map(([id,x])=><section className="panel" key={id}><h2>{x.nama}: {persen(x.h,x.n)}% hadir</h2>
      <div className="bar"><i style={{width:persen(x.h,x.n)+'%'}}/></div>
      <div className="scroll"><table><thead><tr><th>Nama murid</th><th>Hadir</th><th>Izin</th><th>Sakit</th><th>Alpa</th><th>%</th></tr></thead>
        <tbody>{Object.entries(x.murid).map(([i,s])=><tr key={i}><td>{s.nama}</td><td>{s.H}</td><td>{s.I}</td><td>{s.S}</td><td>{s.A}</td><td>{persen(s.H,s.H+s.I+s.S+s.A)}%</td></tr>)}</tbody></table></div>
      <h3>Kegiatan yang dilaporkan</h3>
      {x.keg.map(k=><div className="baris" key={k.id}><div className="info"><b>{k.nama}</b><small>{new Date(k.tanggal).toLocaleDateString('id-ID')} | {k.profiles?.full_name} | {k.presensi.length?k.presensi.filter(p=>p.status==='H').length+' dari '+k.presensi.length+' hadir':'absensi belum diisi'}</small></div></div>)}
    </section>)}</>
}
export default function P(){return <Shell aktif="/kehadiran">{me=><Isi me={me}/>}</Shell>}
