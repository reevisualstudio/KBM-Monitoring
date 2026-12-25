'use client';
import {useSyncExternalStore} from 'react';
// Popup Ya/Tidak milik aplikasi, pengganti confirm, prompt, dan alert bawaan browser
let data=null;
const dengar=new Set(), atur=d=>{data=d;dengar.forEach(f=>f())};
const langganan=f=>{dengar.add(f);return()=>dengar.delete(f)};
export const tanya=(pesan,opsi={})=>new Promise(jawab=>{if(data) return jawab(false); atur({pesan,...opsi,jawab})});
export const beritahu=pesan=>tanya(pesan,{ya:'Mengerti',satu:true});
export default function Konfirmasi(){
  const d=useSyncExternalStore(langganan,()=>data,()=>null);
  if(!d) return null;
  const selesai=v=>{atur(null);d.jawab(v)};
  return <div className="modal" style={{zIndex:60}}><div role="alertdialog" aria-modal="true" aria-label={d.pesan} style={{maxWidth:360}}>
    <form className="isi-modal" onSubmit={e=>{e.preventDefault();selesai(d.isi!==undefined?new FormData(e.target).get('isi'):true)}}>
      <p><b>{d.pesan}</b></p>
      {d.isi!==undefined&&<input name="isi" defaultValue={d.isi} required autoFocus/>}
      <div className="kaki">{!d.satu&&<button type="button" className="btn garis" autoFocus={d.isi===undefined} onClick={()=>selesai(false)}>Tidak</button>}
        <button className={d.bahaya?'btn merah':'btn'}>{d.ya||'Ya'}</button></div></form></div></div>;
}
