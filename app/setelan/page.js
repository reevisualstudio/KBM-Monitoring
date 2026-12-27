'use client';
import {useEffect,useState} from 'react';
import {db,segarkan} from '../client';
import Shell from '../shell';
import {tunggu} from '../loading-layar';
import {api} from '../akun';
const PERAN={admin:'Admin (semua akses)',kepsek:'Kepala Sekolah',guru:'Guru',penguji:'Penguji'};

function AkunBaru(){
  const [peran,setPeran]=useState('guru'),[groups,setGroups]=useState([]),[msg,setMsg]=useState('');
  const perlu=peran==='kepsek'||peran==='guru';
  useEffect(()=>{db().from('groups').select('id,name').order('name').then(r=>setGroups(r.data||[]))},[]);
  async function buat(e){
    e.preventDefault(); const form=e.target,f=Object.fromEntries(new FormData(form));
    await tunggu('Membuat akun…',async()=>{
      try{const j=await api({...f,peran}); form.reset(); setMsg('Akun '+PERAN[peran]+' dibuat dan sudah bisa dipakai masuk. Username: '+j.username)}catch(x){setMsg(x.message)}
    });
  }
  return <form className="panel" onSubmit={buat} autoComplete="off"><h2>Buat akun baru</h2><p className="msg" role="status">{msg}</p>
    <label>Peran<select value={peran} onChange={e=>setPeran(e.target.value)}>{Object.entries(PERAN).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <input name="nama" placeholder="Nama lengkap" autoComplete="off" required/>
    <input name="username" placeholder="Username (huruf kecil/angka, tanpa spasi)" autoComplete="off" autoCapitalize="none" autoCorrect="off" pattern="[A-Za-z0-9._]{3,30}" required/>
    <input name="password" type="text" placeholder="Password (min. 8)" minLength={8} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} required/>
    <input name="hp" type="tel" placeholder="Nomor WhatsApp (boleh kosong)"/>
    {perlu&&<select name="group" required defaultValue=""><option value="" disabled>Pilih kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
    <button className="btn">Buat akun</button></form>;
}
const MB=1024*1024, BATAS_DB=500*MB, BATAS_FILE=1024*MB; // batas paket gratis Supabase
const salah=e=>['42P01','PGRST202','PGRST205'].includes(e.code)?'Jalankan dulu file 010_setelan.sql di Supabase':e.message;
function Pakai({judul,pakai,batas}){
  const p=Math.min(pakai/batas*100,100), sisa=100-p;
  return <section className="panel"><h2>{judul}</h2>
    <p><b style={{fontSize:28}}>{sisa.toFixed(1)}%</b> tersisa</p>
    <div className="bar"><i style={{width:p+'%',background:sisa<20?'var(--bahaya)':undefined}}/></div>
    <small>Terpakai {(pakai/MB).toFixed(1)} MB dari {batas/MB} MB</small></section>;
}
function Isi({me}){
  const [d,setD]=useState(),[ping,setPing]=useState(),[msg,setMsg]=useState('');
  async function muat(){
    segarkan();
    const [i,p]=await Promise.all([db().rpc('info_penyimpanan'),db().from('ping_log').select('waktu').maybeSingle()]);
    if(i.error||p.error) return setMsg(salah(i.error||p.error));
    setD(i.data); setPing(p.data?.waktu||null);
  }
  useEffect(()=>{if(me.owner) muat()},[]);
  if(!me.owner) return <p>Khusus Owner.</p>;
  const kirim=()=>tunggu('Mengirim ping…',async()=>{
    try{
      const r=await fetch('/api/ping',{cache:'no-store'}), j=await r.json();
      if(!r.ok) throw new Error(j.error);
      setMsg('Ping berhasil'); await muat();
    }catch(e){setMsg('Ping gagal: '+e.message)}
  });
  const lama=ping&&Date.now()-new Date(ping)>2*86400000;
  return <><h1>Setelan</h1><p className="msg" role="status">{msg}</p>
    {d&&<><Pakai judul="Database Supabase" pakai={d.database} batas={BATAS_DB}/><Pakai judul="Penyimpanan file (foto)" pakai={d.file} batas={BATAS_FILE}/></>}
    <section className="panel"><h2>Ping alive</h2>
      <p>Ping otomatis berjalan sekali sehari lewat Vercel agar proyek Supabase tidak tertidur.</p>
      <p><b>Ping terakhir:</b> {ping?new Date(ping).toLocaleString('id-ID'):'belum pernah'}</p>
      {lama&&<p className="msg">Sudah lebih dari 2 hari tanpa ping. Periksa Cron Jobs di Vercel.</p>}
      <button className="btn" onClick={kirim}>Ping sekarang</button></section>
    <AkunBaru/></>;
}
export default function P(){return <Shell aktif="/setelan">{me=><Isi me={me}/>}</Shell>}
