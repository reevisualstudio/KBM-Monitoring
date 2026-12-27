'use client';
import {tunggu} from './loading-layar';
import {tanya} from './konfirmasi';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {db} from './client';
import Ikon from './ikon';
import Modal from './modal';
import {t as terjemah} from './bahasa';
let simpan, fotoSimpan; // foto disimpan agar tidak dimuat ulang tiap pindah halaman // profil disimpan agar pindah menu langsung tampil
export default function Shell({aktif,children}){
  const [me,setMe]=useState(simpan),[msg,setMsg]=useState('Memuat…'),[notif,setNotif]=useState({}),[salam,setSalam]=useState(''),[lain,setLain]=useState(false),[foto,setFoto]=useState(fotoSimpan?.url);
  useEffect(()=>{if(!me?.photo_path) return;
    if(fotoSimpan?.path===me.photo_path&&Date.now()-fotoSimpan.waktu<50*60000) return setFoto(fotoSimpan.url);
    db().storage.from('foto').createSignedUrl(me.photo_path,3600).then(r=>{const url=r.data?.signedUrl; if(url){fotoSimpan={path:me.photo_path,url,waktu:Date.now()}; setFoto(url)}})},[me?.photo_path]);
  useEffect(()=>{if(!me) return; document.documentElement.dataset.tema=me.tema;
    // angka kuning di menu: pendaftar menunggu persetujuan dan bantuan yang belum dijawab
    const hitung=async()=>{
      const baru={};
      if(me.role==='admin'||me.role==='kepsek'){
        let q=db().from('profiles').select('id').eq('status','pending');
        q=me.role==='kepsek'?q.eq('role','guru').eq('group_id',me.group_id):q.in('role',['guru','kepsek']);
        baru['/kelola']=(await q).data?.length||0;
      }
      if(me.owner) baru['/bantuan']=(await db().from('bantuan').select('id').is('balasan',null)).data?.length||0;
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
    const {data,error}=await c.from('profiles').select('*').eq('id',session.user.id).single();
    if(error) return setMsg('Gagal memuat profil: '+error.message);
    setMe(simpan=data)})()},[]);
  if(!me) return <div className="awal">{msg==='Memuat…'&&<span className="putar"/>}<p>{msg}</p></div>;
  const menu=[['/dashboard','home','Beranda'],['/kelas','folder','Kelas'],['/siswa','siswa','Siswa']];
  if(me.role!=='guru') menu.push(['/kelola','cek','Setujui']);
  if(me.role!=='guru') menu.push(['/guru','guru',me.role==='admin'?'Akun':'Guru']);
  if(me.role!=='guru') menu.push(['/materi','buku','Materi']);
  if(me.role==='admin') menu.push(['/kelompok','peta','Kelompok']);
  if(me.role!=='kepsek') menu.push(['/kegiatan','tambah','Kegiatan']);
  if(me.role!=='kepsek') menu.push(['/kehadiran','kalender','Kehadiran']);
  if(me.role!=='guru') menu.push(['/rekap','kalender','Rekap']);
  if(me.role!=='guru') menu.push(['/raport','raport','Raport']);
  if(me.role!=='guru') menu.push(['/pengajian','masjid','Desa & Daerah']);
  if(me.role!=='guru') menu.push(['/qr','qr','QR Code']);
  if(me.owner) menu.push(['/setelan','setelan','Setelan']);
  menu.push(['/bantuan','bantuan','Bantuan']);
  menu.push(['/profil','profil','Profil']);
  if(me.role==='admin'||me.role==='kepsek') menu.splice(menu.findIndex(m=>m[0]==='/raport')+1,0,['/ujian','ujian','Ujian']);
  if(me.role==='admin'||me.role==='kepsek') menu.splice(menu.findIndex(m=>m[0]==='/raport')+1,0,['/riwayat','riwayat','Riwayat Nilai']);
  // akun penguji hanya punya Ujian, Bantuan, dan Profil
  const penguji=me.role==='penguji';
  if(penguji){menu.splice(0,menu.length,['/ujian','ujian','Ujian'],['/bantuan','bantuan','Bantuan'],['/profil','profil','Profil']);
    if(!menu.some(m=>m[0]===aktif)){location.replace('/ujian'); return <div className="awal"><span className="putar"/></div>}}
  const keluar=async()=>await tanya('Yakin ingin keluar?',{ya:'Ya, keluar'})&&tunggu('Keluar…',async()=>{simpan=null;fotoSimpan=null;await db().auth.signOut();location.replace('/');await new Promise(()=>{})});
  const tautan=([h,i,t],teks=terjemah(me.bahasa,t))=><Link key={h} href={h} className={aktif===h?'on':''} onClick={()=>setLain(false)}><Ikon n={i}/><span>{teks}</span>{notif[h]>0&&<em className="angka">{notif[h]}</em>}</Link>;
  // menu HP: 5 tombol. Kepala Sekolah tidak mengisi kegiatan, guru tidak punya menu Materi
  const cari=h=>menu.find(m=>m[0]===h);
  const tengah=cari('/kegiatan')||cari('/rekap'), empat=cari('/materi')||cari('/siswa');
  const utama=[cari('/dashboard'),cari('/kelas'),tengah,empat];
  const sisa=menu.filter(m=>!utama.includes(m)), angkaSisa=sisa.reduce((n,m)=>n+(notif[m[0]]||0),0);
  return <div className="shell"><nav className="side">
    <div className="brand"><img src="/logo.png" alt="" width="30" height="30"/>KBM</div>
    {menu.filter(m=>m[0]!=='/profil').map(m=>tautan(m))}
    <div className="kaki-side">
      <Link href="/profil" className={'foto-menu'+(aktif==='/profil'?' on':'')} aria-label="Profil" title={me.full_name}>{foto?<img src={foto} alt=""/>:<Ikon n="profil" s={26}/>}</Link>
      <button onClick={keluar}><Ikon n="keluar"/>{terjemah(me.bahasa,'Keluar')}</button></div>
  </nav>
  {penguji?<nav className="bawah tiga" aria-label="Menu utama">{menu.map(m=>tautan(m))}<button type="button" onClick={keluar}><Ikon n="keluar"/><span>Keluar</span></button></nav>
  :<nav className="bawah" aria-label="Menu utama">
    {tautan(utama[0])}{tautan(utama[1])}
    <Link href={tengah[0]} className={'tengah'+(aktif===tengah[0]?' on':'')}><i><Ikon n={tengah[1]} s={30}/></i><span>{tengah[0]==='/kegiatan'?'Kegiatan':terjemah(me.bahasa,tengah[2])}</span></Link>
    {tautan(empat)}
    <button type="button" className={sisa.some(m=>m[0]===aktif)?'on':''} aria-haspopup="dialog" onClick={()=>setLain(true)}><Ikon n="lainnya"/><span>Lainnya</span>{angkaSisa>0&&<em className="angka">{angkaSisa}</em>}</button>
  </nav>}
  <main className="main"><div className="logo-atas"><img src="/logo.png" alt="" width="28" height="28"/>KBM Monitoring</div><div className="isi">{children(me)}</div></main>
  {lain&&<Modal judul="Menu lainnya" tutup={()=>setLain(false)}><div className="lainnya">{sisa.map(m=>tautan(m))}
    <button type="button" onClick={()=>{setLain(false);keluar()}}><Ikon n="keluar"/><span>{terjemah(me.bahasa,'Keluar')}</span></button></div></Modal>}
  {salam&&<div className="salam" role="status">{salam}</div>}</div>
}
