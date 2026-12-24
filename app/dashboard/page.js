'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
const title={admin:'Dashboard Admin Desa',kepsek:'Dashboard Kepala Sekolah',guru:'Dashboard Guru'};
const s={display:'block',width:'100%',padding:12,marginBottom:10,boxSizing:'border-box'};
export default function D(){
  const [p,setP]=useState(),[msg,setMsg]=useState('Memuat…');
  useEffect(()=>{(async()=>{const c=db();const {data:{user}}=await c.auth.getUser();
    if(!user) return location.replace('/');
    const {data,error}=await c.from('profiles').select('full_name,role').eq('id',user.id).single();
    error?setMsg('Gagal memuat profil: '+error.message):setP(data)})()},[]);
  if(!p) return <p>{msg}</p>;
  return <main><h1>{title[p.role]}</h1><p>Halo, {p.full_name}</p>
    {p.role!=='guru'&&<a href="/kelola" style={{...s,border:'1px solid #888',textAlign:'center'}}>Kelola akun dan persetujuan</a>}
    <button style={s} onClick={async()=>{await db().auth.signOut();location.replace('/')}}>Logout</button></main>
}
