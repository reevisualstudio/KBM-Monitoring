'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import {tanya,beritahu} from '../konfirmasi';
import {tunggu} from '../loading-layar';
import {TINGKAT,STATUS,judulPengajian,unduhKegiatan,unduhBulanan} from '../pengajian-pdf';

// muda/i: usia 12 tahun ke atas, dihitung dari tanggal lahir
const usia=t=>{if(!t) return null; const l=new Date(t+'T00:00'), n=new Date(); return n.getFullYear()-l.getFullYear()-(n<new Date(n.getFullYear(),l.getMonth(),l.getDate())?1:0)};
const hariIni=()=>new Date().toLocaleDateString('en-CA');
const salah=e=>['42P01','PGRST205'].includes(e.code)?'Jalankan dulu file 009_pengajian.sql di Supabase':e.message;
async function semua(buat){
  let hasil=[];
  for(let i=0;;i+=1000){
    const {data,error}=await buat().range(i,i+999);
    if(error) throw error;
    hasil=hasil.concat(data); if(data.length<1000) return hasil;
  }
}
// status per kegiatan: {pengajian_id:{student_id:status}}
async function ambilHadir(ids){
  const h={}; if(!ids.length) return h;
  const data=await semua(()=>db().from('pengajian_hadir').select('pengajian_id,student_id,status').in('pengajian_id',ids).order('pengajian_id').order('student_id'));
  for(const x of data) (h[x.pengajian_id]??={})[x.student_id]=x.status;
  return h;
}

function Isi({me}){
  const admin=me.role==='admin';
  const [tab,setTab]=useState('absen'),[msg,setMsg]=useState(''),[siap,setSiap]=useState(false);
  const [groups,setGroups]=useState([]),[siswa,setSiswa]=useState([]),[anggota,setAnggota]=useState(new Set()),[list,setList]=useState([]);
  const [tingkat,setTingkat]=useState('kelompok'),[gid,setGid]=useState(admin?'':me.group_id),[tanggal,setTanggal]=useState(hariIni),[bulan,setBulan]=useState(()=>hariIni().slice(0,7));
  const [pop,setPop]=useState(),[isi,setIsi]=useState({}),[cari,setCari]=useState(''),[kat,setKat]=useState('muda');
  const namaKelompok=id=>groups.find(g=>g.id===id)?.name||'';

  async function muatDasar(){
    try{
      const [g,s,a]=await Promise.all([db().from('groups').select('id,name').order('name'),
        semua(()=>{let q=db().from('students').select('id,full_name,birth_date,group_id,groups(name)').order('full_name').order('id'); return admin?q:q.eq('group_id',me.group_id)}),
        semua(()=>db().from('pengajian_anggota').select('student_id').order('student_id'))]);
      setGroups(g.data||[]); setGid(v=>v||g.data?.[0]?.id||'');
      setSiswa(s.map(x=>({id:x.id,nama:x.full_name,umur:usia(x.birth_date),group_id:x.group_id,kelompok:x.groups?.name||'-'})));
      setAnggota(new Set(a.map(x=>x.student_id))); setSiap(true);
    }catch(e){setMsg(salah(e))}
  }
  async function muatList(){
    const [y,m]=bulan.split('-').map(Number);
    const r=await db().from('pengajian').select('id,tingkat,group_id,tanggal').gte('tanggal',bulan+'-01').lte('tanggal',bulan+'-'+new Date(y,m,0).getDate()).order('tanggal');
    if(r.error) setMsg(salah(r.error));
    setList(r.data||[]);
  }
  useEffect(()=>{if(me.role!=='guru') muatDasar()},[]);
  useEffect(()=>{if(me.role!=='guru'&&bulan) muatList()},[bulan]);
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;

  const peserta=k=>siswa.filter(s=>anggota.has(s.id)&&(k.tingkat!=='kelompok'||s.group_id===k.group_id));
  const lengkap=k=>({...k,kelompok:namaKelompok(k.group_id)});

  async function buka(k){
    await tunggu('Memuat…',async()=>{
      try{
        const h=(await ambilHadir([k.id]))[k.id]||{};
        // murid yang sudah tercatat tetap tampil walau sudah dikeluarkan dari daftar
        const murid=siswa.filter(s=>h[s.id]||peserta(k).some(p=>p.id===s.id)).sort((a,b)=>a.kelompok.localeCompare(b.kelompok)||a.nama.localeCompare(b.nama));
        setIsi(h); setCari(''); setMsg(''); setPop({...lengkap(k),murid});
      }catch(e){setMsg(salah(e))}
    });
  }
  async function mulai(e){
    e.preventDefault();
    const group_id=tingkat==='kelompok'?gid:null;
    let k;
    await tunggu('Menyiapkan…',async()=>{
      const cek=()=>{let q=db().from('pengajian').select('id,tingkat,group_id,tanggal').eq('tingkat',tingkat).eq('tanggal',tanggal); return (group_id?q.eq('group_id',group_id):q).maybeSingle()};
      let r=await cek();
      if(!r.error&&!r.data){
        r=await db().from('pengajian').insert({tingkat,group_id,tanggal}).select('id,tingkat,group_id,tanggal').single();
        if(r.error?.code==='23505') r=await cek();
      }
      if(r.error) return setMsg(salah(r.error));
      k=r.data; setBulan(tanggal.slice(0,7)); await muatList();
    });
    if(k) await buka(k);
  }
  async function simpan(e){
    e.preventDefault();
    const kosong=pop.murid.filter(m=>!isi[m.id]).length;
    if(kosong&&!await tanya(kosong+' murid belum diabsen dan akan dicatat Alpa. Lanjutkan?')) return;
    await tunggu('Menyimpan kehadiran…',async()=>{
      const {error}=await db().from('pengajian_hadir').upsert(pop.murid.map(m=>({pengajian_id:pop.id,student_id:m.id,status:isi[m.id]||'A'})),{onConflict:'pengajian_id,student_id'});
      if(error) return setMsg(salah(error));
      setPop(); setMsg('Kehadiran disimpan');
    });
  }
  async function hapus(k){
    if(!await tanya('Hapus '+judulPengajian(k.tingkat,namaKelompok(k.group_id))+' beserta seluruh absensinya?',{ya:'Ya, hapus',bahaya:true})) return;
    await tunggu('Menghapus…',async()=>{
      const {data,error}=await db().from('pengajian').delete().eq('id',k.id).select('id');
      setMsg(error?salah(error):data.length?'Pengajian dihapus':'Tidak bisa dihapus: tidak punya izin'); await muatList();
    });
  }
  // murid yang tercatat hadir/tidak, ditambah peserta di daftar
  const hadirDan=(kegiatan,hadir)=>siswa.filter(s=>kegiatan.some(k=>hadir[k.id]?.[s.id]||peserta(k).some(p=>p.id===s.id)));
  const unduhSatu=k=>tunggu('Membuat PDF…',async()=>{
    try{
      const h=(await ambilHadir([k.id]))[k.id]||{};
      const murid=hadirDan([k],{[k.id]:h});
      if(!murid.length) return beritahu('Belum ada murid. Tambahkan dulu di tab Daftar murid.');
      await unduhKegiatan(lengkap(k),murid,h);
    }catch(e){beritahu(salah(e))}
  });
  const unduhSebulan=()=>tunggu('Membuat PDF bulanan…',async()=>{
    try{
      const hadir=await ambilHadir(list.map(k=>k.id));
      const bagian=(judul,kegiatan)=>({judul,kegiatan,hadir,murid:hadirDan(kegiatan,hadir)});
      const kelompok=(admin?groups.filter(g=>!gid||g.id===gid):groups.filter(g=>g.id===me.group_id));
      await unduhBulanan(bulan,[
        ...kelompok.map(g=>bagian(judulPengajian('kelompok',g.name),list.filter(k=>k.group_id===g.id))),
        ...['desa','daerah'].map(t=>bagian(judulPengajian(t),list.filter(k=>k.tingkat===t)))]);
    }catch(e){beritahu(salah(e))}
  });
  async function daftar(ids,masuk){
    await tunggu(masuk?'Menambahkan murid…':'Mengeluarkan murid…',async()=>{
      const q=db().from('pengajian_anggota');
      const {error}=await(masuk?q.upsert(ids.map(student_id=>({student_id})),{onConflict:'student_id',ignoreDuplicates:true}):q.delete().in('student_id',ids));
      setMsg(error?salah(error):masuk?ids.length+' murid ditambahkan':'Murid dikeluarkan dari daftar'); await muatDasar();
    });
  }
  const cocok=s=>s.nama.toLowerCase().includes(cari.toLowerCase());
  const terdaftar=siswa.filter(s=>anggota.has(s.id)&&cocok(s));
  const calon=siswa.filter(s=>!anggota.has(s.id)&&cocok(s)&&(kat==='semua'||s.umur>=12));
  const baris=(s,tombol)=><div className="baris" key={s.id}><div className="info"><b>{s.nama}</b><small>{s.kelompok} | {s.umur==null?'Tanggal lahir belum diisi':s.umur+' tahun'}</small></div>{tombol}</div>;
  const pilihKelompok=admin&&<label>Kelompok<select value={gid} onChange={e=>setGid(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>;

  return <><h1>Desa &amp; Daerah</h1><p className="msg" role="status">{!pop&&msg}</p>
    <div className="tab">{[['absen','Absensi pengajian'],['murid','Daftar murid']].map(([k,t])=><button key={k} className={tab===k?'on':''} aria-pressed={tab===k} onClick={()=>{setTab(k);setCari('');setMsg('')}}>{t}</button>)}</div>
    {!siap&&!msg&&<div className="tunggu"><span className="putar"/></div>}
    {siap&&tab==='absen'&&<>
      <form className="panel" onSubmit={mulai}><h2>Isi kehadiran pengajian muda/i</h2>
        <label>Tingkat<select value={tingkat} onChange={e=>setTingkat(e.target.value)}>{Object.entries(TINGKAT).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        {tingkat==='kelompok'&&pilihKelompok}
        <label>Tanggal pengajian<input type="date" value={tanggal} onChange={e=>setTanggal(e.target.value)} required/></label>
        <button className="btn">Isi kehadiran</button></form>
      <section className="panel"><div className="judul"><h2>Riwayat pengajian</h2><button className="btn" disabled={!list.length} onClick={unduhSebulan}>Unduh PDF sebulan</button></div>
        <label>Bulan<input type="month" value={bulan} onChange={e=>e.target.value&&setBulan(e.target.value)}/></label>
        {!list.length&&<p>Belum ada pengajian pada bulan ini.</p>}
        <div className="daftar">{list.map(k=><div className="baris" key={k.id}><div className="info"><b>{judulPengajian(k.tingkat,namaKelompok(k.group_id))}</b><small>{new Date(k.tanggal+'T00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</small></div>
          <button className="btn garis" onClick={()=>buka(k)}>Kehadiran</button><button className="btn garis" onClick={()=>unduhSatu(k)}>Unduh PDF</button>
          {(admin||k.group_id)&&<button className="btn garis bahaya" onClick={()=>hapus(k)}>Hapus</button>}</div>)}</div></section></>}
    {siap&&tab==='murid'&&<>
      <section className="panel saring"><input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/></section>
      <section className="panel"><h2>Daftar murid pengajian ({terdaftar.length})</h2>
        {!terdaftar.length&&<p>Belum ada. Tambahkan dari daftar di bawah.</p>}
        <div className="daftar">{terdaftar.map(s=>baris(s,<button className="btn garis bahaya" onClick={()=>daftar([s.id],false)}>Keluarkan</button>))}</div></section>
      <section className="panel"><div className="judul"><h2>Tambah murid ({calon.length})</h2>
          <button className="btn" disabled={!calon.length} onClick={async()=>await tanya('Tambahkan '+calon.length+' murid ke daftar?')&&daftar(calon.map(s=>s.id),true)}>Tambah semua</button></div>
        <label>Tampilkan<select value={kat} onChange={e=>setKat(e.target.value)}><option value="muda">Usia 12 tahun ke atas</option><option value="semua">Semua umur</option></select></label>
        <div className="daftar">{calon.map(s=>baris(s,<button className="plus" aria-label={'Tambah '+s.nama} onClick={()=>daftar([s.id],true)}>+</button>))}</div></section></>}
    {pop&&<Modal judul={judulPengajian(pop.tingkat,pop.kelompok)} tutup={()=>setPop()}><form onSubmit={simpan}>
      <p className="msg" role="alert">{msg}</p>
      <p>{new Date(pop.tanggal+'T00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>
      {!pop.murid.length&&<p>Belum ada murid. Tambahkan dulu di tab Daftar murid.</p>}
      {pop.murid.length>0&&<><input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
        <button type="button" className="btn garis lebar" onClick={()=>setIsi(o=>({...o,...Object.fromEntries(pop.murid.filter(m=>!o[m.id]).map(m=>[m.id,'H']))}))}>Tandai yang kosong sebagai Hadir</button></>}
      <div>{pop.murid.filter(cocok).map(m=><div className="baris" key={m.id}><div className="info"><b>{m.nama}</b><small>{m.kelompok}</small></div>
        <select className="kecil" aria-label={'Kehadiran '+m.nama} value={isi[m.id]||''} onChange={e=>setIsi(o=>({...o,[m.id]:e.target.value}))}><option value="">Belum</option>{Object.entries(STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>)}</div>
      {pop.murid.length>0&&<div className="kaki"><button className="btn">Simpan</button></div>}</form></Modal>}
  </>;
}
export default function P(){return <Shell aktif="/pengajian">{me=><Isi me={me}/>}</Shell>}
