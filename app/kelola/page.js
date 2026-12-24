'use client';
import {tanya} from '../konfirmasi';
import {tunggu} from '../loading-layar';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
async function api(body){
  const {data:{session}}=await db().auth.getSession();
  const r=await fetch('/api/kelola',{method:body?'POST':'GET',cache:'no-store',
    headers:{Authorization:`Bearer ${session?.access_token}`},body:body&&JSON.stringify(body)});
  const j=await r.json(); if(!r.ok) throw new Error(j.error); return j;
}
function Isi(){
  const [d,setD]=useState(),[msg,setMsg]=useState('');
  const muat=()=>api().then(setD).catch(x=>setMsg(x.message));
  useEffect(()=>{muat()},[]);
  async function putuskan(id,status){
    if(status==='rejected'&&!await tanya('Tolak pendaftaran ini?')) return;
    await tunggu(status==='approved'?'Menyetujui akun…':'Menolak pendaftaran…',async()=>{
      try{await api({aksi:'putuskan',id,status});setMsg(status==='approved'?'Akun disetujui':'Akun ditolak');await muat();dispatchEvent(new Event('notif'))}catch(x){setMsg(x.message)}
    });
  }
  async function buat(e){
    e.preventDefault(); const form=e.target,data=Object.fromEntries(new FormData(form));
    await tunggu('Membuat akun…',async()=>{
      try{await api(data);form.reset();setMsg('Akun Kepala Sekolah dibuat')}catch(x){setMsg(x.message)}
    });
  }
  return <><h1>Kelola akun</h1><p className="msg" role="status">{msg}</p>
    <div className={d?.role==='admin'?'belah':''}>
      <section className="panel"><h2>Menunggu persetujuan{d&&` (${d.antre.length})`}</h2>
        {!d&&<p>Memuat…</p>}{d&&!d.antre.length&&<p>Belum ada pendaftar.</p>}
        <div className="daftar">{d?.antre.map(g=><div className="baris" key={g.id}>
          <div className="info"><b>{g.full_name}</b><small>{g.role==='kepsek'?'Kepala Sekolah':'Guru'} | {g.username} | {g.groups?.name} | {g.phone}</small></div>
          <div className="aksi"><button className="btn" onClick={()=>putuskan(g.id,'approved')}>Setujui</button>
          <button className="btn garis" onClick={()=>putuskan(g.id,'rejected')}>Tolak</button></div></div>)}</div></section>
      {d?.role==='admin'&&<form className="panel" onSubmit={buat}><h2>Buat akun Kepala Sekolah</h2>
        <input name="nama" placeholder="Nama lengkap" required/>
        <input name="username" placeholder="Username" required/>
        <input name="password" type="password" placeholder="Password (min. 8)" minLength={8} required/>
        <select name="group" required defaultValue=""><option value="" disabled>Pilih kelompok</option>
          {d.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <button className="btn">Buat akun</button></form>}
    </div></>
}
export default function K(){return <Shell aktif="/kelola">{()=><Isi/>}</Shell>}
