'use client';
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
    if(status==='rejected'&&!confirm('Tolak pendaftaran ini?')) return;
    try{await api({aksi:'putuskan',id,status});setMsg(status==='approved'?'Guru disetujui':'Guru ditolak');muat()}catch(x){setMsg(x.message)}
  }
  async function buat(e){
    e.preventDefault(); const form=e.target;
    try{await api(Object.fromEntries(new FormData(form)));form.reset();setMsg('Akun Kepala Sekolah dibuat')}catch(x){setMsg(x.message)}
  }
  return <><h1>Kelola akun</h1><p className="msg" role="status">{msg}</p>
    <section className="panel"><h2>Menunggu persetujuan</h2>
      {!d&&<p>Memuat…</p>}{d&&!d.antre.length&&<p>Belum ada pendaftar.</p>}
      {d?.antre.map(g=><div key={g.id}><p><b>{g.full_name}</b> ({g.username}), {g.groups?.name}, {g.phone}</p>
        <div className="dua"><button className="btn" onClick={()=>putuskan(g.id,'approved')}>Setujui</button>
        <button className="btn merah" onClick={()=>putuskan(g.id,'rejected')}>Tolak</button></div></div>)}</section>
    {d?.role==='admin'&&<form className="panel" onSubmit={buat}><h2>Buat akun Kepala Sekolah</h2>
      <input name="nama" placeholder="Nama lengkap" required/>
      <input name="username" placeholder="Username" required/>
      <input name="password" type="password" placeholder="Password (min. 8)" minLength={8} required/>
      <select name="group" required defaultValue=""><option value="" disabled>Pilih kelompok</option>
        {d.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
      <button className="btn">Buat akun</button></form>}
  </>
}
export default function K(){return <Shell aktif="/kelola">{()=><Isi/>}</Shell>}
