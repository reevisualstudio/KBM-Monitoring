'use client';
import {useEffect,useSyncExternalStore} from 'react';

let pesan='';
const pendengar=new Set();
const atur=p=>{pesan=p;pendengar.forEach(f=>f())};
const langganan=f=>{pendengar.add(f);return()=>pendengar.delete(f)};

// Tampilkan loading selama proses berjalan. Klik ganda diabaikan.
export async function tunggu(teks,proses){
  if(pesan) return;
  document.activeElement?.blur();
  atur(teks);
  try{return await proses()}
  finally{atur('')}
}

export default function LoadingLayar(){
  const teks=useSyncExternalStore(langganan,()=>pesan,()=>'');
  // tombol "Kembali" di browser tidak boleh menampilkan loading lama
  useEffect(()=>{const reset=()=>atur('');addEventListener('pageshow',reset);return()=>removeEventListener('pageshow',reset)},[]);
  if(!teks) return null;
  return <div className="layar" role="alert" aria-busy="true"><div><span className="putar"/><b>{teks}</b></div></div>;
}
