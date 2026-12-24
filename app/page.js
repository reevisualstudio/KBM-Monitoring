'use client';
import {useState} from 'react';
import {db} from './client';
export default function Login(){
  const [msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e){
    e.preventDefault(); setBusy(true); setMsg('');
    try{
      const r=await fetch('/api/login',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});
      const j=await r.json();
      if(!r.ok) throw new Error(j.error);
      await db().auth.setSession(j); location.href='/dashboard';
    }catch(x){setMsg(x.message);setBusy(false)}
  }
  return <div className="auth"><form onSubmit={submit}><h1>🎓 KBM Monitoring</h1><p>Desa Taman Buah</p>
    <input name="username" placeholder="Username" required/>
    <input name="password" type="password" placeholder="Password" required/>
    <button className="btn" disabled={busy}>{busy?'Memproses…':'Masuk'}</button><p className="msg" role="alert">{msg}</p>
    <a href="/daftar">Daftar sebagai Guru</a></form></div>
}
