'use client';
import {tunggu} from './loading-layar';
import {unduhLaporan} from './pdf';
export default function Unduh({sasaran,judul,dari,sampai,buat}){
  const klik=()=>tunggu('Membuat PDF…',async()=>{
    try{
      if(buat) return await buat();
      if(!sasaran.current.querySelector('table')) return alert('Belum ada data untuk diunduh');
      await unduhLaporan(sasaran.current,judul,(dari||'awal')+' sampai '+(sampai||'sekarang'));
    }catch(e){alert(e.message)}
  });
  return <div className="kaki" style={{margin:'0 0 12px'}}><button className="btn" onClick={klik}>Unduh PDF</button></div>;
}
