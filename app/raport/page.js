'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import {tunggu} from '../loading-layar';
import {kelasAktif} from '../profil-siswa';
import {unduhRaport,dataRaport,rentang} from '../raport-pdf';
import {unduhHasilAnak} from '../ujian-pdf';
import {beritahu} from '../konfirmasi';

const salah=e=>/raport_ttd/.test(e.message)?'Jalankan dulu file 012_raport_ttd.sql di Supabase':/raport_periode|catatan_materi|raport_catatan/.test(e.message)?'Jalankan dulu file 004 lalu 008_raport_periode.sql di Supabase':e.message;
// raport biasanya dibagikan sebulan setelah semester selesai, jadi Januari masih semester ganjil
function awal(){
  const n=new Date(); n.setMonth(n.getMonth()-1,1);
  const ganjil=n.getMonth()>=6, y=ganjil?n.getFullYear():n.getFullYear()-1;
  return {tahun:y+'/'+(y+1),semester:ganjil?1:2};
}

function Isian({s,periode,pjp,wali,tutup}){
  const [d,setD]=useState(),[msg,setMsg]=useState(''),[opsi,setOpsi]=useState();
  const kelas=kelasAktif(s);
  useEffect(()=>{dataRaport(s,{class_id:kelas.class_id},periode.tahun,periode.semester).then(setD).catch(e=>setMsg(salah(e)))},[]);
  async function simpan(e){
    e.preventDefault();
    const unduh=e.nativeEvent.submitter?.value==='unduh', f=Object.fromEntries(new FormData(e.target));
    const catatan_materi=Object.fromEntries(d.materi.map(m=>[m.id,(f['m_'+m.id]||'').trim()]).filter(x=>x[1]));
    await tunggu('Menyimpan…',async()=>{
      try{
        const {error}=await db().from('raport_catatan').upsert({student_id:s.id,tahun:periode.tahun,semester:periode.semester,
          akhlak:f.akhlak||null,catatan:f.catatan.trim()||null,catatan_materi},{onConflict:'student_id,tahun,semester'});
        if(error) throw error;
        setMsg('Tersimpan');
        if(unduh) setOpsi({pjp,wali});
      }catch(x){setMsg(salah(x))}
    });
  }
  const unduh=jenis=>tunggu('Membuat PDF…',async()=>{
    try{await unduhRaport(s,{class_id:kelas.class_id,nama:kelas.classes?.name},{...periode,...opsi,jenis}); setMsg('PDF diunduh')}
    catch(x){setMsg(salah(x))}
  });
  return <Modal judul={'Raport: '+s.full_name} tutup={tutup}>
    <p className="msg" role="alert">{msg}</p>
    {opsi&&<div style={{display:'grid',gap:8}}><h3>Pilih yang akan diunduh</h3>
      <button type="button" className="btn lebar" onClick={()=>unduh('raport')}>Unduh raport</button>
      <button type="button" className="btn lebar" onClick={()=>unduh('grafik')}>Unduh grafik</button>
      <button type="button" className="btn lebar" onClick={()=>unduh('keduanya')}>Unduh keduanya (1 PDF, 2 halaman)</button>
      <button type="button" className="btn garis lebar" onClick={()=>{setOpsi();setMsg('')}}>Kembali</button></div>}
    <div hidden={!!opsi}>{!d?(!msg&&<div className="tunggu"><span className="putar"/></div>):<form onSubmit={simpan}>
      <h3>Nilai ujian dan catatan per materi</h3>
      {!d.materi.length&&<p>Belum ada hasil ujian pada semester ini. Nilai materi diambil dari menu Ujian.</p>}
      {d.materi.map(m=><label key={m.id}>{m.judul} (nilai: {m.skala??'belum dinilai'})<input name={'m_'+m.id} maxLength={80} defaultValue={m.ket} placeholder="Catatan, boleh dikosongkan"/></label>)}
      <h3>Akhlak dan catatan</h3>
      <label>Akhlak<select name="akhlak" defaultValue={d.akhlak||''}><option value="">Belum diisi</option>{['A','B','C','D'].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Catatan<textarea name="catatan" rows="4" maxLength={500} defaultValue={d.catatan||''}/></label>
      <p><small>PJP Kelompok: {pjp||'belum diisi'}<br/>Wali Kelas: {wali||'belum diisi'}</small></p>
      <div className="kaki"><button className="btn garis" value="simpan">Simpan</button><button className="btn" value="unduh">Simpan dan unduh PDF</button></div>
    </form>}</div>
  </Modal>;
}

function Isi({me}){
  const admin=me.role==='admin';
  const [list,setList]=useState(),[groups,setGroups]=useState([]),[staf,setStaf]=useState({kepsek:[],tugas:[]});
  const [gid,setGid]=useState(admin?'':me.group_id),[kid,setKid]=useState(''),[cari,setCari]=useState(''),[pilih,setPilih]=useState(),[msg,setMsg]=useState('');
  const [periode,setPeriode]=useState(),[isian,setIsian]=useState(awal);
  const [semuaKelas,setSemuaKelas]=useState([]),[ttd,setTtd]=useState({}),[draf,setDraf]=useState({}),[tg,setTg]=useState(admin?'':me.group_id),[kt,setKt]=useState('');
  useEffect(()=>{db().from('raport_periode').select('tahun,semester').maybeSingle().then(r=>{
    if(r.error) setMsg(salah(r.error));
    const p=r.data||awal(); setIsian(p); setPeriode(p)})},[]);
  useEffect(()=>{if(me.role==='guru') return;
    db().from('classes').select('id,name,group_id').order('name').then(r=>setSemuaKelas(r.data||[]));
    db().from('raport_ttd').select('id,nama').then(r=>{if(r.error) return setMsg(salah(r.error)); setTtd(Object.fromEntries(r.data.map(x=>[x.id,x.nama])))})},[]);
  const kelompokTtd=tg||groups[0]?.id||'';
  // nama tersimpan; bila belum pernah disimpan, pakai nama kepala sekolah atau guru kelas
  const namaPjp=g=>ttd[g]??staf.kepsek.find(k=>k.group_id===g)?.full_name??'';
  const namaWali=c=>ttd[c]??staf.tugas.find(t=>t.class_id===c)?.profiles?.full_name??'';
  const kelasTtd=semuaKelas.filter(k=>k.group_id===kelompokTtd);
  const hasilUjian=s=>tunggu('Membuat PDF…',async()=>{
    try{await unduhHasilAnak(s,periode.tahun,periode.semester,...rentang(periode.tahun,periode.semester))}catch(e){beritahu(salah(e))}
  });
  const kelasPilih=kt||kelasTtd[0]?.id||'';
  async function simpanPeriode(e){
    e.preventDefault(); const tahun=isian.tahun.trim(), a=Number(tahun.slice(0,4));
    if(!/^\d{4}\/\d{4}$/.test(tahun)||Number(tahun.slice(5))!==a+1) return setMsg('Tulis tahun ajaran seperti 2026/2027');
    await tunggu('Menyimpan…',async()=>{
      const p={tahun,semester:isian.semester};
      const {error}=await db().from('raport_periode').upsert({id:1,...p});
      if(error) return setMsg(salah(error));
      setPeriode(p);
      const baris=[{id:kelompokTtd,nama:draf[kelompokTtd]??namaPjp(kelompokTtd)},...kelasTtd.filter(k=>k.id===kelasPilih||k.id in draf).map(k=>({id:k.id,nama:draf[k.id]??namaWali(k.id)}))]
        .filter(x=>x.id).map(x=>({id:x.id,group_id:kelompokTtd,nama:x.nama.trim()}));
      const t=await db().from('raport_ttd').upsert(baris);
      if(t.error) return setMsg(salah(t.error));
      setTtd(o=>({...o,...Object.fromEntries(baris.map(x=>[x.id,x.nama]))})); setDraf({});
      setMsg('Disimpan. Semua raport otomatis mengikuti.');
    });
  }
  useEffect(()=>{if(me.role==='guru') return; (async()=>{
    const c=db(); let semua=[];
    for(let i=0;;i+=1000){
      let q=c.from('students').select('id,full_name,group_id,groups(name),class_students(class_id,end_date,classes(name))').order('full_name').order('id').range(i,i+999);
      if(!admin) q=q.eq('group_id',me.group_id);
      const {data,error}=await q; if(error){setMsg(error.message);break}
      semua=semua.concat(data); if(data.length<1000) break;
    }
    const [g,k,t]=await Promise.all([
      c.from('groups').select('id,name').order('name'),
      c.from('profiles').select('full_name,group_id').eq('role','kepsek').eq('status','approved'),
      c.from('teacher_classes').select('class_id,profiles(full_name)')]);
    setGroups(g.data||[]); setStaf({kepsek:k.data||[],tugas:t.data||[]}); setList(semua);
  })()},[]);
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;

  const masuk=(list||[]).filter(s=>!gid||s.group_id===gid);
  const kelas=[...new Map(masuk.map(kelasAktif).filter(Boolean).map(k=>[k.class_id,k.classes?.name]))];
  const tampil=masuk.filter(s=>(!kid||kelasAktif(s)?.class_id===kid)&&s.full_name.toLowerCase().includes(cari.toLowerCase()));
  return <><h1>Raport</h1><p className="msg" role="alert">{msg}</p>
    <form className="panel" onSubmit={simpanPeriode}><h2>Semester dan tahun ajaran</h2>
      <label>Tahun ajaran<input value={isian.tahun} onChange={e=>setIsian(p=>({...p,tahun:e.target.value}))} placeholder="2026/2027" required/></label>
      <label>Semester<select value={isian.semester} onChange={e=>setIsian(p=>({...p,semester:Number(e.target.value)}))}><option value={1}>1 (Ganjil)</option><option value={2}>2 (Genap)</option></select></label>
      {periode&&<p><small>Dipakai sekarang: TA {periode.tahun}, semester {periode.semester}.</small></p>}
      <h3>Nama penanda tangan</h3>
      <div className="saring">
        {admin&&<label>Kelompok<select value={kelompokTtd} onChange={e=>{setTg(e.target.value);setDraf({});setKt('')}}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
        <label>Kelas<select value={kelasPilih} onChange={e=>setKt(e.target.value)}>{!kelasTtd.length&&<option value="">Belum ada kelas</option>}{kelasTtd.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></label></div>
      <div className="saring">
        <label>PJP Kelompok<input value={draf[kelompokTtd]??namaPjp(kelompokTtd)} onChange={e=>setDraf(o=>({...o,[kelompokTtd]:e.target.value}))}/></label>
        {kelasPilih&&<label>Wali Kelas<input value={draf[kelasPilih]??namaWali(kelasPilih)} onChange={e=>setDraf(o=>({...o,[kelasPilih]:e.target.value}))}/></label>}</div>
      <button className="btn">Simpan</button></form>
    <section className="panel saring">
      {admin&&<select aria-label="Kelompok" value={gid} onChange={e=>{setGid(e.target.value);setKid('')}}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      <select aria-label="Kelas" value={kid} onChange={e=>setKid(e.target.value)}><option value="">Semua kelas</option>{kelas.map(([i,n])=><option key={i} value={i}>{n}</option>)}</select>
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/></section>
    {!list?<div className="tunggu"><span className="putar"/></div>:<section className="panel"><h2>Siswa ({tampil.length})</h2>
      {!tampil.length&&<p>Tidak ada data.</p>}
      <div className="daftar">{tampil.map(s=>{const k=kelasAktif(s);return <div className="baris" key={s.id}>
        <div className="info"><b>{s.full_name}</b><small>{s.groups?.name} | {k?.classes?.name||'Belum masuk kelas'}</small></div>
        <button className="btn garis" disabled={!k||!periode} onClick={()=>setPilih(s)}>Buka raport</button>
        <button className="btn garis" disabled={!periode} onClick={()=>hasilUjian(s)}>Hasil ujian</button></div>})}</div></section>}
    {pilih&&<Isian s={pilih} periode={periode} tutup={()=>setPilih()}
      pjp={namaPjp(pilih.group_id)}
      wali={namaWali(kelasAktif(pilih)?.class_id)}/>}
  </>;
}
export default function P(){return <Shell aktif="/raport">{me=><Isi me={me}/>}</Shell>}
