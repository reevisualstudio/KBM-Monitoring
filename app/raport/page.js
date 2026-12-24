'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import {tunggu} from '../loading-layar';
import {kelasAktif} from '../profil-siswa';
import {unduhRaport} from '../raport-pdf';

const salah=e=>/raport_catatan/.test(e.message)?'Jalankan dulu file 004_raport_bantuan.sql di Supabase':e.message;
// raport biasanya dibagikan sebulan setelah semester selesai, jadi Januari masih semester ganjil
function awal(){
  const n=new Date(); n.setMonth(n.getMonth()-1,1);
  const ganjil=n.getMonth()>=6, y=ganjil?n.getFullYear():n.getFullYear()-1;
  return {tahun:y+'/'+(y+1),semester:ganjil?1:2};
}

function Isian({s,periode,pjp,wali,tutup}){
  const [d,setD]=useState(),[msg,setMsg]=useState('');
  const kelas=kelasAktif(s);
  useEffect(()=>{db().from('raport_catatan').select('akhlak,catatan').eq('student_id',s.id).eq('tahun',periode.tahun).eq('semester',periode.semester).maybeSingle()
    .then(r=>r.error?setMsg(salah(r.error)):setD(r.data||{}))},[]);
  async function simpan(e){
    e.preventDefault();
    const unduh=e.nativeEvent.submitter?.value==='unduh', f=Object.fromEntries(new FormData(e.target));
    await tunggu(unduh?'Membuat raport…':'Menyimpan…',async()=>{
      try{
        const {error}=await db().from('raport_catatan').upsert({student_id:s.id,tahun:periode.tahun,semester:periode.semester,
          akhlak:f.akhlak||null,catatan:f.catatan.trim()||null},{onConflict:'student_id,tahun,semester'});
        if(error) throw error;
        if(unduh) await unduhRaport(s,{class_id:kelas.class_id,nama:kelas.classes?.name},{...periode,pjp:f.pjp.trim(),wali:f.wali.trim()});
        setMsg(unduh?'Tersimpan dan raport diunduh':'Tersimpan');
      }catch(x){setMsg(salah(x))}
    });
  }
  return <Modal judul={'Raport: '+s.full_name} tutup={tutup}>
    <p className="msg" role="alert">{msg}</p>
    {!d?(!msg&&<div className="tunggu"><span className="putar"/></div>):<form onSubmit={simpan}>
      <h3>Akhlak dan catatan</h3>
      <label>Akhlak<select name="akhlak" defaultValue={d.akhlak||''}><option value="">Belum diisi</option>{['A','B','C','D'].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Catatan<textarea name="catatan" rows="4" maxLength={500} defaultValue={d.catatan||''}/></label>
      <h3>Nama penanda tangan</h3>
      <label>PJP Kelompok<input name="pjp" defaultValue={pjp}/></label>
      <label>Wali Kelas<input name="wali" defaultValue={wali}/></label>
      <div className="kaki"><button className="btn garis" value="simpan">Simpan</button><button className="btn" value="unduh">Simpan dan unduh PDF</button></div>
    </form>}
  </Modal>;
}

function Isi({me}){
  const admin=me.role==='admin';
  const [list,setList]=useState(),[groups,setGroups]=useState([]),[staf,setStaf]=useState({kepsek:[],tugas:[]});
  const [gid,setGid]=useState(admin?'':me.group_id),[kid,setKid]=useState(''),[cari,setCari]=useState(''),[pilih,setPilih]=useState(),[msg,setMsg]=useState('');
  const [periode,setPeriode]=useState(awal);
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
  const y=new Date().getFullYear(), tahun=[y,y-1,y-2,y-3].map(a=>a+'/'+(a+1));
  return <><h1>Raport</h1><p className="msg" role="alert">{msg}</p>
    <section className="panel saring">
      {admin&&<select aria-label="Kelompok" value={gid} onChange={e=>{setGid(e.target.value);setKid('')}}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      <select aria-label="Kelas" value={kid} onChange={e=>setKid(e.target.value)}><option value="">Semua kelas</option>{kelas.map(([i,n])=><option key={i} value={i}>{n}</option>)}</select>
      <select aria-label="Tahun ajaran" value={periode.tahun} onChange={e=>setPeriode(p=>({...p,tahun:e.target.value}))}>{tahun.map(t=><option key={t} value={t}>TA {t}</option>)}</select>
      <select aria-label="Semester" value={periode.semester} onChange={e=>setPeriode(p=>({...p,semester:Number(e.target.value)}))}><option value={1}>Semester 1 (Ganjil)</option><option value={2}>Semester 2 (Genap)</option></select>
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/></section>
    {!list?<div className="tunggu"><span className="putar"/></div>:<section className="panel"><h2>Siswa ({tampil.length})</h2>
      {!tampil.length&&<p>Tidak ada data.</p>}
      <div className="daftar">{tampil.map(s=>{const k=kelasAktif(s);return <div className="baris" key={s.id}>
        <div className="info"><b>{s.full_name}</b><small>{s.groups?.name} | {k?.classes?.name||'Belum masuk kelas'}</small></div>
        <button className="btn garis" disabled={!k} onClick={()=>setPilih(s)}>Buka raport</button></div>})}</div></section>}
    {pilih&&<Isian s={pilih} periode={periode} tutup={()=>setPilih()}
      pjp={staf.kepsek.find(k=>k.group_id===pilih.group_id)?.full_name||''}
      wali={staf.tugas.find(t=>t.class_id===kelasAktif(pilih)?.class_id)?.profiles?.full_name||''}/>}
  </>;
}
export default function P(){return <Shell aktif="/raport">{me=><Isi me={me}/>}</Shell>}
