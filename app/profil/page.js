'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Ikon from '../ikon';
import {tunggu} from '../loading-layar';
import {t} from '../bahasa';
function Isi({me}){
  const [msg,setMsg]=useState(''),[pesan,setPesan]=useState(''),[file,setFile]=useState(),[foto,setFoto]=useState();
  useEffect(()=>{if(me.photo_path) db().storage.from('foto').createSignedUrl(me.photo_path,3600).then(r=>setFoto(r.data?.signedUrl))},[]);
  async function simpanFoto(e){
    e.preventDefault();
    if(!file) return setMsg('Pilih foto dulu');
    if(file.size>5*1024*1024) return setMsg('Ukuran foto maksimal 5 MB');
    await tunggu('Menyimpan foto…',async()=>{
      const c=db(), path=me.id+'/profil';
      const u=await c.storage.from('foto').upload(path,file,{upsert:true,contentType:file.type});
      if(u.error) return setMsg('Foto gagal: '+u.error.message);
      const {error}=await c.from('profiles').update({photo_path:path}).eq('id',me.id);
      if(error) return setMsg(error.message);
      location.reload(); await new Promise(()=>{}); // tahan loading sampai halaman dimuat ulang
    });
  }
  async function sandi(e){
    e.preventDefault(); const form=e.target,f=new FormData(form);
    if(f.get('a')!==f.get('b')) return setPesan('Konfirmasi password tidak sama');
    await tunggu('Mengganti password…',async()=>{
      const {error}=await db().auth.updateUser({password:f.get('a')});
      if(!error) form.reset(); setPesan(error?error.message:'Password diganti');
    });
  }
  return <><h1>{t(me.bahasa,'Profil')}</h1>
    <form className="panel" onSubmit={simpanFoto}><p className="msg" role="alert">{msg}</p>
      <div className="qr">{foto?<img className="foto" src={foto} alt="Foto profil"/>:<span className="avatar besar"><Ikon n="profil" s={34}/></span>}</div>
      <dl>{[['Nama lengkap',me.full_name],['Nomor WhatsApp',me.phone||'-']].map(([k,v])=><div key={k}><dt>{t(me.bahasa,k)}</dt><dd>{v}</dd></div>)}</dl>
      <label>{t(me.bahasa,'Foto profil')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{setMsg('');setFile(e.target.files[0])}}/></label>
      <button className="btn">{t(me.bahasa,'Simpan')}</button></form>
    <form className="panel" onSubmit={sandi}><h2>Ganti password</h2><p className="msg" role="alert">{pesan}</p>
      <input name="a" type="password" minLength={8} placeholder="Password baru" required/>
      <input name="b" type="password" placeholder="Ulangi password baru" required/>
      <button className="btn">Ganti password</button></form></>;
}
export default function P(){return <Shell aktif="/profil">{me=><Isi me={me}/>}</Shell>}
