'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {db} from './client';
let simpan; // profil disimpan agar pindah menu langsung tampil
export default function Shell({aktif,children}){
  const [me,setMe]=useState(simpan),[msg,setMsg]=useState('Memuat…');
  useEffect(()=>{(async()=>{const c=db();const {data:{session}}=await c.auth.getSession();
    if(!session) return location.replace('/');
    const {data,error}=await c.from('profiles').select('id,full_name,username,phone,photo_path,role,group_id').eq('id',session.user.id).single();
    if(error) return setMsg('Gagal memuat profil: '+error.message);
    setMe(simpan=data)})()},[]);
  if(!me) return <p style={{padding:30}}>{msg}</p>;
  const menu=[['/dashboard','🏠 Ringkasan'],['/kelas','🏫 Kelas'],['/siswa','🧒 Siswa']];
  if(me.role!=='guru') menu.push(['/kelola','👥 Persetujuan']);
  if(me.role==='admin') menu.push(['/kelompok','📍 Kelompok']);
  menu.push(['/profil','🙂 Profil']);
  return <div className="shell"><nav className="side">
    <div className="brand">KBM <span>Monitoring</span></div>
    {menu.map(([h,t])=><Link key={h} href={h} className={aktif===h?'on':''}>{t}</Link>)}
    <button onClick={async()=>{simpan=null;await db().auth.signOut();location.replace('/')}}>🚪 Logout</button>
  </nav><main className="main">{children(me)}</main></div>
}
