'use client';
import {tanya} from '../konfirmasi';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import Ikon from '../ikon';
import {tunggu} from '../loading-layar';
import {kelasAktif,pesanSiswa,hapusSiswa,ProfilSiswa,FormSiswa} from '../profil-siswa';

function Cincin({persen}){
  return <svg className="cincin" viewBox="0 0 44 44" role="img" aria-label={persen+'%'}>
    <circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray={`${persen} 100`} style={{opacity:persen?1:0}}/>
    <text x="22" y="26" textAnchor="middle">{persen}%</text></svg>;
}
const KOSONG={kelas:[],siswa:[],guru:[],tugas:[]};
function Isi({me}){
  const atur=me.role!=='guru';
  const [groups,setGroups]=useState([]),[gid,setGid]=useState(me.group_id||''),[d,setD]=useState(),[kid,setKid]=useState('');
  const [msg,setMsg]=useState(''),[modal,setModal]=useState(''),[cari,setCari]=useState(''),[tandai,setTandai]=useState([]),[profil,setProfil]=useState(),[detail,setDetail]=useState(false);
  useEffect(()=>{db().from('groups').select('id,name').order('name').then(r=>{setGroups(r.data||[]);setGid(g=>g||r.data?.[0]?.id||'')})},[]);

  async function muat(){
    if(!gid) return; const c=db();
    const [k,s,g]=await Promise.all([
      c.from('classes').select('id,name').eq('group_id',gid).order('name'),
      c.from('students').select('id,full_name,gender,birth_date,category,father_name,mother_name,group_id,groups(name),class_students(class_id,end_date,classes(name))').eq('group_id',gid).order('full_name'),
      c.from('profiles').select('id,full_name').eq('group_id',gid).eq('role','guru').eq('status','approved')]);
    const t=await c.from('teacher_classes').select('id,teacher_id,class_id').in('class_id',(k.data||[]).map(x=>x.id));
    const err=k.error||s.error||g.error||t.error; if(err) setMsg(err.message);
    let kelas=k.data||[];
    if(!atur) kelas=kelas.filter(x=>(t.data||[]).some(y=>y.class_id===x.id&&y.teacher_id===me.id));
    setD({kelas,siswa:s.data||[],guru:g.data||[],tugas:t.data||[]});
    setKid(v=>kelas.some(x=>x.id===v)?v:kelas[0]?.id||'');
  }
  useEffect(()=>{setD();setDetail(false);setTandai([]);muat()},[gid]);

  const {kelas,siswa,guru,tugas}=d||KOSONG;
  const isiKelas=id=>siswa.filter(s=>kelasAktif(s)?.class_id===id);
  const anggota=isiKelas(kid), bebas=siswa.filter(s=>!kelasAktif(s));
  const persen=n=>siswa.length?Math.round(n/siswa.length*100):0;
  const dipilih=kelas.find(k=>k.id===kid);
  const tugasKelas=tugas.filter(t=>t.class_id===kid);
  const hasil=(error,ok)=>setMsg(error?(error.code==='23505'?'Sudah terdaftar (nama kelas sama, atau siswa sudah punya kelas)':error.code==='23503'?'Tidak bisa dihapus: kelas sudah punya riwayat':pesanSiswa(error)):ok);
  const jalankan=(teks,query,ok,lalu)=>tunggu(teks,async()=>{const {error}=await query();hasil(error,ok);await muat();if(!error) lalu?.()});
  const buka=j=>{setMsg('');setCari('');setModal(j)}, tutup=()=>setModal('');
  const nama=e=>{e.preventDefault();return new FormData(e.target).get('nama').trim()};

  const buatKelas=e=>{const name=nama(e);jalankan('Membuat kelas…',()=>db().from('classes').insert({group_id:gid,name}),'Kelas dibuat',tutup)};
  const ubahKelas=e=>{const name=nama(e);jalankan('Menyimpan…',()=>db().from('classes').update({name}).eq('id',kid),'Disimpan',tutup)};
  const hapusKelas=async()=>await tanya('Hapus kelas '+dipilih.name+'?',{ya:'Ya, hapus',bahaya:true})&&jalankan('Menghapus kelas…',()=>db().from('classes').delete().eq('id',kid),'Kelas dihapus',()=>setDetail(false));
  const masukkan=student_id=>jalankan('Menambahkan murid…',()=>db().from('class_students').insert({group_id:gid,class_id:kid,student_id}),'Murid ditambahkan');
  const keluarkan=async s=>await tanya('Keluarkan '+s.full_name+' dari kelas? Datanya tetap tersimpan.')&&jalankan('Mengeluarkan murid…',
    ()=>db().from('class_students').update({end_date:new Date().toISOString().slice(0,10)}).eq('student_id',s.id).is('end_date',null),'Murid dikeluarkan',()=>setTandai(v=>v.filter(x=>x!==s.id)));
  const pindah=tujuan=>jalankan('Memindahkan murid…',()=>db().rpc('pindah_siswa',{ids:tandai,tujuan}),tandai.length+' murid dipindahkan',()=>{setTandai([]);tutup()});
  const hapusMurid=async s=>{const p=await hapusSiswa(s);if(p){setMsg(p);setProfil();setTandai(v=>v.filter(x=>x!==s.id));await muat()}};

  const cocok=x=>x.full_name.toLowerCase().includes(cari.toLowerCase());
  const murid=siswa.find(s=>s.id===profil?.id);
  const plus=(j,label)=><button className="plus" onClick={()=>buka(j)} aria-label={label} title={label}>+</button>;
  const ikon=(n,label,aksi,bahaya)=><button className={'ikon-btn'+(bahaya?' bahaya':'')} onClick={aksi} aria-label={label} title={label}><Ikon n={n} s={17}/></button>;

  return <><div className="judul"><h1>Kelas</h1><div className="aksi">
      {me.role==='admin'&&<select className="kecil" aria-label="Kelompok" value={gid} onChange={e=>setGid(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      {atur&&plus('kelas','Tambah kelas')}</div></div>
    <p className="msg" role="status">{!modal&&msg}</p>
    {!d&&<div className="tunggu"><span className="putar"/></div>}
    {d&&!kelas.length&&<p>{atur?'Belum ada kelas. Tekan + untuk membuat.':'Anda belum ditugaskan ke kelas. Hubungi Kepala Sekolah.'}</p>}
    <div className="deret">{kelas.map(k=>{const n=isiKelas(k.id).length;
      return <button key={k.id} className="kelas" aria-haspopup="dialog" onClick={()=>{setMsg('');setKid(k.id);setTandai([]);setDetail(true)}}>
        {atur&&<Cincin persen={persen(n)}/>}<span><b>{k.name}</b><small>{n} murid</small></span></button>})}</div>
    {atur&&kelas.length>0&&<p className="ket">Persentase dari {siswa.length} murid di kelompok. Belum punya kelas: {bebas.length}.</p>}

    {detail&&dipilih&&!modal&&!profil&&<Modal judul={dipilih.name} tutup={()=>{setDetail(false);setTandai([])}}><div className="detail-kelas">
      <dl>{[['Nama kelas',dipilih.name],['Jumlah murid',anggota.length+' murid'],['Guru',tugasKelas.map(t=>guru.find(g=>g.id===t.teacher_id)?.full_name).filter(Boolean).join(', ')||'Belum ada guru']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="msg" role="status">{msg}</p>
      {atur&&<section className="panel"><div className="judul"><h2>Guru ({tugasKelas.length})</h2>{plus('guru','Tambah guru')}</div>
        {!tugasKelas.length&&<p>Belum ada guru.</p>}
        <div className="daftar">{tugasKelas.map(t=><div className="baris" key={t.id}><div className="info"><b>{guru.find(g=>g.id===t.teacher_id)?.full_name}</b></div>
          {ikon('keluar','Lepas guru',async()=>await tanya('Lepas guru dari kelas?')&&jalankan('Melepas guru…',()=>db().from('teacher_classes').delete().eq('id',t.id),'Guru dilepas'))}</div>)}</div></section>}
      <section className="panel"><div className="judul"><h2>{dipilih.name} ({anggota.length})</h2>{atur&&<div className="aksi">
          {tandai.length>0&&<button className="btn" onClick={()=>buka('pindah')}>Pindah kelas ({tandai.length})</button>}
          {ikon('edit','Ubah nama kelas',()=>buka('nama'))}{ikon('sampah','Hapus kelas',hapusKelas,true)}{plus('murid','Tambah murid')}</div>}</div>
        {!anggota.length&&<p>Belum ada murid di kelas ini.</p>}
        {atur&&anggota.length>1&&<label className="semua"><input type="checkbox" checked={tandai.length===anggota.length} onChange={e=>setTandai(e.target.checked?anggota.map(s=>s.id):[])}/>Pilih semua</label>}
        <div className="daftar">{anggota.map(s=><div className="baris" key={s.id}>
          {atur&&<input type="checkbox" aria-label={'Pilih '+s.full_name} checked={tandai.includes(s.id)} onChange={e=>setTandai(v=>e.target.checked?[...v,s.id]:v.filter(x=>x!==s.id))}/>}
          <button className="nama" onClick={()=>setProfil({id:s.id})}><i className="avatar"><Ikon n="profil" s={20}/></i><span className="info"><b>{s.full_name}</b><small>{s.category}</small></span></button>
          {atur&&<div className="aksi">{ikon('keluar','Keluarkan dari kelas',()=>keluarkan(s))}{ikon('sampah','Hapus murid',()=>hapusMurid(s),true)}</div>}</div>)}</div>
      </section></div></Modal>}

    {(modal==='kelas'||modal==='nama')&&<Modal judul={modal==='kelas'?'Tambah kelas':'Ubah nama kelas'} tutup={tutup}>
      <form onSubmit={modal==='kelas'?buatKelas:ubahKelas}><p className="msg" role="alert">{msg}</p>
        <input name="nama" placeholder="Nama kelas" defaultValue={modal==='nama'?dipilih.name:''} required autoFocus/><div className="kaki"><button className="btn">Simpan</button></div></form></Modal>}
    {modal==='guru'&&<Modal judul="Tambah guru" tutup={tutup}><p className="msg" role="status">{msg}</p>
      <div className="daftar">{guru.filter(g=>!tugasKelas.some(t=>t.teacher_id===g.id)).map(g=><div className="baris" key={g.id}><div className="info"><b>{g.full_name}</b></div>
        <button className="plus" aria-label={'Tambah '+g.full_name} onClick={()=>jalankan('Menugaskan guru…',()=>db().from('teacher_classes').insert({class_id:kid,teacher_id:g.id}),'Guru ditugaskan')}>+</button></div>)}</div>
      {!guru.some(g=>!tugasKelas.some(t=>t.teacher_id===g.id))&&<p>Tidak ada guru lain yang tersedia.</p>}</Modal>}
    {modal==='murid'&&<Modal judul="Tambah murid" tutup={tutup}><p className="msg" role="status">{msg}</p>
      <button className="btn lebar" onClick={()=>buka('baru')}>Daftarkan murid baru</button>
      <h3>Atau pilih murid yang belum punya kelas</h3>
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
      {!bebas.filter(cocok).length&&<p>Tidak ada murid tanpa kelas.</p>}
      <div className="daftar">{bebas.filter(cocok).map(s=><div className="baris" key={s.id}><div className="info"><b>{s.full_name}</b><small>{s.category}</small></div>
        <button className="plus" aria-label={'Tambah '+s.full_name} onClick={()=>masukkan(s.id)}>+</button></div>)}</div></Modal>}
    {modal==='baru'&&<FormSiswa me={me} groups={groups} kelompok={gid} tutup={tutup} selesai={async student_id=>{
      const {error}=await db().from('class_students').insert({group_id:gid,class_id:kid,student_id});
      hasil(error,'Murid baru ditambahkan'); await muat();}}/>}
    {modal==='pindah'&&<Modal judul={`Pindahkan ${tandai.length} murid`} tutup={tutup}><p className="msg" role="alert">{msg}</p>
      {kelas.length<2&&<p>Buat kelas tujuan terlebih dahulu.</p>}
      <div className="daftar">{kelas.filter(k=>k.id!==kid).map(k=><div className="baris" key={k.id}><div className="info"><b>{k.name}</b><small>{isiKelas(k.id).length} murid</small></div>
        <button className="btn garis" onClick={()=>pindah(k.id)}>Pindah ke sini</button></div>)}</div></Modal>}

    {murid&&!profil.ubah&&<ProfilSiswa siswa={murid} atur={atur} tutup={()=>setProfil()} ubah={()=>setProfil({id:murid.id,ubah:true})} hapus={()=>hapusMurid(murid)}/>}
    {murid&&profil.ubah&&<FormSiswa siswa={murid} me={me} groups={groups} tutup={()=>setProfil()} selesai={muat}/>}
  </>
}
export default function P(){return <Shell aktif="/kelas">{me=><Isi me={me}/>}</Shell>}
