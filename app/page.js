'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {db} from './client';
export default function Login(){
  const [msg,setMsg]=useState(''),[p,setP]=useState(0),[masuk,setMasuk]=useState(false),[lihat,setLihat]=useState(false),router=useRouter();
  // layar pembuka singkat, hanya sekali setiap aplikasi dibuka
  useEffect(()=>{
    router.prefetch('/dashboard');
    if(sessionStorage.getItem('sudah_buka')) return setP(100);
    const w=setInterval(()=>setP(v=>{if(v>=95){clearInterval(w);sessionStorage.setItem('sudah_buka','1')} return Math.min(v+5,100)}),30); return()=>clearInterval(w)},[]);
  async function submit(e){
    e.preventDefault(); if(masuk) return;
    setMsg(''); setMasuk(true); const data=Object.fromEntries(new FormData(e.target));
    try{
      const r=await fetch('/api/login',{method:'POST',body:JSON.stringify(data)});
      const j=await r.json();
      if(!r.ok) throw new Error(j.error);
      const s=await db().auth.setSession(j); if(s.error) throw s.error;
      sessionStorage.setItem('baru_masuk','1'); router.replace('/dashboard'); // tombol tetap berputar sampai halaman berpindah
    }catch(x){setMsg(x.message); setMasuk(false)}
  }
  if(p<100) return <div className="pembuka"><div className="tengah"><img src="/logo.png" alt="" width="128" height="128"/><b>KBM Monitoring</b></div>
    <div className="muat"><div className="bar" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{width:p+'%'}}/></div><span>{p}%</span></div></div>;
  return <div className="auth"><form onSubmit={submit}><img src="/logo.png" alt="" width="64" height="64"/><h1>KBM Monitoring</h1><p>Desa Taman Buah</p>
    <input name="username" placeholder="Username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required/>
    <input name="password" type={lihat?'text':'password'} placeholder="Password" autoComplete="current-password" autoCapitalize="none" required/>
    <label className="lihat"><input type="checkbox" checked={lihat} onChange={e=>setLihat(e.target.checked)}/>Tampilkan password</label>
    <button className="btn lebar" disabled={masuk} aria-busy={masuk}>{masuk?<><span className="putar kecil"/>Masuk…</>:'Masuk'}</button><p className="msg" role="alert">{msg}</p>
    <a href="/daftar">Daftar akun</a></form></div>
}
