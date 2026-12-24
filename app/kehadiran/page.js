'use client';
import Shell from '../shell';
import {Kehadiran,useRentang} from '../laporan';
function Isi({me}){
  const r=useRentang();
  return <><h1>Kehadiran</h1>{r.filter}<Kehadiran me={me} dari={r.dari} sampai={r.sampai}/></>;
}
export default function P(){return <Shell aktif="/kehadiran">{me=><Isi me={me}/>}</Shell>}
