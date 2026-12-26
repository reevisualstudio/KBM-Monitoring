'use client';
import {useEffect,useState} from 'react';
import {db,segarkan} from '../client';
import Modal from '../modal';
import {tanya} from '../konfirmasi';
import {tunggu} from '../loading-layar';

// daftar dan form materi ujian
export default function Materi({me,groups,kelas}){
  const admin=me.role==='admin';
  const [list,setList]=useState(),[gid,setGid]=useState(admin?'':me.group_id),[kl,setKl]=useState(''),[form,setForm]=useState(),[msg,setMsg]=useState('');
  async function muat(){
    segarkan();
    const r=await db().from('ujian_paket').select('id,nama,target,group_id,kelas,ujian_butir(urutan,nama)').order('id');
    if(r.error) setMsg(/group_id|kelas/.test(r.error.message)?'Jalankan dulu file 016_materi_ujian.sql di Supabase':r.error.message);
    setList(r.data||[]);
  }
  useEffect(()=>{muat()},[]);
  const namaKelas=[...new Set(kelas.filter(k=>!gid||k.group_id===gid).map(k=>k.name))].sort();
  const tampil=(list||[]).filter(p=>(!gid||!p.group_id||p.group_id===gid)&&(!kl||!p.kelas||p.kelas===kl));
  const bisaUbah=p=>admin||p.group_id===me.group_id;
  const buka=(p,salin)=>{setMsg(''); setForm({id:salin?null:p?.id??null,nama:p?p.nama+(salin?' (salinan)':''):'',target:p?.target||'',
    group_id:salin||!p?gid:p.group_id||'',kelas:p?.kelas||kl,butir:p?[...p.ujian_butir].sort((a,b)=>a.urutan-b.urutan).map(b=>b.nama).join('\n'):''})};
  async function simpan(e){
    e.preventDefault(); const f=Object.fromEntries(new FormData(e.target));
    const butir=f.butir.split('\n').map(x=>x.trim()).filter(Boolean);
    await tunggu('Menyimpan materi ujian…',async()=>{
      const {error}=await db().rpc('simpan_paket',{pid:form.id,pnama:f.nama,ptarget:f.target,pgroup:(admin?f.group:me.group_id)||null,pkelas:f.kelas,butir});
      if(error) return setMsg(error.code==='PGRST202'?'Jalankan dulu file 016_materi_ujian.sql di Supabase':error.message);
      setForm(); setMsg('Materi ujian disimpan'); await muat();
    });
  }
  async function hapus(p){
    if(!await tanya('Hapus paket '+p.nama+'?',{ya:'Ya, hapus',bahaya:true})) return;
    await tunggu('Menghapus…',async()=>{const {error}=await db().rpc('hapus_paket',{pid:p.id}); setMsg(error?error.message:'Paket dihapus'); await muat()});
  }
  const kelasForm=[...new Set([...kelas.filter(k=>!form?.group_id||k.group_id===form.group_id).map(k=>k.name),form?.kelas].filter(Boolean))].sort();
  return <><p className="msg" role="status">{!form&&msg}</p>
    <section className="panel saring">
      {admin&&<label>Kelompok<select value={gid} onChange={e=>{setGid(e.target.value);setKl('')}}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
      <label>Kelas<select value={kl} onChange={e=>setKl(e.target.value)}><option value="">Semua kelas</option>{namaKelas.map(k=><option key={k}>{k}</option>)}</select></label></section>
    <section className="panel"><div className="judul"><h2>Materi ujian ({tampil.length})</h2><button className="btn" onClick={()=>buka()}>Tambah materi</button></div>
      {!list&&<div className="tunggu"><span className="putar"/></div>}
      <div className="daftar">{tampil.map(p=><div className="baris" key={p.id}><div className="info"><b>{p.nama}</b>
        <small>{p.ujian_butir.length} materi | {groups.find(g=>g.id===p.group_id)?.name||(p.group_id?'Kelompok':'Semua kelompok')} | {p.kelas||'Semua kelas'}</small></div>
        {bisaUbah(p)&&<button className="btn garis" onClick={()=>buka(p)}>Ubah</button>}
        <button className="btn garis" onClick={()=>buka(p,true)}>Salin</button>
        {bisaUbah(p)&&<button className="btn garis bahaya" onClick={()=>hapus(p)}>Hapus</button>}</div>)}</div></section>
    {form&&<Modal judul={form.id?'Ubah materi ujian':'Tambah materi ujian'} tutup={()=>setForm()}><form onSubmit={simpan}><p className="msg" role="alert">{msg}</p>
      <label>Nama paket<input name="nama" defaultValue={form.nama} required/></label>
      {admin&&<label>Kelompok<select name="group" value={form.group_id} onChange={e=>setForm(o=>({...o,group_id:e.target.value}))}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
      <label>Tujuan kelas<select name="kelas" value={form.kelas} onChange={e=>setForm(o=>({...o,kelas:e.target.value}))}><option value="">Semua kelas</option>{kelasForm.map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Materi, satu baris satu materi<textarea name="butir" rows="10" defaultValue={form.butir} required placeholder={'Tadarus Al Quran Juz 1\nHafalan Surat: An-Nas\nHafalan Surat: Al-Falaq'}/></label>
      <p><small>Tulis "Judul: materi" untuk mengelompokkan kolom di PDF.</small></p>
      <label>Target materi makna (boleh kosong)<textarea name="target" rows="3" defaultValue={form.target}/></label>
      <div className="kaki"><button className="btn">Simpan</button></div></form></Modal>}
  </>;
}
