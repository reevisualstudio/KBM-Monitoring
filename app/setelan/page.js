'use client';
import {useEffect,useState} from 'react';
import {db,segarkan} from '../client';
import Shell from '../shell';
import {tunggu} from '../loading-layar';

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
  useEffect(()=>{if(me.role==='admin') muat()},[]);
  if(me.role!=='admin') return <p>Khusus Admin Desa.</p>;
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
      <button className="btn" onClick={kirim}>Ping sekarang</button></section></>;
}
export default function P(){return <Shell aktif="/setelan">{me=><Isi me={me}/>}</Shell>}
