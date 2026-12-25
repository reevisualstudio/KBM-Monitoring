'use client';
import {useEffect,useRef,useState} from 'react';
import {db} from '../client';
import Unduh from '../unduh';
import {unduhAbsen} from '../absen';
import Shell from '../shell';
import {Kehadiran,useRentang} from '../laporan';
function Isi({me}){
  const r=useRentang(),ref=useRef(),[kelas,setKelas]=useState([]),[gid,setGid]=useState('');
  useEffect(()=>{db().from('classes').select('id,group_id,groups(name)').then(x=>setKelas(x.data||[]))},[]);
  const kelompok=[...new Map(kelas.map(k=>[k.group_id,k.groups?.name]))];
  const ids=gid?kelas.filter(k=>k.group_id===gid).map(k=>k.id):undefined;
  return <><h1>Kehadiran</h1>
    {me.role==='admin'&&<section className="panel"><h2>Kelompok</h2><select aria-label="Kelompok" value={gid} onChange={e=>setGid(e.target.value)}><option value="">Semua kelompok</option>{kelompok.map(([i,n])=><option key={i} value={i}>{n}</option>)}</select></section>}
    {r.filter}<Unduh buat={()=>unduhAbsen(me,r.dari,r.sampai,ids)} sasaran={ref} judul="Laporan kehadiran" dari={r.dari} sampai={r.sampai}/>
    <div ref={ref}><Kehadiran me={me} dari={r.dari} sampai={r.sampai} ids={ids}/></div></>;
}
export default function P(){return <Shell aktif="/kehadiran">{me=><Isi me={me}/>}</Shell>}
