'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import {tunggu} from '../loading-layar';
const hariIni=()=>new Date().toLocaleDateString('en-CA');
function Isi({me}){
  const [kelas,setKelas]=useState([]),[materi,setMateri]=useState([]),[list,setList]=useState();
  const [kid,setKid]=useState(''),[pop,setPop]=useState(),[msg,setMsg]=useState('');
  async function muat(){
    const c=db();
    const t=await c.from('teacher_classes').select('class_id,classes(name)').eq('teacher_id',me.id);
    const ids=(t.data||[]).map(x=>x.class_id);
    const [m,k]=await Promise.all([
      c.from('materials').select('id,title,material_classes(class_id)').eq('group_id',me.group_id),
      c.from('kegiatan').select('id,nama,tanggal,class_id,classes(name)').in('class_id',ids).order('tanggal',{ascending:false}).limit(50)]);
    const e=t.error||m.error||k.error; if(e) setMsg(e.message);
    setKelas(t.data||[]); setMateri(m.data||[]); setList(k.data||[]);
  }
  useEffect(()=>{if(me.role==='guru') muat()},[]);
  if(me.role!=='guru') return <p>Khusus Guru.</p>;
  async function buka(k){
    await tunggu('Memuat daftar murid…',async()=>{
      const c=db();
      const [s,p]=await Promise.all([
        c.from('class_students').select('student_id,students(full_name)').eq('class_id',k.class_id).is('end_date',null),
        c.from('presensi').select('student_id,status,nilai').eq('kegiatan_id',k.id)]);
      if(s.error||p.error) return setMsg((s.error||p.error).message);
      setMsg('');
      setPop({...k,murid:s.data.map(x=>({id:x.student_id,nama:x.students?.full_name||'-',...p.data.find(y=>y.student_id===x.student_id)}))
        .sort((a,b)=>a.nama.localeCompare(b.nama))});
    });
  }
  async function buat(e){
    e.preventDefault(); const form=e.target,d=Object.fromEntries(new FormData(form));
    let baru;
    await tunggu('Membuat kegiatan…',async()=>{
      const r=await db().from('kegiatan').insert({nama:d.nama.trim(),class_id:d.class_id,tanggal:d.tanggal,material_id:d.material_id||null}).select('id,nama,tanggal,class_id').single();
      if(r.error) return setMsg(r.error.message);
      baru=r.data; form.reset(); setKid(''); await muat();
    });
    if(baru) await buka(baru); // popup absensi dan nilai langsung muncul
  }
  async function simpan(e){
    e.preventDefault(); const f=new FormData(e.target);
    const baris=pop.murid.map(m=>({kegiatan_id:pop.id,student_id:m.id,status:f.get('s'+m.id),nilai:f.get('n'+m.id)===''?null:Number(f.get('n'+m.id))}));
    await tunggu('Menyimpan absensi dan nilai…',async()=>{
      const {error}=await db().from('presensi').upsert(baris,{onConflict:'kegiatan_id,student_id'});
      if(error) return setMsg(error.message);
      setPop(); setMsg('Absensi dan nilai disimpan');
    });
  }
  return <><h1>Kegiatan</h1><p className="msg" role="status">{!pop&&msg}</p>
    <form className="panel" onSubmit={buat}><h2>Tambah kegiatan baru</h2>
      <input name="nama" placeholder="Nama kegiatan" required/>
      <select name="class_id" required value={kid} onChange={e=>setKid(e.target.value)}><option value="" disabled>Pilih kelas</option>
        {kelas.map(k=><option key={k.class_id} value={k.class_id}>{k.classes?.name}</option>)}</select>
      <label>Tanggal<input name="tanggal" type="date" defaultValue={hariIni()} required/></label>
      <select name="material_id" defaultValue=""><option value="">Tanpa materi pelajaran</option>
        {materi.filter(m=>m.material_classes.some(x=>x.class_id===kid)).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select>
      <button className="btn">Buat kegiatan</button></form>
    <section className="panel"><h2>Riwayat kegiatan</h2>{!list&&<p>Memuat…</p>}{list&&!list.length&&<p>Belum ada kegiatan.</p>}
      <div className="daftar">{list?.map(k=><div className="baris" key={k.id}><div className="info"><b>{k.nama}</b><small>{k.classes?.name} | {new Date(k.tanggal).toLocaleDateString('id-ID')}</small></div>
        <button className="btn garis" onClick={()=>buka(k)}>Absensi dan nilai</button></div>)}</div></section>
    {pop&&<Modal judul={'Absensi dan nilai: '+pop.nama} tutup={()=>setPop()}><form onSubmit={simpan}>
      <p className="msg" role="alert">{msg}</p>
      {!pop.murid.length&&<p>Belum ada murid di kelas ini. Minta Kepala Sekolah memasukkan nama murid lewat menu Kelas, lalu buka lagi.</p>}
      {pop.murid.map(m=><div className="isian" key={m.id}><b>{m.nama}</b>
        <select name={'s'+m.id} aria-label={'Kehadiran '+m.nama} defaultValue={m.status||'H'}><option value="H">Hadir</option><option value="I">Izin</option><option value="S">Sakit</option><option value="A">Alpa</option></select>
        <input name={'n'+m.id} type="number" min="0" max="100" placeholder="Nilai" aria-label={'Nilai '+m.nama} defaultValue={m.nilai??''}/></div>)}
      {pop.murid.length>0&&<div className="kaki"><button className="btn">Simpan</button></div>}</form></Modal>}
  </>
}
export default function P(){return <Shell aktif="/kegiatan">{me=><Isi me={me}/>}</Shell>}
