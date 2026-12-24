'use client';
import {tanya} from '../konfirmasi';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import Pindai from '../pindai';
import {tunggu} from '../loading-layar';
const hariIni=()=>new Date().toLocaleDateString('en-CA');
function Isi({me}){
  const [kelas,setKelas]=useState([]),[materi,setMateri]=useState([]),[list,setList]=useState();
  const [kid,setKid]=useState(''),[pop,setPop]=useState(),[msg,setMsg]=useState('');
  const [isi,setIsi]=useState({}),[kamera,setKamera]=useState(false),[info,setInfo]=useState('');
  const ubah=(id,v)=>setIsi(o=>({...o,[id]:{...o[id],...v}}));
  async function pindai(token){
    const m=pop.murid.find(x=>x.token===token);
    if(!m) return setInfo('QR ini bukan milik murid di kelas ini');
    const {error}=await db().from('presensi').upsert({kegiatan_id:pop.id,student_id:m.id,status:'H'},{onConflict:'kegiatan_id,student_id'});
    if(error) return setInfo('Gagal menyimpan '+m.nama+': '+error.message);
    ubah(m.id,{s:'H'}); setInfo(m.nama+' hadir'); navigator.vibrate?.(100);
  }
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
      const q=await c.from('student_qr_codes').select('student_id,token').in('student_id',s.data.map(x=>x.student_id));
      setMsg(''); setKamera(false); setInfo(q.error?'QR murid gagal dimuat, gunakan input manual':'');
      setIsi(Object.fromEntries(s.data.map(x=>{const a=p.data.find(y=>y.student_id===x.student_id);return [x.student_id,{s:a?.status||'',n:a?.nilai??''}]})));
      setPop({...k,murid:s.data.map(x=>({id:x.student_id,nama:x.students?.full_name||'-',token:q.data?.find(y=>y.student_id===x.student_id)?.token}))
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
    e.preventDefault();
    const kosong=pop.murid.filter(m=>!isi[m.id].s).length;
    if(kosong&&!await tanya(kosong+' murid belum diabsen dan akan dicatat Alpa. Lanjutkan?')) return;
    const baris=pop.murid.map(m=>({kegiatan_id:pop.id,student_id:m.id,status:isi[m.id].s||'A',nilai:isi[m.id].n===''?null:Number(isi[m.id].n)}));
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
      {pop.murid.length>0&&<><button type="button" className="btn lebar" onClick={()=>setKamera(v=>!v)}>{kamera?'Tutup kamera':'Scan QR kehadiran'}</button>
        {kamera&&<Pindai onKode={pindai}/>}<p className="msg" role="status">{info}</p><h3>Input manual dan penilaian</h3></>}
      {pop.murid.map(m=><div className="isian" key={m.id}><b>{m.nama}</b>
        <select aria-label={'Kehadiran '+m.nama} value={isi[m.id].s} onChange={e=>ubah(m.id,{s:e.target.value})}><option value="">Belum absen</option><option value="H">Hadir</option><option value="I">Izin</option><option value="S">Sakit</option><option value="A">Alpa</option></select>
        <select aria-label={'Nilai '+m.nama} value={isi[m.id].n} onChange={e=>ubah(m.id,{n:e.target.value})}><option value="">Belum dinilai</option><option value="0">Tidak hafal (0)</option><option value="25">Belum lancar (25)</option><option value="50">Hafal dengan pancingan (50)</option><option value="75">Hafal tapi masih kurang (75)</option><option value="100">Hafal, lancar, fasih (100)</option></select></div>)}
      {pop.murid.length>0&&<div className="kaki"><button className="btn">Simpan</button></div>}</form></Modal>}
  </>
}
export default function P(){return <Shell aktif="/kegiatan">{me=><Isi me={me}/>}</Shell>}
