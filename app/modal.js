'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

// Dipasang langsung di <body> supaya selalu di tengah layar dan tidak terpotong
export default function Modal({judul,tutup,children}){
  const [keluar,setKeluar]=useState(false);
  const akhir=useRef(tutup); akhir.current=tutup;
  const pergi=()=>{setKeluar(true);setTimeout(()=>akhir.current(),180)};
  useEffect(()=>{
    const esc=e=>e.key==='Escape'&&pergi(), lama=document.body.style.overflow;
    addEventListener('keydown',esc); document.body.style.overflow='hidden';
    return()=>{removeEventListener('keydown',esc);document.body.style.overflow=lama};
  },[]);
  return createPortal(<div className={'modal'+(keluar?' keluar':'')} onMouseDown={e=>e.target===e.currentTarget&&pergi()}>
    <div role="dialog" aria-modal="true" aria-label={judul}>
      <header><h2>{judul}</h2><button type="button" className="ikon-btn" onClick={pergi} aria-label="Tutup">×</button></header>
      <div className="isi-modal">{children}</div>
    </div></div>,document.body);
}
