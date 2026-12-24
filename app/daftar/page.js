'use client';
import {tunggu} from '../loading-layar';
import {useEffect,useState} from 'react';
export default function Daftar(){
  const [groups,setGroups]=useState([]),[msg,setMsg]=useState('');
  useEffect(()=>{fetch('/api/daftar').then(r=>r.json()).then(j=>Array.isArray(j)?setGroups(j):setMsg(j.error)).catch(()=>setMsg('Gagal memuat kelompok'))},[]);
  async function submit(e){
    e.preventDefault(); const form=e.target,data=Object.fromEntries(new FormData(form));
    await tunggu('Mengirim pendaftaran…',async()=>{try{
      const r=await fetch('/api/daftar',{method:'POST',body:JSON.stringify(data)});
      const j=await r.json();
      if(r.ok) form.reset();
      setMsg(r.ok?'Pendaftaran terkirim. Tunggu persetujuan.':j.error);
    }catch{setMsg('Gagal terhubung ke server')}});
  }
  return <div className="auth"><form onSubmit={submit}><h1>Daftar Guru</h1>
    <input name="nama" placeholder="Nama lengkap" required/>
    <input name="username" placeholder="Username" required/>
    <input name="password" type="password" placeholder="Password (min. 8)" minLength={8} required/>
    <input name="ulang" type="password" placeholder="Ulangi password" required/>
    <input name="hp" type="tel" placeholder="Nomor HP" required/>
    <select name="group" required defaultValue=""><option value="" disabled>Pilih kelompok</option>
      {groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
    <button className="btn">Daftar</button>
    <p className="msg" role="status">{msg}</p><a href="/">Kembali ke login</a></form></div>
}
