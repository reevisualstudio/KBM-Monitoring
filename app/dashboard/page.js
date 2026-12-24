'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
const title={admin:'Dashboard Admin Desa',kepsek:'Dashboard Kepala Sekolah',guru:'Dashboard Guru'};
export default function D(){
  const [p,setP]=useState();
  useEffect(()=>{(async()=>{const c=db();const {data:{user}}=await c.auth.getUser();
    if(!user) return location.replace('/');
    const {data}=await c.from('profiles').select('full_name,role').eq('id',user.id).single();setP(data)})()},[]);
  if(!p) return <p>Memuat…</p>;
  return <main><h1>{title[p.role]}</h1><p>Halo, {p.full_name}</p>
    <button onClick={async()=>{await db().auth.signOut();location.replace('/')}}>Logout</button></main>
}
