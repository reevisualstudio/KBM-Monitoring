'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
function Isi({me}){
  const atur=me.role!=='guru';
  const [groups,setGroups]=useState([]),[gid,setGid]=useState(me.group_id||''),[kelas,setKelas]=useState([]),[kid,setKid]=useState('');
  const [d,setD]=useState({anggota:[],siswa:[],guru:[],tugas:[]}),[msg,setMsg]=useState('');
  useEffect(()=>{db().from('groups').select('id,name').order('name').then(r=>{setGroups(r.data||[]);setGid(g=>g||r.data?.[0]?.id||'')})},[]);
  async function muatKelas(){
    if(!gid) return; const c=db();
    let list=(await c.from('classes').select('id,name').eq('group_id',gid).order('name')).data||[];
    if(!atur){const t=(await c.from('teacher_classes').select('class_id').eq('teacher_id',me.id)).data||[];list=list.filter(k=>t.some(x=>x.class_id===k.id))}
    setKelas(list);setKid(v=>list.some(k=>k.id===v)?v:list[0]?.id||'');
  }
  async function muatIsi(){
    if(!kid) return; const c=db();
    const [a,s,g,t]=await Promise.all([
      c.from('class_students').select('id,student_id,students(full_name)').eq('class_id',kid).is('end_date',null),
      c.from('students').select('id,full_name,category').eq('group_id',gid).order('full_name'),
      c.from('profiles').select('id,full_name').eq('group_id',gid).eq('role','guru').eq('status','approved'),
      c.from('teacher_classes').select('id,teacher_id').eq('class_id',kid)]);
    setD({anggota:a.data||[],siswa:s.data||[],guru:g.data||[],tugas:t.data||[]});
  }
  useEffect(()=>{muatKelas()},[gid]);
  useEffect(()=>{muatIsi()},[kid]);
  const hasil=(error,ok)=>setMsg(error?(error.code==='23505'?'Sudah terdaftar (nama kelas sama, atau siswa sudah punya kelas)':error.code==='23503'?'Tidak bisa dihapus: kelas sudah punya riwayat':error.message):ok);
  async function buat(e){e.preventDefault();const form=e.target;const {error}=await db().from('classes').insert({group_id:gid,name:new FormData(form).get('nama').trim()});if(!error)form.reset();hasil(error,'Kelas dibuat');muatKelas()}
  async function ubah(){const name=prompt('Nama kelas',kelas.find(k=>k.id===kid)?.name)?.trim();if(!name)return;hasil((await db().from('classes').update({name}).eq('id',kid)).error,'Disimpan');muatKelas()}
  async function hapus(){if(!confirm('Hapus kelas ini?'))return;hasil((await db().from('classes').delete().eq('id',kid)).error,'Kelas dihapus');muatKelas()}
  async function aksi(q,ok){hasil((await q).error,ok);muatIsi()}
  const bebas=d.siswa.filter(s=>!d.anggota.some(a=>a.student_id===s.id));
  return <><h1>Kelas</h1><p className="msg">{msg}</p>
    <section className="panel">
      {me.role==='admin'&&<select value={gid} onChange={e=>setGid(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      {kelas.length?<select value={kid} onChange={e=>setKid(e.target.value)}>{kelas.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select>
        :<p>{atur?'Belum ada kelas.':'Anda belum ditugaskan ke kelas. Hubungi Kepala Sekolah.'}</p>}
      {atur&&<form onSubmit={buat}><input name="nama" placeholder="Nama kelas baru" required/><button className="btn">Buat kelas</button></form>}
      {atur&&kid&&<div className="dua" style={{marginTop:10}}><button className="btn" onClick={ubah}>Ubah nama</button><button className="btn merah" onClick={hapus}>Hapus kelas</button></div>}
    </section>
    {kid&&atur&&<section className="panel"><h2>Guru kelas ini</h2>
      {d.tugas.map(t=><div className="dua" key={t.id}><span>{d.guru.find(g=>g.id===t.teacher_id)?.full_name}</span>
        <button className="btn merah" onClick={()=>aksi(db().from('teacher_classes').delete().eq('id',t.id),'Guru dilepas')}>Lepas</button></div>)}
      <select value="" onChange={e=>aksi(db().from('teacher_classes').insert({class_id:kid,teacher_id:e.target.value}),'Guru ditugaskan')}>
        <option value="" disabled>Tambah guru…</option>{d.guru.map(g=><option key={g.id} value={g.id}>{g.full_name}</option>)}</select></section>}
    {kid&&<section className="panel"><h2>Siswa di kelas ({d.anggota.length})</h2>
      <select value="" onChange={e=>aksi(db().from('class_students').insert({group_id:gid,class_id:kid,student_id:e.target.value}),'Siswa ditambahkan')}>
        <option value="" disabled>Tambah siswa…</option>{bebas.map(s=><option key={s.id} value={s.id}>{s.full_name} ({s.category})</option>)}</select>
      {d.anggota.map(a=><div className="dua" key={a.id}><span style={{flex:1}}>{a.students?.full_name}</span>
        <button className="btn merah" style={{width:110}} onClick={()=>confirm('Keluarkan dari kelas?')&&aksi(db().from('class_students').update({end_date:new Date().toISOString().slice(0,10)}).eq('id',a.id),'Siswa dikeluarkan')}>Keluarkan</button></div>)}
    </section>}</>
}
export default function P(){return <Shell aktif="/kelas">{me=><Isi me={me}/>}</Shell>}
