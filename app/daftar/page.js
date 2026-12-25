'use client';
import {tunggu} from '../loading-layar';
import {useEffect,useState} from 'react';
// ikon 2D: guru memegang buku, kepala sekolah memakai peci dan dasi
const IKON={
  guru:<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#e3f1ea"/><circle cx="32" cy="22" r="10" fill="#f2c29b"/>
    <path d="M22 21c0-13 20-13 20 0-6 0-9-3-11-5-2 3-5 5-9 5z" fill="#3b2a20"/><path d="M14 52c0-24 36-24 36 0-9 10-27 10-36 0z" fill="#1d6b4f"/>
    <path d="M19 41l13 4 13-4v13l-13 4-13-4z" fill="#ffd60a"/><path d="M32 45v13" stroke="#b58f00" strokeWidth="2"/></svg>,
  kepsek:<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#fdf3d0"/><circle cx="32" cy="24" r="10" fill="#f2c29b"/>
    <path d="M21 19l2-10c5-2 13-2 18 0l2 10c-7-2-15-2-22 0z" fill="#17211d"/><path d="M13 53c0-25 38-25 38 0-10 10-28 10-38 0z" fill="#24506e"/>
    <path d="M24 36l8 9 8-9-8-2z" fill="#fff"/><path d="M32 39l4 4-2 15h-4l-2-15z" fill="#d9a441"/></svg>};
export default function Daftar(){
  const [groups,setGroups]=useState([]),[msg,setMsg]=useState(''),[peran,setPeran]=useState('');
  useEffect(()=>{fetch('/api/daftar').then(r=>r.json()).then(j=>Array.isArray(j)?setGroups(j):setMsg(j.error)).catch(()=>setMsg('Gagal memuat kelompok'))},[]);
  async function submit(e){
    e.preventDefault(); const form=e.target,data={...Object.fromEntries(new FormData(form)),peran};
    await tunggu('Mengirim pendaftaran…',async()=>{try{
      const r=await fetch('/api/daftar',{method:'POST',body:JSON.stringify(data)});
      const j=await r.json();
      if(r.ok) form.reset();
      setMsg(r.ok?'Pendaftaran terkirim. Tunggu persetujuan.':j.error);
    }catch{setMsg('Gagal terhubung ke server')}});
  }
  if(!peran) return <div className="auth"><form onSubmit={e=>e.preventDefault()}><h1>Daftar akun</h1>
    <p>Daftar sebagai</p>
    <div className="peran">{[['kepsek','Kepala Sekolah'],['guru','Guru']].map(([k,t])=><button type="button" key={k} onClick={()=>setPeran(k)}>{IKON[k]}<b>{t}</b></button>)}</div>
    <p><a href="/">Kembali ke login</a></p></form></div>;
  return <div className="auth"><form onSubmit={submit}><h1>Daftar {peran==='kepsek'?'Kepala Sekolah':'Guru'}</h1>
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
