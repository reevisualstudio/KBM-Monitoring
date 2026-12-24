'use client';
import {useEffect,useState} from 'react';
import {db} from './client';
export default function Shell({aktif,children}){
  const [me,setMe]=useState(),[msg,setMsg]=useState('Memuat…');
  useEffect(()=>{(async()=>{const c=db();const {data:{user}}=await c.auth.getUser();
    if(!user) return location.replace('/');
    const {data,error}=await c.from('profiles').select('id,full_name,username,phone,photo_path,role,group_id').eq('id',user.id).single();
    error?setMsg('Gagal memuat profil: '+error.message):setMe(data)})()},[]);
  if(!me) return <p style={{padding:30}}>{msg}</p>;
  const menu=[['/dashboard','🏠 Ringkasan']];
  menu.push(['/kelas','🏫 Kelas'],['/siswa','🧒 Siswa']);
  if(me.role!=='guru') menu.push(['/kelola','👥 Persetujuan']);
  if(me.role==='admin') menu.push(['/kelompok','📍 Kelompok']);
  menu.push(['/profil','🙂 Profil']);
  return <div className="shell"><nav className="side">
    <div className="brand">KBM <span>Monitoring</span></div>
    {menu.map(([h,t])=><a key={h} href={h} className={aktif===h?'on':''}>{t}</a>)}
    <button onClick={async()=>{await db().auth.signOut();location.replace('/')}}>🚪 Logout</button>
  </nav><main className="main">{children(me)}</main></div>
}
