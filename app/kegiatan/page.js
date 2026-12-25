'use client';
import {tanya} from '../konfirmasi';
import {useEffect,useRef,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import Pindai from '../pindai';
import {tunggu} from '../loading-layar';
const hariIni=()=>new Date().toLocaleDateString('en-CA');
function Isi({me}){
  const admin=me.role==='admin'; // admin bisa mengisi kegiatan semua kelas di semua kelompok
  const [groups,setGroups]=useState([]),[gid,setGid]=useState('');
  const [kelas,setKelas]=useState([]),[materi,setMateri]=useState([]),[list,setList]=useState();
  const [kid,setKid]=useState(''),[pop,setPop]=useState(),[msg,setMsg]=useState('');
  const [isi,setIsi]=useState({}),[kamera,setKamera]=useState(false),[info,setInfo]=useState('');
  const [semuaKelas,setSemuaKelas]=useState([]),[ambil,setAmbil]=useState();
  const [tujuan,setTujuan]=useState(),kotor=useRef(false); // kelas tujuan yang belum punya kegiatan; isian belum disimpan
  const ubah=(id,v)=>setIsi(o=>({...o,[id]:{...o[id],...v}}));
  async function pindai(isiQr){
    const token=isiQr.trim().split('/').pop();
    const m=pop.murid.find(x=>x.token===token);
    if(!m) return setInfo('QR ini bukan milik murid di kelas ini');
    const {error}=await db().from('presensi').upsert({kegiatan_id:pop.id,student_id:m.id,status:'H'},{onConflict:'kegiatan_id,student_id'});
    if(error) return setInfo('Gagal menyimpan '+m.nama+': '+error.message);
    ubah(m.id,{s:'H'}); setInfo(m.nama+' hadir'); navigator.vibrate?.(100);
  }
  async function muat(){
    const c=db();
    const t=admin?await c.from('classes').select('id,name,group_id').order('name')
      :await c.from('teacher_classes').select('class_id,classes(name,group_id)').eq('teacher_id',me.id);
    const punya=(t.data||[]).map(x=>admin?{class_id:x.id,classes:{name:x.name,group_id:x.group_id}}:x)
      .sort((a,b)=>(a.classes?.name||'').localeCompare(b.classes?.name||''));
    const ids=punya.map(x=>x.class_id);
    let qm=c.from('materials').select('id,title,material_classes(class_id)');
    let qk=c.from('kegiatan').select('id,nama,tanggal,class_id,material_id,classes(name)').order('tanggal',{ascending:false}).limit(admin?1000:200);
    let qs=c.from('classes').select('id,name').order('name');
    if(!admin){qm=qm.eq('group_id',me.group_id);qk=qk.in('class_id',ids);qs=qs.eq('group_id',me.group_id)}
    const [m,k,s,g]=await Promise.all([qm,qk,qs,c.from('groups').select('id,name').order('name')]);
    const e=t.error||m.error||k.error||s.error||g.error; if(e) setMsg(e.message);
    setKelas(punya); setMateri(m.data||[]); setList(k.data||[]); setSemuaKelas(s.data||[]); setGroups(g.data||[]);
    const awal=punya[0]?.classes?.group_id||g.data?.[0]?.id||'';
    setGid(v=>v||awal);
    setKid(v=>ids.includes(v)?v:ids[0]||'');
  }
  useEffect(()=>{if(me.role!=='kepsek') muat()},[]);
  if(me.role==='kepsek') return <p>Khusus Guru dan Admin.</p>;
  const tampilKelas=admin?kelas.filter(k=>k.classes?.group_id===gid):kelas;
  const gantiKelompok=id=>{setGid(id);setKid(kelas.find(k=>k.classes?.group_id===id)?.class_id||'')};
  async function simpanKelas(e){
    e.preventDefault(); const ids=new FormData(e.target).getAll('kelas');
    await tunggu('Menyimpan kelas…',async()=>{
      const {error}=await db().rpc('atur_kelas_saya',{ids});
      if(error) return setMsg(error.code==='PGRST202'?'Jalankan dulu file 005_guru_ambil_kelas.sql di Supabase':error.message);
      setAmbil(false); setMsg('Kelas disimpan'); await muat();
    });
  }
  const riwayat=list?.filter(k=>k.class_id===kid);
  async function buka(k){
    await tunggu('Memuat daftar murid…',async()=>{
      const c=db();
      const [s,p]=await Promise.all([
        c.from('class_students').select('student_id,students(full_name)').eq('class_id',k.class_id).is('end_date',null),
        c.from('presensi').select('student_id,status,nilai').eq('kegiatan_id',k.id)]);
      if(s.error||p.error) return setMsg((s.error||p.error).message);
      const q=await c.from('student_qr_codes').select('student_id,token').in('student_id',s.data.map(x=>x.student_id));
      setMsg(''); setKamera(false); setTujuan(); setKid(k.class_id); kotor.current=false; setInfo(q.error?'QR murid gagal dimuat, gunakan input manual':'');
      setIsi(Object.fromEntries(s.data.map(x=>{const a=p.data.find(y=>y.student_id===x.student_id);return [x.student_id,{s:a?.status||'',n:a?.nilai??''}]})));
      setPop({...k,materi:k.material_id||'',murid:s.data.map(x=>({id:x.student_id,nama:x.students?.full_name||'-',token:q.data?.find(y=>y.student_id===x.student_id)?.token}))
        .sort((a,b)=>a.nama.localeCompare(b.nama))});
    });
  }
  const kolom='id,nama,tanggal,class_id,material_id';
  // pindah kelas dari dalam popup: buka kegiatan kelas itu pada tanggal yang sama, atau tawarkan membuatnya
  async function pindahKelas(class_id){
    if(class_id===pop.class_id) return setTujuan();
    if(kotor.current&&!await tanya('Isian kelas ini belum disimpan. Tetap ubah kelas?')) return;
    let ada;
    await tunggu('Memuat kelas…',async()=>{
      const r=await db().from('kegiatan').select(kolom+',classes(name)').eq('class_id',class_id).eq('tanggal',pop.tanggal).limit(1);
      if(r.error) return setMsg(r.error.message);
      ada=r.data[0]; if(!ada) setTujuan(class_id);
    });
    if(ada) await buka(ada);
  }
  async function buatDiKelas(material_id){
    let baru;
    await tunggu('Membuat kegiatan…',async()=>{
      const r=await db().from('kegiatan').insert({nama:pop.nama,class_id:tujuan,tanggal:pop.tanggal,material_id:material_id||null}).select(kolom).single();
      if(r.error) return setMsg(r.error.message);
      baru=r.data; await muat();
    });
    if(baru) await buka(baru);
  }
  async function buat(e){
    e.preventDefault(); const form=e.target,d=Object.fromEntries(new FormData(form));
    let baru;
    await tunggu('Membuat kegiatan…',async()=>{
      const r=await db().from('kegiatan').insert({nama:d.nama.trim(),class_id:d.class_id,tanggal:d.tanggal,material_id:d.material_id||null}).select('id,nama,tanggal,class_id,material_id').single();
      if(r.error) return setMsg(r.error.message);
      baru=r.data; form.reset(); await muat();
    });
    if(baru) await buka(baru); // popup absensi dan nilai langsung muncul
  }
  async function simpan(e){
    e.preventDefault();
    const kosong=pop.murid.filter(m=>!isi[m.id].s).length;
    if(kosong&&!await tanya(kosong+' murid belum diabsen dan akan dicatat Alpa. Lanjutkan?')) return;
    const baris=pop.murid.map(m=>({kegiatan_id:pop.id,student_id:m.id,status:isi[m.id].s||'A',nilai:isi[m.id].n===''?null:Number(isi[m.id].n)}));
    const gantiMateri=pop.materi!==(pop.material_id||'');
    if(gantiMateri&&pop.material_id&&pop.murid.some(m=>isi[m.id].n!=='')&&!await tanya('Materi diubah. Nilai di kegiatan ini akan dihitung untuk materi yang baru. Lanjutkan?')) return;
    await tunggu('Menyimpan absensi dan nilai…',async()=>{
      if(gantiMateri){
        const r=await db().rpc('ubah_materi_kegiatan',{k:String(pop.id),m:pop.materi||null});
        if(r.error) return setMsg(r.error.code==='PGRST202'?'Jalankan dulu file 007_admin_penuh.sql di Supabase':r.error.message);
      }
      const {error}=await db().from('presensi').upsert(baris,{onConflict:'kegiatan_id,student_id'});
      if(error) return setMsg(error.message);
      setPop(); setMsg('Absensi dan nilai disimpan'); await muat();
    });
  }
  return <><h1>Kegiatan</h1><p className="msg" role="status">{!pop&&!ambil&&msg}</p>
    <section className="panel"><div className="judul"><h2>{admin?'Kelas':'Kelas saya'} ({tampilKelas.length})</h2>{admin?<select className="kecil" aria-label="Kelompok" value={gid} onChange={e=>gantiKelompok(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
        :<button className="btn garis" onClick={()=>{setMsg('');setAmbil(true)}}>Ambil kelas</button>}</div>
      {list&&!tampilKelas.length&&<p>{admin?'Belum ada kelas di kelompok ini. Buat dulu di menu Kelas.':'Belum ada kelas. Tekan Ambil kelas untuk memilih.'}</p>}
      <div className="aksi">{tampilKelas.map(k=><button key={k.class_id} className={k.class_id===kid?'btn':'btn garis'} aria-pressed={k.class_id===kid} onClick={()=>setKid(k.class_id)}>{k.classes?.name}</button>)}</div></section>
    {ambil&&<Modal judul="Ambil kelas" tutup={()=>setAmbil(false)}><form onSubmit={simpanKelas}><p className="msg" role="alert">{msg}</p>
      <fieldset className="centang"><legend>Pilih semua kelas yang Anda ajar</legend>{!semuaKelas.length&&<small>Belum ada kelas di kelompok ini.</small>}
        {semuaKelas.map(k=><label key={k.id}><input type="checkbox" name="kelas" value={k.id} defaultChecked={kelas.some(x=>x.class_id===k.id)}/>{k.name}</label>)}</fieldset>
      <div className="kaki"><button className="btn">Simpan</button></div></form></Modal>}
    {kid&&<form className="panel" onSubmit={buat}><h2>Tambah kegiatan baru</h2>
      <input name="nama" placeholder="Nama kegiatan" required/>
      <input type="hidden" name="class_id" value={kid}/>
      <label>Tanggal<input name="tanggal" type="date" defaultValue={hariIni()} required/></label>
      <select key={kid} name="material_id" defaultValue=""><option value="">Tanpa materi pelajaran</option>
        {materi.filter(m=>m.material_classes.some(x=>x.class_id===kid)).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select>
      <button className="btn">Buat kegiatan</button></form>}
    <section className="panel"><h2>Riwayat kegiatan</h2>{!list&&<p>Memuat…</p>}{list&&!riwayat.length&&<p>Belum ada kegiatan di kelas ini.</p>}
      <div className="daftar">{riwayat?.map(k=><div className="baris" key={k.id}><div className="info"><b>{k.nama}</b><small>{k.classes?.name} | {new Date(k.tanggal).toLocaleDateString('id-ID')}</small></div>
        <button className="btn garis" onClick={()=>buka(k)}>Absensi dan nilai</button></div>)}</div></section>
    {pop&&<Modal judul={'Absensi dan nilai: '+pop.nama} tutup={()=>{setPop();setTujuan()}}>
      {tampilKelas.length>1&&<div className="aksi" style={{marginBottom:12}} role="group" aria-label="Ubah kelas">{tampilKelas.map(k=>{const on=k.class_id===(tujuan||pop.class_id);
        return <button type="button" key={k.class_id} className={on?'btn':'btn garis'} aria-pressed={on} onClick={()=>pindahKelas(k.class_id)}>{k.classes?.name}</button>})}</div>}
      {tujuan?<form key={tujuan} onSubmit={e=>{e.preventDefault();buatDiKelas(new FormData(e.target).get('materi'))}}>
        <p className="msg" role="alert">{msg}</p>
        <p>Belum ada kegiatan di kelas ini pada {new Date(pop.tanggal).toLocaleDateString('id-ID')}.</p>
        <label>Materi (nilai masuk raport hanya bila materi dipilih)<select name="materi" defaultValue=""><option value="">Tanpa materi pelajaran</option>
          {materi.filter(m=>m.material_classes.some(x=>x.class_id===tujuan)).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
        <div className="kaki"><button className="btn">Buat kegiatan dan isi absensi</button></div></form>
      :<form onSubmit={simpan}>
      <p className="msg" role="alert">{msg}</p>
      {!pop.murid.length&&<p>Belum ada murid di kelas ini. Minta Kepala Sekolah memasukkan nama murid lewat menu Kelas, lalu buka lagi.</p>}
      <label>Materi pelajaran<select value={pop.materi} onChange={e=>{const v=e.target.value;kotor.current=true;setPop(p=>({...p,materi:v}))}}><option value="">Tanpa materi pelajaran</option>
        {materi.filter(m=>m.material_classes.some(x=>x.class_id===pop.class_id)).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
      {!pop.materi&&<p><small>Nilai masuk raport hanya bila materi dipilih.</small></p>}
      {pop.murid.length>0&&<><button type="button" className="btn lebar" onClick={()=>setKamera(v=>!v)}>{kamera?'Tutup kamera':'Scan QR kehadiran'}</button>
        {kamera&&<Pindai onKode={pindai}/>}<p className="msg" role="status">{info}</p><h3>Input manual dan penilaian</h3></>}
      {pop.murid.map(m=><div className="isian" key={m.id}><b>{m.nama}</b>
        <select aria-label={'Kehadiran '+m.nama} value={isi[m.id].s} onChange={e=>{kotor.current=true;ubah(m.id,{s:e.target.value})}}><option value="">Belum absen</option><option value="H">Hadir</option><option value="I">Izin</option><option value="S">Sakit</option><option value="A">Alpa</option></select>
        <select aria-label={'Nilai '+m.nama} value={isi[m.id].n} onChange={e=>{kotor.current=true;ubah(m.id,{n:e.target.value})}}><option value="">Belum dinilai</option><option value="0">Tidak hafal (0)</option><option value="25">Belum lancar (25)</option><option value="50">Hafal dengan pancingan (50)</option><option value="75">Hafal tapi masih kurang (75)</option><option value="100">Hafal, lancar, fasih (100)</option></select></div>)}
      {pop.murid.length>0&&<div className="kaki"><button className="btn">Simpan</button></div>}</form>}</Modal>}
  </>
}
export default function P(){return <Shell aktif="/kegiatan">{me=><Isi me={me}/>}</Shell>}
