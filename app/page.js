'use client';
import {tunggu} from './loading-layar';
import {useEffect,useState} from 'react';
import {db} from './client';
export default function Login(){
  const [msg,setMsg]=useState(''),[p,setP]=useState(0);
  useEffect(()=>{const w=setInterval(()=>setP(v=>{if(v>=99) clearInterval(w); return Math.min(v+1,100)}),20); return()=>clearInterval(w)},[]);
  async function submit(e){
    e.preventDefault(); setMsg(''); const data=Object.fromEntries(new FormData(e.target));
    await tunggu('Sedang masuk…',async()=>{
      try{
        const r=await fetch('/api/login',{method:'POST',body:JSON.stringify(data)});
        const j=await r.json();
        if(!r.ok) throw new Error(j.error);
        await db().auth.setSession(j); sessionStorage.setItem('baru_masuk','1'); location.href='/dashboard';
        await new Promise(()=>{}); // tahan loading sampai halaman berpindah
      }catch(x){setMsg(x.message)}
    });
  }
  if(p<100) return <div className="pembuka"><div className="tengah"><img src="/logo.png" alt="" width="128" height="128"/><b>KBM Monitoring</b></div>
    <div className="muat"><div className="bar" role="progressbar" aria-valuenow={p} aria-valuemin="0" aria-valuemax="100"><i style={{width:p+'%'}}/></div><span>{p}%</span></div></div>;
  return <div className="auth"><form onSubmit={submit}><img src="/logo.png" alt="" width="64" height="64"/><h1>KBM Monitoring</h1><p>Desa Taman Buah</p>
    <input name="username" placeholder="Username" required/>
    <input name="password" type="password" placeholder="Password" required/>
    <button className="btn">Masuk</button><p className="msg" role="alert">{msg}</p>
    <a href="/daftar">Daftar akun</a></form></div>
}
