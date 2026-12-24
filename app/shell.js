'use client';
import {tunggu} from './loading-layar';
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
  if(!me) return <div className="awal">{msg==='Memuat…'&&<span className="putar"/>}<p>{msg}</p></div>;
  const menu=[['/dashboard','home','Beranda'],['/kelas','folder','Kelas'],['/siswa','siswa','Siswa']];
  if(me.role!=='guru') menu.push(['/kelola','cek','Setujui']);
  if(me.role!=='guru') menu.push(['/guru','guru','Guru']);
  if(me.role==='kepsek') menu.push(['/materi','buku','Materi']);
  if(me.role==='admin') menu.push(['/kelompok','peta','Kelompok']);
  if(me.role==='guru') menu.push(['/kegiatan','tambah','Kegiatan']);
  menu.push(me.role==='guru'?['/kehadiran','kalender','Kehadiran']:['/rekap','kalender','Rekap']);
  if(me.role!=='guru') menu.push(['/qr','qr','QR Code']);
  menu.push(['/profil','profil','Profil']);
  return <div className="shell"><nav className="side">
    <div className="brand"><img src="/logo.png" alt="" width="30" height="30"/>KBM</div>
    {menu.map(([h,i,t])=><Link key={h} href={h} className={aktif===h?'on':''}><Ikon n={i}/>{t}</Link>)}
    <button onClick={()=>tunggu('Keluar…',async()=>{simpan=null;await db().auth.signOut();location.replace('/');await new Promise(()=>{})})}><Ikon n="keluar"/>Keluar</button>
  </nav><main className="main"><div className="logo-atas"><img src="/logo.png" alt="" width="28" height="28"/>KBM Monitoring</div><div className="isi">{children(me)}</div></main></div>
}
