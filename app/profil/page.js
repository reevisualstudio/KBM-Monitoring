'use client';
import {tunggu} from '../loading-layar';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
function Isi({me}){
  const [msg,setMsg]=useState(''),[foto,setFoto]=useState(),[path,setPath]=useState(me.photo_path);
  useEffect(()=>{if(path) db().storage.from('foto').createSignedUrl(path,3600).then(r=>setFoto(r.data?.signedUrl+'&t='+Date.now()))},[path,msg]);
  async function simpan(e){
    e.preventDefault(); const f=new FormData(e.target),c=db(),file=f.get('foto');
    await tunggu('Menyimpan profil…',async()=>{
    let photo_path=path;
    if(file?.size){
      photo_path=me.id+'/profil';
      const u=await c.storage.from('foto').upload(photo_path,file,{upsert:true,contentType:file.type});
      if(u.error) return setMsg('Foto gagal: '+u.error.message);
    }
    const {error}=await c.from('profiles').update({full_name:f.get('nama'),phone:f.get('hp'),photo_path}).eq('id',me.id);
    if(!error) setPath(photo_path);
    setMsg(error?error.message:'Profil disimpan '+new Date().toLocaleTimeString('id-ID'));
    });
  }
  async function sandi(e){
    e.preventDefault(); const form=e.target,f=new FormData(form);
    if(f.get('a')!==f.get('b')) return setMsg('Konfirmasi password tidak sama');
    await tunggu('Mengganti password…',async()=>{
      const {error}=await db().auth.updateUser({password:f.get('a')});
      if(!error) form.reset(); setMsg(error?error.message:'Password diganti');
    });
  }
  return <><h1>Profil saya</h1><p className="msg">{msg}</p>
    <div className="belah rata">
    <form className="panel" onSubmit={simpan}>
      {foto&&<img src={foto} alt="Foto profil" width="96" height="96" style={{borderRadius:'50%',objectFit:'cover'}}/>}
      <p>Username: <b>{me.username}</b></p>
      <input name="nama" defaultValue={me.full_name} required/>
      <input name="hp" type="tel" defaultValue={me.phone||''} placeholder="Nomor HP"/>
      <input name="foto" type="file" accept="image/jpeg,image/png,image/webp"/>
      <button className="btn">Simpan profil</button></form>
    <form className="panel" onSubmit={sandi}><h2>Ganti password</h2>
      <input name="a" type="password" minLength={8} placeholder="Password baru" required/>
      <input name="b" type="password" placeholder="Ulangi password baru" required/>
      <button className="btn">Ganti password</button></form>
    </div></>
}
export default function P(){return <Shell aktif="/profil">{me=><Isi me={me}/>}</Shell>}
