'use client';
import {useEffect,useState} from 'react';
const s={width:'100%',padding:12,marginBottom:10,boxSizing:'border-box'};
export default function Daftar(){
  const [groups,setGroups]=useState([]),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{fetch('/api/daftar').then(r=>r.json()).then(j=>Array.isArray(j)?setGroups(j):setMsg(j.error)).catch(()=>setMsg('Gagal memuat kelompok'))},[]);
  async function submit(e){
    e.preventDefault(); setBusy(true); const form=e.target;
    try{
      const r=await fetch('/api/daftar',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      const j=await r.json();
      if(r.ok) form.reset();
      setMsg(r.ok?'Pendaftaran terkirim. Tunggu persetujuan.':j.error);
    }catch{setMsg('Gagal terhubung ke server')}
    setBusy(false);
  }
  return <form onSubmit={submit}><h1>Daftar Guru</h1>
    <input name="nama" placeholder="Nama lengkap" required style={s}/>
    <input name="username" placeholder="Username" required style={s}/>
    <input name="password" type="password" placeholder="Password (min. 8)" minLength={8} required style={s}/>
    <input name="ulang" type="password" placeholder="Ulangi password" required style={s}/>
    <input name="hp" type="tel" placeholder="Nomor HP" required style={s}/>
    <select name="group" required defaultValue="" style={s}><option value="" disabled>Pilih kelompok</option>
      {groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
    <button disabled={busy} style={s}>{busy?'Mengirim…':'Daftar'}</button>
    <p role="status">{msg}</p><a href="/">Kembali ke login</a></form>
}
