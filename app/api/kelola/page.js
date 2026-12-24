'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
const s={width:'100%',padding:12,marginBottom:10,boxSizing:'border-box'};
async function api(body){
  const {data:{session}}=await db().auth.getSession();
  const r=await fetch('/api/kelola',{method:body?'POST':'GET',cache:'no-store',
    headers:{Authorization:`Bearer ${session?.access_token}`},body:body&&JSON.stringify(body)});
  const j=await r.json(); if(!r.ok) throw new Error(j.error); return j;
}
export default function Kelola(){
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
  if(!d) return <p>{msg||'Memuat…'} <a href="/">Login</a></p>;
  return <div><h1>Kelola Akun</h1><p role="status">{msg}</p><a href="/dashboard">Kembali ke dashboard</a>
    <h2>Menunggu persetujuan</h2>{!d.antre.length&&<p>Belum ada pendaftar.</p>}
    {d.antre.map(g=><div key={g.id}><p><b>{g.full_name}</b> ({g.username}), {g.groups?.name}, {g.phone}</p>
      <button style={s} onClick={()=>putuskan(g.id,'approved')}>Setujui</button>
      <button style={s} onClick={()=>putuskan(g.id,'rejected')}>Tolak</button></div>)}
    {d.role==='admin'&&<form onSubmit={buat}><h2>Buat akun Kepala Sekolah</h2>
      <input name="nama" placeholder="Nama lengkap" required style={s}/>
      <input name="username" placeholder="Username" required style={s}/>
      <input name="password" type="password" placeholder="Password (min. 8)" minLength={8} required style={s}/>
      <select name="group" required defaultValue="" style={s}><option value="" disabled>Pilih kelompok</option>
        {d.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
      <button style={s}>Buat akun</button></form>}
  </div>
}
