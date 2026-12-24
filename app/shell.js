'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {db} from './client';
import Ikon from './ikon';
let simpan; // profil disimpan agar pindah menu langsung tampil
export default function Shell({aktif,children}){
  const [me,setMe]=useState(simpan),[msg,setMsg]=useState('Memuat…');
  useEffect(()=>{(async()=>{const c=db();const {data:{session}}=await c.auth.getSession();
    if(!session) return location.replace('/');
    const {data,error}=await c.from('profiles').select('id,full_name,username,phone,photo_path,role,group_id').eq('id',session.user.id).single();
    if(error) return setMsg('Gagal memuat profil: '+error.message);
    setMe(simpan=data)})()},[]);
  if(!me) return <p style={{padding:30}}>{msg}</p>;
  const menu=[['/dashboard','home','Beranda'],['/kelas','folder','Kelas'],['/siswa','siswa','Siswa']];
  if(me.role!=='guru') menu.push(['/kelola','cek','Setujui']);
  if(me.role==='admin') menu.push(['/kelompok','peta','Kelompok']);
  menu.push(['/profil','profil','Profil']);
  return <div className="shell"><nav className="side">
    <div className="brand">KBM</div>
    {menu.map(([h,i,t])=><Link key={h} href={h} className={aktif===h?'on':''}><Ikon n={i}/>{t}</Link>)}
    <button onClick={async()=>{simpan=null;await db().auth.signOut();location.replace('/')}}><Ikon n="keluar"/>Keluar</button>
  </nav><main className="main"><div className="isi">{children(me)}</div></main></div>
}
