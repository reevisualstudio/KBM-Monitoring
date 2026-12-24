'use client';
import {useRef} from 'react';
import Unduh from '../unduh';
import Shell from '../shell';
import {Kehadiran,useRentang} from '../laporan';
function Isi({me}){
  const r=useRentang(),ref=useRef();
  return <><h1>Kehadiran</h1>{r.filter}<Unduh sasaran={ref} judul="Laporan kehadiran" dari={r.dari} sampai={r.sampai}/>
    <div ref={ref}><Kehadiran me={me} dari={r.dari} sampai={r.sampai}/></div></>;
}
export default function P(){return <Shell aktif="/kehadiran">{me=><Isi me={me}/>}</Shell>}
