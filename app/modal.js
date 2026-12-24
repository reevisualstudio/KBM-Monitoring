'use client';
import {useEffect} from 'react';
export default function Modal({judul,tutup,children}){
  useEffect(()=>{const esc=e=>e.key==='Escape'&&tutup();addEventListener('keydown',esc);return()=>removeEventListener('keydown',esc)},[tutup]);
  return <div className="modal" onMouseDown={e=>e.target===e.currentTarget&&tutup()}>
    <div role="dialog" aria-modal="true" aria-label={judul}>
      <header><h2>{judul}</h2><button type="button" className="ikon-btn" onClick={tutup} aria-label="Tutup">×</button></header>
      {children}
    </div></div>;
}
