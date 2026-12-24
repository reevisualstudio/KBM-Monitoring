'use client';
import {tunggu} from './loading-layar';
import {useState} from 'react';
import {db} from './client';
export default function Login(){
  const [msg,setMsg]=useState('');
  async function submit(e){
    e.preventDefault(); setMsg(''); const data=Object.fromEntries(new FormData(e.target));
    await tunggu('Sedang masuk…',async()=>{
      try{
        const r=await fetch('/api/login',{method:'POST',body:JSON.stringify(data)});
        const j=await r.json();
        if(!r.ok) throw new Error(j.error);
        await db().auth.setSession(j); location.href='/dashboard';
        await new Promise(()=>{}); // tahan loading sampai halaman berpindah
      }catch(x){setMsg(x.message)}
    });
  }
  return <div className="auth"><form onSubmit={submit}><img src="/logo.png" alt="" width="64" height="64"/><h1>KBM Monitoring</h1><p>Desa Taman Buah</p>
    <input name="username" placeholder="Username" required/>
    <input name="password" type="password" placeholder="Password" required/>
    <button className="btn">Masuk</button><p className="msg" role="alert">{msg}</p>
    <a href="/daftar">Daftar akun</a></form></div>
}
