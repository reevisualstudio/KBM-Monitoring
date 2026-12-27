'use client';
import {tanya} from '../konfirmasi';
import {useEffect,useState} from 'react';
import {db,segarkan} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import Ikon from '../ikon';
import {tunggu} from '../loading-layar';
import {kelasAktif} from '../profil-siswa';
import {gantiSandi} from '../sandi';
function ProfilGuru({g,tutup}){
  const [d,setD]=useState(),[msg,setMsg]=useState(''),[cari,setCari]=useState(''),[kid,setKid]=useState('');
  async function muat(){
    const c=db();
    const r=await Promise.all([
      c.from('teacher_classes').select('class_id,classes(name)').eq('teacher_id',g.id),
      c.from('classes').select('id,name').eq('group_id',g.group_id).order('name'),
      c.from('students').select('id,full_name,category,class_students(class_id,end_date)').eq('group_id',g.group_id).order('full_name')]);
    const e=r.find(x=>x.error); if(e) setMsg(e.error.message);
    const [tugas,kelas,siswa]=r.map(x=>x.data||[]);
    setD({tugas,kelas,siswa}); setKid(v=>tugas.some(t=>t.class_id===v)?v:tugas[0]?.class_id||'');
  }
  useEffect(()=>{muat()},[]);
  const jalankan=(teks,query,ok)=>tunggu(teks,async()=>{
    const {error}=await query();
    setMsg(error?(error.code==='23505'?'Data sudah terdaftar':error.message):ok); await muat();
  });
  const tugaskan=class_id=>class_id&&jalankan('Menugaskan kelas…',()=>db().from('teacher_classes').insert({class_id,teacher_id:g.id}),'Kelas ditambahkan');
  const tambah=student_id=>jalankan('Menambahkan murid…',()=>db().from('class_students').insert({group_id:g.group_id,class_id:kid,student_id}),'Murid ditambahkan');
  const keluarkan=async m=>await tanya('Keluarkan '+m.full_name+' dari kelas ini? Datanya tetap tersimpan.')&&jalankan('Mengeluarkan murid…',
    ()=>db().from('class_students').update({end_date:new Date().toLocaleDateString('en-CA')}).eq('student_id',m.id).is('end_date',null),'Murid dikeluarkan');
  const anggota=d?.siswa.filter(m=>kid&&kelasAktif(m)?.class_id===kid)||[];
  const bebas=d?.siswa.filter(m=>!kelasAktif(m)&&m.full_name.toLowerCase().includes(cari.toLowerCase()))||[];
  const lain=d?.kelas.filter(k=>!d.tugas.some(t=>t.class_id===k.id))||[];
  const baris=(m,tombol)=><div className="baris" key={m.id}><div className="info"><b>{m.full_name}</b><small>{m.category}</small></div>{tombol}</div>;
  return <Modal judul={g.full_name} tutup={tutup}>
    <dl>{[['Username',g.username],['Kelompok',g.groups?.name],['Nomor HP',g.phone||'-']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <p className="msg" role="status">{msg}</p>
    {!d?<div className="tunggu"><span className="putar"/></div>:<>
      {d.tugas.length>0&&<label>Kelas yang diajar<select value={kid} onChange={e=>setKid(e.target.value)}>{d.tugas.map(t=><option key={t.class_id} value={t.class_id}>{t.classes?.name}</option>)}</select></label>}
      {!d.tugas.length&&<p>Guru ini belum punya kelas. Pilih kelas dulu di bawah.</p>}
      {lain.length>0&&<select aria-label="Tambah kelas untuk guru" value="" onChange={e=>tugaskan(e.target.value)}><option value="">Tambah kelas untuk guru ini…</option>{lain.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select>}
      {!d.kelas.length&&<p>Belum ada kelas di kelompok ini. Buat dulu di menu Kelas.</p>}
      {kid&&<><h3>Murid di kelas ini ({anggota.length})</h3>
        {!anggota.length&&<p>Belum ada murid.</p>}
        <div className="daftar">{anggota.map(m=>baris(m,<button className="btn garis bahaya" onClick={()=>keluarkan(m)}>Keluarkan</button>))}</div>
        <h3>Tambah murid yang belum punya kelas</h3>
        <input placeholder="Cari nama…" aria-label="Cari nama murid" value={cari} onChange={e=>setCari(e.target.value)}/>
        {!bebas.length&&<p>Tidak ada murid tanpa kelas.</p>}
        <div className="daftar">{bebas.map(m=>baris(m,<button className="plus" aria-label={'Tambah '+m.full_name} onClick={()=>tambah(m.id)}>+</button>))}</div></>}
    </>}
  </Modal>;
}
function Daftar({judul,orang,kelas,klik,hapus,ubah,sandi}){
  return <section className="panel"><h2>{judul} ({orang.length})</h2>
    {!orang.length&&<p>Belum ada data.</p>}
    <div className="daftar gulung">{orang.map(o=><div className="baris" key={o.id}>{klik&&<i className="avatar"><Ikon n="profil" s={20}/></i>}<div className="info"><b>{o.full_name}</b>
      <small>{[o.username,o.groups?.name,o.phone].filter(Boolean).join(' | ')}</small>
      {kelas&&<small>Kelas: {o.teacher_classes.map(t=>t.classes?.name).join(', ')||'belum ada'}</small>}</div>
      {klik&&<button className="btn garis" onClick={()=>klik(o)}>Profil</button>}
      {ubah&&<button className="btn garis" onClick={()=>ubah(o)}>Ubah username</button>}
      {sandi&&<button className="btn garis" onClick={()=>sandi(o)}>Ganti password</button>}
      <button className="btn garis bahaya" onClick={()=>hapus(o)}>Hapus</button>
      {o.phone&&<a href={'tel:'+o.phone}>Telepon</a>}</div>)}</div></section>;
}
function Isi({me}){
  const [list,setList]=useState(),[msg,setMsg]=useState(''),[cari,setCari]=useState(''),[pilih,setPilih]=useState(),[versi,setVersi]=useState(0),[tab,setTab]=useState('guru');
  useEffect(()=>{if(me.role==='guru') return;
    let q=db().from('profiles').select('*,groups(name),teacher_classes(classes(name))')
      .in('role',me.owner?['admin','guru','kepsek','penguji']:['guru','kepsek','penguji']).eq('status','approved').order('full_name');
    if(me.role==='kepsek') q=q.eq('group_id',me.group_id).eq('role','guru');
    q.then(r=>{if(r.error) setMsg(r.error.message); setList(r.data||[])})},[versi]);
  async function ubah(o){
    const username=await tanya('Username baru untuk '+o.full_name,{isi:o.username,ya:'Simpan'});
    if(!username) return;
    await tunggu('Menyimpan…',async()=>{
      try{
        const {data:{session}}=await db().auth.getSession();
        const r=await fetch('/api/kelola',{method:'POST',headers:{Authorization:`Bearer ${session?.access_token}`},body:JSON.stringify({aksi:'username',id:o.id,username})});
        const j=await r.json(); if(!r.ok) throw new Error(j.error);
        setMsg('Username diubah'); segarkan(); setVersi(v=>v+1);
      }catch(x){setMsg(x.message)}
    });
  }
  async function hapus(o){
    if(!await tanya('Hapus akun '+o.full_name+'?',{ya:'Ya, hapus',bahaya:true})) return;
    await tunggu('Menghapus akun…',async()=>{
      try{
        const {data:{session}}=await db().auth.getSession();
        const r=await fetch('/api/kelola',{method:'POST',headers:{Authorization:`Bearer ${session?.access_token}`},body:JSON.stringify({aksi:'hapus',id:o.id})});
        const j=await r.json(); if(!r.ok) throw new Error(j.error);
        setMsg(j.nonaktif?'Akun dinonaktifkan. Riwayatnya tetap disimpan.':'Akun dihapus');
        segarkan(); setVersi(v=>v+1);
      }catch(x){setMsg(x.message)}
    });
  }
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  const cocok=r=>(list||[]).filter(o=>o.role===r&&!o.owner&&o.full_name.toLowerCase().includes(cari.toLowerCase()));
  return <><h1>{me.role==='admin'?'Akun':'Daftar guru'}</h1><p className="msg" role="alert">{msg}</p>
    <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
    {me.role==='admin'&&<div className="tab">{[['guru','Daftar guru'],['kepsek','Daftar kepala sekolah'],['penguji','Daftar penguji'],...(me.owner?[['admin','Daftar admin']]:[])].map(([k,t])=><button key={k} className={tab===k?'on':''} aria-pressed={tab===k} onClick={()=>setTab(k)}>{t}</button>)}</div>}
    {!list?<p>Memuat…</p>:tab==='guru'?<Daftar judul="Guru" orang={cocok('guru')} kelas klik={setPilih} hapus={hapus} ubah={me.role==='admin'?ubah:undefined} sandi={me.role==='admin'?gantiSandi:undefined}/>
      :<Daftar judul={{kepsek:'Kepala Sekolah',penguji:'Penguji',admin:'Admin'}[tab]} orang={cocok(tab)} hapus={hapus} ubah={ubah} sandi={gantiSandi}/>}
    {pilih&&<ProfilGuru g={pilih} tutup={()=>{setPilih();setVersi(v=>v+1)}}/>}</>
}
export default function P(){return <Shell aktif="/guru">{me=><Isi me={me}/>}</Shell>}
