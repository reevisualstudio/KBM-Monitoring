'use client';
import {Fragment,useEffect,useState} from 'react';
import {db} from './client';
const persen=(a,b)=>b?Math.round(a/b*100):0;
const hari=d=>d.toLocaleDateString('en-CA'), tgl=t=>new Date(t).toLocaleDateString('id-ID');
const KKM=70; // nilai 75 dan 100 dihitung tercapai
export function useRentang(){
  const n=new Date();
  const [dari,setDari]=useState(hari(new Date(n.getFullYear(),n.getMonth(),1))),[sampai,setSampai]=useState(hari(new Date(n.getFullYear(),n.getMonth()+1,0)));
  return {dari,sampai,filter:<section className="panel saring">
    <label>Dari tanggal<input type="date" value={dari} onChange={e=>setDari(e.target.value)}/></label>
    <label>Sampai tanggal<input type="date" value={sampai} onChange={e=>setSampai(e.target.value)}/></label></section>};
}
function useAmbil(buat,deps){
  const [d,setD]=useState(),[msg,setMsg]=useState('');
  useEffect(()=>{let batal=false; setD(); setMsg('');
    buat().then(r=>{if(batal) return; const e=r.find(x=>x.error); if(e) setMsg(e.error.message); setD(r.map(x=>x.data||[]))});
    return()=>{batal=true}},deps);
  return [d,<>{msg&&<p className="msg" role="alert">{msg}</p>}{!d&&<div className="tunggu"><span className="putar"/></div>}</>];
}
export function Kehadiran({me,dari,sampai,ids,hapus,versi}){
  const [d,status]=useAmbil(()=>{
    let q=db().from('kegiatan').select('id,nama,tanggal,class_id,classes(name,groups(name)),profiles(full_name),presensi(student_id,status,students(full_name))')
      .gte('tanggal',dari||'1900-01-01').lte('tanggal',sampai||'2999-12-31').order('tanggal');
    if(me.role==='guru') q=q.eq('guru_id',me.id);
    return Promise.all([q]);
  },[dari,sampai,versi]);
  const kelas={};
  for(const k of (d?.[0]||[]).filter(k=>!ids||ids.includes(k.class_id))){
    const x=kelas[k.class_id]??={kelompok:k.classes?.groups?.name||'-',nama:[k.classes?.name,k.classes?.groups?.name].filter(Boolean).join(', '),keg:[],murid:{},h:0,n:0};
    x.keg.push(k);
    for(const p of k.presensi){
      const s=x.murid[p.student_id]??={nama:p.students?.full_name||'-',H:0,I:0,S:0,A:0};
      s[p.status]++; x.n++; if(p.status==='H') x.h++;
    }
  }
  return <>{status}{d&&!Object.keys(kelas).length&&<p>Tidak ada kegiatan pada tanggal tersebut.</p>}
    {Object.entries(kelas).sort((a,b)=>a[1].kelompok.localeCompare(b[1].kelompok)||a[1].nama.localeCompare(b[1].nama)).map(([id,x],i,semua)=><Fragment key={id}>
      {x.kelompok!==semua[i-1]?.[1].kelompok&&<h2 className="kepala">Kelompok {x.kelompok}</h2>}<section className="panel"><h2>{x.nama}: {persen(x.h,x.n)}% hadir</h2>
      <div className="tabel"><table><thead><tr><th>Nama murid</th><th>Hadir</th><th>Izin</th><th>Sakit</th><th>Alpa</th><th>%</th></tr></thead>
        <tbody>{Object.entries(x.murid).map(([i,s])=><tr key={i}><td>{s.nama}</td><td>{s.H}</td><td>{s.I}</td><td>{s.S}</td><td>{s.A}</td><td>{persen(s.H,s.H+s.I+s.S+s.A)}%</td></tr>)}</tbody></table></div>
      <h3>Kegiatan yang dilaporkan</h3>
      {x.keg.map(k=><div className="baris" key={k.id}><div className="info"><b>{k.nama}</b><small>{tgl(k.tanggal)} | {k.profiles?.full_name} | {k.presensi.filter(p=>p.status==='H').length} dari {k.presensi.length} hadir</small></div>{hapus&&<button className="btn garis bahaya" onClick={()=>hapus(k)}>Hapus</button>}</div>)}
    </section></Fragment>)}</>;
}
export function Target({dari,sampai,ids}){
  const [d,status]=useAmbil(()=>Promise.all([
    db().from('materials').select('id,title,target_date,material_classes(class_id)').order('target_date'),
    db().from('classes').select('id,name,groups(name),class_students(student_id,end_date)'),
    db().from('kegiatan').select('class_id,material_id,presensi(student_id,nilai)').not('material_id','is',null)
      .gte('tanggal',dari||'1900-01-01').lte('tanggal',sampai||'2999-12-31').order('tanggal')]),[dari,sampai]);
  const [materi,kelas,keg]=d||[[],[],[]];
  const baris=materi.flatMap(m=>m.material_classes.map(x=>{
    const k=kelas.find(y=>y.id===x.class_id); if(!k||(ids&&!ids.includes(k.id))) return null;
    const anggota=k.class_students.filter(a=>!a.end_date).map(a=>a.student_id), nilai={};
    for(const g of keg) if(g.material_id===m.id&&g.class_id===k.id)
      for(const p of g.presensi) if(p.nilai!=null) nilai[p.student_id]=p.nilai; // nilai terbaru dipakai
    const v=anggota.filter(i=>i in nilai).map(i=>nilai[i]), lulus=v.filter(n=>n>=KKM).length;
    return <tr key={m.id+k.id}><td><b>{m.title}</b></td><td>{k.name}, {k.groups?.name}</td><td>{m.target_date?tgl(m.target_date):'-'}</td>
      <td>{v.length} dari {anggota.length}</td><td>{v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):'-'}</td><td>{lulus} murid ({persen(lulus,anggota.length)}%)</td></tr>;
  })).filter(Boolean);
  return <>{status}{d&&(baris.length?<section className="panel"><div className="tabel"><table>
    <thead><tr><th>Materi</th><th>Kelas</th><th>Target</th><th>Dinilai</th><th>Rata-rata</th><th>Tercapai</th></tr></thead><tbody>{baris}</tbody></table></div></section>
    :<p>Belum ada materi yang dipasang ke kelas.</p>)}</>;
}
