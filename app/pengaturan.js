'use client';
import {useEffect,useState} from 'react';
import {db} from './client';
import {tunggu} from './loading-layar';
import {t} from './bahasa';
export default function Pengaturan({me}){
  const [msg,setMsg]=useState(''),[foto,setFoto]=useState(), T=s=>t(me.bahasa,s);
  useEffect(()=>{if(me.photo_path) db().storage.from('foto').createSignedUrl(me.photo_path,3600).then(r=>setFoto(r.data?.signedUrl))},[]);
  async function simpan(e){
    e.preventDefault(); const f=new FormData(e.target),file=f.get('foto'),c=db();
    await tunggu('Menyimpan…',async()=>{
      let photo_path=me.photo_path;
      if(file?.size){
        photo_path=me.id+'/profil';
        const u=await c.storage.from('foto').upload(photo_path,file,{upsert:true,contentType:file.type});
        if(u.error) return setMsg('Foto gagal: '+u.error.message);
      }
      const {error}=await c.from('profiles').update({full_name:f.get('nama').trim(),phone:f.get('wa').trim(),bahasa:f.get('bahasa'),tema:f.get('tema'),photo_path,sudah_atur:true}).eq('id',me.id);
      if(error) return setMsg(error.message);
      location.reload();
    });
  }
  return <form onSubmit={simpan}><p className="msg" role="alert">{msg}</p>
    {foto&&<img src={foto} alt="" width="80" height="80" style={{borderRadius:'50%',objectFit:'cover'}}/>}
    <label>{T('Foto profil')}<input name="foto" type="file" accept="image/jpeg,image/png,image/webp"/></label>
    <label>{T('Nama lengkap')}<input name="nama" defaultValue={me.full_name} required/></label>
    <label>{T('Username (hanya Admin yang bisa mengubah)')}<input value={me.username} readOnly disabled/></label>
    <label>{T('Nomor WhatsApp')}<input name="wa" type="tel" defaultValue={me.phone||''} required/></label>
    <label>{T('Bahasa')}<select name="bahasa" defaultValue={me.bahasa}><option value="id">Indonesia</option><option value="en">English</option></select></label>
    <label>{T('Tampilan')}<select name="tema" defaultValue={me.tema}><option value="terang">{T('Terang')}</option><option value="gelap">{T('Gelap')}</option></select></label>
    <button className="btn">{T('Simpan')}</button></form>;
}
