'use client';
import {useEffect,useState} from 'react';
import {db,segarkan} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import {tanya,beritahu} from '../konfirmasi';
import {tunggu} from '../loading-layar';
import Materi from './materi';
import {api} from '../akun';
import {unduhUjian,unduhDaftarPenguji,persenUjian,tglUjian} from '../ujian-pdf';

const ACUAN=['Tidak bisa','Kurang','Sedang','Baik','Sangat baik'];
const salah=e=>['42P01','PGRST202','PGRST205'].includes(e.code)?'Jalankan dulu file 015_ujian.sql di Supabase':e.message;
const cek=r=>{if(r.error) throw r.error; return r.data};
async function semua(buat){
  let hasil=[];
  for(let i=0;;i+=1000){const data=cek(await buat().range(i,i+999)); hasil=hasil.concat(data); if(data.length<1000) return hasil}
}
async function detail(u){
  segarkan();
  const [butir,murid,n,paket]=await Promise.all([
    db().from('ujian_butir').select('id,nama').eq('paket_id',u.paket_id).order('urutan').then(cek),
    db().rpc('ujian_murid',{u:u.id}).then(cek),
    semua(()=>db().from('ujian_nilai').select('student_id,butir_id,nilai').eq('ujian_id',u.id).order('student_id').order('butir_id')),
    db().from('ujian_paket').select('target').eq('id',u.paket_id).single().then(cek)]);
  const nilai={};
  for(const x of n) (nilai[x.student_id]??={})[x.butir_id]=x.nilai;
  return {u,butir,murid,nilai,target:paket.target};
}

// form nilai satu anak
function Nilai({d,m,tutup,selesai}){
  const [isi,setIsi]=useState(d.nilai[m.student_id]||{}),[msg,setMsg]=useState('');
  async function simpan(e){
    e.preventDefault(); const f=new FormData(e.target);
    const kosong=d.butir.filter(b=>isi[b.id]==null).length;
    if(kosong&&!await tanya(kosong+' materi belum dinilai dan dihitung 0 pada persentase. Simpan?')) return;
    await tunggu('Menyimpan nilai…',async()=>{
      try{
        const c=db(), kunci={ujian_id:d.u.id,student_id:m.student_id};
        const baris=d.butir.filter(b=>isi[b.id]!=null).map(b=>({...kunci,butir_id:b.id,nilai:isi[b.id]}));
        if(baris.length) cek(await c.from('ujian_nilai').upsert(baris,{onConflict:'ujian_id,student_id,butir_id'}));
        cek(await c.from('ujian_peserta').update({klasifikasi:f.get('klasifikasi').trim()||null,keterangan:f.get('keterangan').trim()||null}).eq('ujian_id',d.u.id).eq('student_id',m.student_id));
        await selesai(); tutup();
      }catch(x){setMsg(salah(x))}
    });
  }
  return <Modal judul={m.nama} tutup={tutup}><form onSubmit={simpan}><p className="msg" role="alert">{msg}</p>
    <p><b>Pencapaian: {persenUjian(isi,d.butir)}%</b></p>
    {d.butir.map((b,i)=><label key={b.id}>{i+1}. {b.nama}<select value={isi[b.id]??''} onChange={e=>setIsi(o=>({...o,[b.id]:e.target.value===''?undefined:Number(e.target.value)}))}>
      <option value="">Belum dinilai</option>{ACUAN.map((t,n)=><option key={n} value={n}>{n} - {t}</option>)}</select></label>)}
    <label>Klasifikasi kelas<input name="klasifikasi" maxLength={40} defaultValue={m.klasifikasi||''}/></label>
    <label>Keterangan<textarea name="keterangan" rows="2" maxLength={200} defaultValue={m.keterangan||''}/></label>
    {d.target&&<p style={{whiteSpace:'pre-wrap'}}><small>Target materi:{'\n'+d.target}</small></p>}
    <div className="kaki"><button className="btn">Simpan</button></div></form></Modal>;
}

function Isi({me}){
  const admin=me.role==='admin', penguji=me.role==='penguji';
  const kelola=admin||me.role==='kepsek'; // membuat jadwal, materi, dan akun penguji
  const [tab,setTab]=useState('jadwal'),[list,setList]=useState(),[msg,setMsg]=useState('');
  const [d,setD]=useState(),[murid,setMurid]=useState(),[cari,setCari]=useState('');
  const [paket,setPaket]=useState([]),[groups,setGroups]=useState([]),[kelas,setKelas]=useState([]),[akun,setAkun]=useState([]),[gid,setGid]=useState(admin?'':me.group_id),[kid,setKid]=useState(''),[saring,setSaring]=useState('');
  async function muat(){
    segarkan();
    const r=await db().rpc('ujian_daftar'); if(r.error) setMsg(salah(r.error)); setList(r.data||[]); return r.data||[];
  }
  async function muatAdmin(){
    const c=db();
    const [p,g,k,a]=await Promise.all([c.from('ujian_paket').select('*').order('id'),c.from('groups').select('id,name').order('name'),
      c.from('classes').select('id,name,group_id').order('name'),c.rpc('daftar_penguji')]);
    setPaket(p.data||[]); setGroups(g.data||[]); setKelas(k.data||[]); setAkun(a.data||[]);
  }
  useEffect(()=>{if(me.role==='guru') return; muat(); if(kelola) muatAdmin()},[]);
  if(me.role==='guru') return <p>Khusus Admin, Kepala Sekolah, dan Penguji.</p>;

  const buka=u=>tunggu('Memuat…',async()=>{try{setCari(''); setD(await detail(u))}catch(e){setMsg(salah(e))}});
  const segarDetail=async()=>{const baru=await muat(); setD(await detail(baru.find(x=>x.id===d.u.id)||d.u))};
  const unduh=u=>tunggu('Membuat PDF…',async()=>{try{const x=await detail(u); await unduhUjian(u,x.butir,x.murid,x.nilai,x.target)}catch(e){beritahu(salah(e))}});

  async function buat(e){
    e.preventDefault(); const form=e.target,f=Object.fromEntries(new FormData(form));
    await tunggu('Membuat jadwal…',async()=>{
      try{
        const c=db(), k=kelas.find(x=>x.id===f.kelas);
        const anggota=cek(await c.from('class_students').select('student_id').eq('class_id',k.id).is('end_date',null));
        if(!anggota.length) return setMsg('Kelas ini belum punya murid');
        const u=cek(await c.from('ujian').insert({paket_id:Number(f.paket),group_id:k.group_id,kelas:k.name,penguji_id:f.penguji,
          lokasi:f.lokasi.trim()||null,waktu:new Date(f.waktu).toISOString(),durasi:f.durasi?Number(f.durasi):null}).select('id').single());
        const p=await c.from('ujian_peserta').insert(anggota.map(a=>({ujian_id:u.id,student_id:a.student_id})));
        if(p.error){await c.from('ujian').delete().eq('id',u.id); throw p.error}
        form.reset(); setKid(''); setMsg('Jadwal ujian dibuat untuk '+anggota.length+' murid'); await muat();
      }catch(x){setMsg(salah(x))}
    });
  }
  async function hapus(u){
    if(!await tanya('Hapus ujian '+u.paket+' kelas '+u.kelas+' beserta semua nilainya?',{ya:'Ya, hapus',bahaya:true})) return;
    await tunggu('Menghapus…',async()=>{const {error}=await db().from('ujian').delete().eq('id',u.id); setMsg(error?salah(error):'Ujian dihapus'); await muat()});
  }
  async function buatAkun(e){
    e.preventDefault(); const form=e.target,f=Object.fromEntries(new FormData(form));
    await tunggu('Membuat akun penguji…',async()=>{
      try{await api({...f,peran:'penguji'}); form.reset(); setMsg('Akun penguji dibuat'); await muatAdmin()}catch(x){setMsg(x.message)}
    });
  }
  async function hapusAkun(a){
    if(!await tanya('Hapus akun penguji '+a.full_name+'?',{ya:'Ya, hapus',bahaya:true})) return;
    await tunggu('Menghapus akun…',async()=>{
      try{const j=await api({aksi:'hapus',id:a.id}); setMsg(j.nonaktif?'Akun dinonaktifkan, riwayat ujiannya tetap disimpan':'Akun dihapus'); segarkan(); await muatAdmin()}catch(x){setMsg(x.message)}
    });
  }
  const namaKelas=kelas.find(k=>k.id===kid)?.name;
  const paketCocok=paket.filter(p=>(!p.group_id||p.group_id===gid)&&(!p.kelas||p.kelas===namaKelas));
  const jadwal=(list||[]).filter(u=>!saring||u.kelompok===saring);
  const tampil=d?.murid.filter(m=>m.nama.toLowerCase().includes(cari.toLowerCase()))||[];
  const sudah=m=>d.butir.every(b=>d.nilai[m.student_id]?.[b.id]!=null);
  return <><h1>Ujian</h1><p className="msg" role="status">{!d&&msg}</p>
    {kelola&&<div className="tab">{[['jadwal','Jadwal ujian'],['materi','Materi ujian'],['akun','Akun penguji']].map(([k,t])=><button key={k} className={tab===k?'on':''} aria-pressed={tab===k} onClick={()=>{setTab(k);setMsg(''); if(k==='jadwal') muatAdmin()}}>{t}</button>)}</div>}
    {tab==='jadwal'&&<>
      {kelola&&<form className="panel" onSubmit={buat}><h2>Buat jadwal ujian</h2>
        {admin&&<label>Kelompok<select value={gid} onChange={e=>{setGid(e.target.value);setKid('')}} required><option value="" disabled>Pilih kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
        <label>Kelas<select name="kelas" value={kid} onChange={e=>setKid(e.target.value)} required><option value="" disabled>Pilih kelas</option>{kelas.filter(k=>k.group_id===gid).map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
        <label>Paket materi<select key={kid} name="paket" defaultValue="" required><option value="" disabled>Pilih paket</option>{paketCocok.map(p=><option key={p.id} value={p.id}>{p.nama}</option>)}</select></label>
        <label>Penguji<select name="penguji" defaultValue="" required><option value="" disabled>{akun.length?'Pilih penguji':'Buat dulu di tab Akun penguji'}</option>{akun.map(a=><option key={a.id} value={a.id}>{a.full_name}</option>)}</select></label>
        <label>Lokasi<input name="lokasi"/></label>
        <label>Waktu<input name="waktu" type="datetime-local" required/></label>
        <label>Durasi (menit)<input name="durasi" type="number" min="1" inputMode="numeric"/></label>
        <button className="btn">Buat jadwal</button></form>}
      <section className="panel"><div className="judul"><h2>{penguji?'Ujian yang Anda uji':'Daftar ujian'} ({list?.length||0})</h2>
          {!penguji&&<button className="btn" disabled={!list?.length} onClick={()=>tunggu('Membuat PDF…',()=>unduhDaftarPenguji(list))}>Unduh daftar penguji</button>}</div>
        {admin&&<label>Kelompok<select value={saring} onChange={e=>setSaring(e.target.value)}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.name}>{g.name}</option>)}</select></label>}
        {!list&&<div className="tunggu"><span className="putar"/></div>}{list&&!list.length&&<p>{penguji?'Belum ada jadwal ujian untuk Anda.':'Belum ada jadwal ujian.'}</p>}
        <div className="daftar">{jadwal.map(u=><div className="baris" key={u.id}><div className="info"><b>{u.paket} | {u.kelas}, {u.kelompok}</b>
          <small>{tglUjian(u.waktu)}{u.lokasi&&' | '+u.lokasi}{u.durasi&&' | '+u.durasi+' menit'}</small>
          <small>Penguji: {u.penguji} | Sudah diuji {u.sudah} dari {u.total}</small></div>
          <button className="btn garis" onClick={()=>buka(u)}>{me.role==='kepsek'?'Lihat':'Nilai'}</button>
          <button className="btn garis" onClick={()=>unduh(u)}>Unduh rekap kelas</button>
          {kelola&&<button className="btn garis bahaya" onClick={()=>hapus(u)}>Hapus</button>}</div>)}</div></section></>}
    {kelola&&tab==='materi'&&<Materi me={me} groups={groups} kelas={kelas}/>}
    {kelola&&tab==='akun'&&<>
      <form className="panel" onSubmit={buatAkun}><h2>Buat akun Penguji</h2>
        <input name="nama" placeholder="Nama lengkap" required/><input name="username" placeholder="Username" required/>
        <input name="password" type="password" placeholder="Password (min. 8)" minLength={8} required/><button className="btn">Buat akun</button></form>
      <section className="panel"><h2>Penguji ({akun.length})</h2><div className="daftar">{akun.map(a=><div className="baris" key={a.id}><div className="info"><b>{a.full_name}</b><small>{a.username}</small></div>
        {admin&&<button className="btn garis bahaya" onClick={()=>hapusAkun(a)}>Hapus</button>}</div>)}</div></section></>}
    {d&&<Modal judul={d.u.paket+' | '+d.u.kelas} tutup={()=>{setD();setMurid()}}>
      <p><small>{d.u.kelompok} | Sudah diuji {d.murid.filter(sudah).length} dari {d.murid.length}</small></p>
      <button type="button" className="btn lebar" style={{marginBottom:10}} onClick={()=>unduh(d.u)}>Unduh rekap kelas</button>
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
      {tampil.map(m=><div className="baris" key={m.student_id}><div className="info"><b>{m.nama}</b>
        <small>{d.nilai[m.student_id]?persenUjian(d.nilai[m.student_id],d.butir)+'%'+(sudah(m)?'':' (belum lengkap)'):'Belum diuji'}{m.klasifikasi&&' | '+m.klasifikasi}</small></div>
        {me.role!=='kepsek'&&<button className="btn garis" onClick={()=>setMurid(m)}>{d.nilai[m.student_id]?'Ubah':'Nilai'}</button>}</div>)}</Modal>}
    {d&&murid&&<Nilai d={d} m={murid} tutup={()=>setMurid()} selesai={segarDetail}/>}
  </>;
}
export default function P(){return <Shell aktif="/ujian">{me=><Isi me={me}/>}</Shell>}
