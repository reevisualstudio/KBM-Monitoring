'use client';
import {tunggu} from '../loading-layar';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
function Isi({me}){
  const atur=me.role!=='guru';
  const [groups,setGroups]=useState([]),[gid,setGid]=useState(me.group_id||''),[kelas,setKelas]=useState([]),[kid,setKid]=useState('');
  const [d,setD]=useState({anggota:[],siswa:[],guru:[],tugas:[]}),[msg,setMsg]=useState('');
  const [buka,setBuka]=useState(''),[cari,setCari]=useState('');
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
  async function buat(e){
    e.preventDefault(); const form=e.target,name=new FormData(form).get('nama').trim();
    await tunggu('Membuat kelas…',async()=>{
      const {error}=await db().from('classes').insert({group_id:gid,name});
      if(!error) setBuka(''); hasil(error,'Kelas dibuat'); await muatKelas();
    });
  }
  async function ubah(){
    const name=prompt('Nama kelas',kelas.find(k=>k.id===kid)?.name)?.trim(); if(!name) return;
    await tunggu('Menyimpan…',async()=>{hasil((await db().from('classes').update({name}).eq('id',kid)).error,'Disimpan');await muatKelas()});
  }
  async function hapus(){
    if(!confirm('Hapus kelas ini?')) return;
    await tunggu('Menghapus kelas…',async()=>{hasil((await db().from('classes').delete().eq('id',kid)).error,'Kelas dihapus');await muatKelas()});
  }
  const aksi=(q,ok,teks)=>tunggu(teks,async()=>{hasil((await q).error,ok);await muatIsi()});
  const bebas=d.siswa.filter(s=>!d.anggota.some(a=>a.student_id===s.id));
  const tambah=j=>{setCari('');setBuka(j)};
  const pilihan=(buka==='guru'?d.guru.filter(g=>!d.tugas.some(t=>t.teacher_id===g.id)):bebas).filter(x=>x.full_name.toLowerCase().includes(cari.toLowerCase()));
  const pilih=x=>buka==='guru'
    ?aksi(db().from('teacher_classes').insert({class_id:kid,teacher_id:x.id}),'Guru ditugaskan','Menugaskan guru…')
    :aksi(db().from('class_students').insert({group_id:gid,class_id:kid,student_id:x.id}),'Siswa ditambahkan','Menambahkan siswa…');
  const plus=(j,label)=><button className="plus" onClick={()=>tambah(j)} aria-label={label} title={label}>+</button>;
  return <><div className="judul"><h1>Kelas</h1>{atur&&plus('kelas','Tambah kelas')}</div><p className="msg" role="status">{msg}</p>
    <div className="pilih">
      {me.role==='admin'&&<select aria-label="Kelompok" value={gid} onChange={e=>setGid(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      {kelas.length>0&&<select aria-label="Kelas" value={kid} onChange={e=>setKid(e.target.value)}>{kelas.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select>}
      {atur&&kid&&<><button className="ikon-btn" onClick={ubah} aria-label="Ubah nama kelas" title="Ubah nama kelas">✎</button>
        <button className="ikon-btn bahaya" onClick={hapus} aria-label="Hapus kelas" title="Hapus kelas">×</button></>}
    </div>
    {!kelas.length&&<p>{atur?'Belum ada kelas. Tekan + untuk membuat.':'Anda belum ditugaskan ke kelas. Hubungi Kepala Sekolah.'}</p>}
    {kid&&<div className={atur?'belah balik':''}>
      {atur&&<section className="panel"><div className="judul"><h2>Guru ({d.tugas.length})</h2>{plus('guru','Tambah guru')}</div>
        <div className="daftar">{d.tugas.map(t=><div className="baris" key={t.id}><div className="info"><b>{d.guru.find(g=>g.id===t.teacher_id)?.full_name}</b></div>
          <button className="ikon-btn bahaya" aria-label="Lepas guru" title="Lepas guru" onClick={()=>confirm('Lepas guru dari kelas?')&&aksi(db().from('teacher_classes').delete().eq('id',t.id),'Guru dilepas','Melepas guru…')}>×</button></div>)}</div></section>}
      <section className="panel"><div className="judul"><h2>Siswa ({d.anggota.length})</h2>{atur&&plus('siswa','Tambah siswa ke kelas')}</div>
        <div className="daftar gulung">{d.anggota.map(a=><div className="baris" key={a.id}><div className="info"><b>{a.students?.full_name}</b></div>
          {atur&&<button className="ikon-btn bahaya" aria-label="Keluarkan siswa" title="Keluarkan siswa" onClick={()=>confirm('Keluarkan dari kelas?')&&aksi(db().from('class_students').update({end_date:new Date().toISOString().slice(0,10)}).eq('id',a.id),'Siswa dikeluarkan','Mengeluarkan siswa…')}>×</button>}</div>)}</div>
      </section></div>}
    {buka==='kelas'&&<Modal judul="Tambah kelas" tutup={()=>setBuka('')}><form onSubmit={buat}><p className="msg" role="alert">{msg}</p><input name="nama" placeholder="Nama kelas" required autoFocus/><button className="btn">Buat kelas</button></form></Modal>}
    {(buka==='guru'||buka==='siswa')&&<Modal judul={'Tambah '+buka} tutup={()=>setBuka('')}>
      <p className="msg" role="status">{msg}</p>
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
      {!pilihan.length&&<p>{buka==='siswa'?'Semua siswa sudah punya kelas di sini. Siswa baru ditambahkan lewat menu Siswa.':'Tidak ada guru lain yang tersedia.'}</p>}
      <div className="daftar">{pilihan.map(x=><div className="baris" key={x.id}><div className="info"><b>{x.full_name}</b>{x.category&&<small>{x.category}</small>}</div>
        <button className="plus" aria-label={'Tambah '+x.full_name} onClick={()=>pilih(x)}>+</button></div>)}</div></Modal>}
  </>
}
export default function P(){return <Shell aktif="/kelas">{me=><Isi me={me}/>}</Shell>}
