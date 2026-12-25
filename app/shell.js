'use client';
import {tunggu} from './loading-layar';
import {tanya} from './konfirmasi';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {db} from './client';
import Ikon from './ikon';
import {t as terjemah} from './bahasa';
let geser=0; // posisi geser menu bawah di HP
let simpan; // profil disimpan agar pindah menu langsung tampil
export default function Shell({aktif,children}){
  const [me,setMe]=useState(simpan),[msg,setMsg]=useState('Memuat…'),[notif,setNotif]=useState({}),[salam,setSalam]=useState('');
  useEffect(()=>{if(!me) return; document.documentElement.dataset.tema=me.tema;
    // angka kuning di menu: pendaftar menunggu persetujuan dan bantuan yang belum dijawab
    const hitung=async()=>{
      const baru={};
      if(me.role!=='guru'){
        let q=db().from('profiles').select('id').eq('status','pending');
        q=me.role==='kepsek'?q.eq('role','guru').eq('group_id',me.group_id):q.in('role',['guru','kepsek']);
        baru['/kelola']=(await q).data?.length||0;
      }
      if(me.role==='admin') baru['/bantuan']=(await db().from('bantuan').select('id').is('balasan',null)).data?.length||0;
      setNotif(baru);
    };
    hitung(); const ulang=setInterval(hitung,60000);
    addEventListener('notif',hitung); addEventListener('focus',hitung);
    return()=>{clearInterval(ulang);removeEventListener('notif',hitung);removeEventListener('focus',hitung)}},[me]);
  useEffect(()=>{if(!me||!sessionStorage.getItem('baru_masuk')) return; sessionStorage.removeItem('baru_masuk');
    setSalam('Login berhasil. Selamat datang, '+me.full_name)},[me]);
  useEffect(()=>{if(!salam) return; const w=setTimeout(()=>setSalam(''),3500); return()=>clearTimeout(w)},[salam]);
  useEffect(()=>{(async()=>{const c=db();const {data:{session}}=await c.auth.getSession();
    if(!session) return location.replace('/');
    const {data,error}=await c.from('profiles').select('id,full_name,username,phone,photo_path,role,group_id,bahasa,tema,sudah_atur').eq('id',session.user.id).single();
    if(error) return setMsg('Gagal memuat profil: '+error.message);
    setMe(simpan=data)})()},[]);
  const menuRef=useCallback(n=>{
    if(!n) return; n.scrollLeft=geser;
    const on=n.querySelector('a.on'); if(!on) return;
    if(on.offsetLeft<n.scrollLeft) n.scrollLeft=on.offsetLeft;
    else if(on.offsetLeft+on.offsetWidth>n.scrollLeft+n.clientWidth) n.scrollLeft=on.offsetLeft+on.offsetWidth-n.clientWidth;
  },[]);
  if(!me) return <div className="awal">{msg==='Memuat…'&&<span className="putar"/>}<p>{msg}</p></div>;
  const menu=[['/dashboard','home','Beranda'],['/kelas','folder','Kelas'],['/siswa','siswa','Siswa']];
  if(me.role!=='guru') menu.push(['/kelola','cek','Setujui']);
  if(me.role!=='guru') menu.push(['/guru','guru','Guru']);
  if(me.role!=='guru') menu.push(['/materi','buku','Materi']);
  if(me.role==='admin') menu.push(['/kelompok','peta','Kelompok']);
  if(me.role!=='kepsek') menu.push(['/kegiatan','tambah','Kegiatan']);
  if(me.role!=='kepsek') menu.push(['/kehadiran','kalender','Kehadiran']);
  if(me.role!=='guru') menu.push(['/rekap','kalender','Rekap']);
  if(me.role!=='guru') menu.push(['/raport','raport','Raport']);
  if(me.role!=='guru') menu.push(['/pengajian','masjid','Desa & Daerah']);
  if(me.role!=='guru') menu.push(['/qr','qr','QR Code']);
  if(me.role==='admin') menu.push(['/setelan','setelan','Setelan']);
  menu.push(['/bantuan','bantuan','Bantuan']);
  menu.push(['/profil','profil','Profil']);
  return <div className="shell"><nav className="side" ref={menuRef} onScroll={e=>{geser=e.currentTarget.scrollLeft}}>
    <div className="brand"><img src="/logo.png" alt="" width="30" height="30"/>KBM</div>
    {menu.map(([h,i,t])=><Link key={h} href={h} className={aktif===h?'on':''}><Ikon n={i}/>{terjemah(me.bahasa,t)}{notif[h]>0&&<em className="angka">{notif[h]}</em>}</Link>)}
    <button onClick={async()=>await tanya('Yakin ingin keluar?',{ya:'Ya, keluar'})&&tunggu('Keluar…',async()=>{simpan=null;await db().auth.signOut();location.replace('/');await new Promise(()=>{})})}><Ikon n="keluar"/>{terjemah(me.bahasa,'Keluar')}</button>
  </nav><main className="main"><div className="logo-atas"><img src="/logo.png" alt="" width="28" height="28"/>KBM Monitoring</div><div className="isi">{children(me)}</div></main>{salam&&<div className="salam" role="status">{salam}</div>}</div>
}
