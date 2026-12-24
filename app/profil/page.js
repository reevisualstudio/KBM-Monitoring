'use client';
import {useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Pengaturan from '../pengaturan';
import {tunggu} from '../loading-layar';
import {t} from '../bahasa';
function Isi({me}){
  const [msg,setMsg]=useState('');
  async function sandi(e){
    e.preventDefault(); const form=e.target,f=new FormData(form);
    if(f.get('a')!==f.get('b')) return setMsg('Konfirmasi password tidak sama');
    await tunggu('Mengganti password…',async()=>{
      const {error}=await db().auth.updateUser({password:f.get('a')});
      if(!error) form.reset(); setMsg(error?error.message:'Password diganti');
    });
  }
  return <><h1>{t(me.bahasa,'Pengaturan akun')}</h1><p className="msg">{msg}</p>
    <section className="panel"><Pengaturan me={me}/></section>
    <form className="panel" onSubmit={sandi}><h2>Ganti password</h2>
      <input name="a" type="password" minLength={8} placeholder="Password baru" required/>
      <input name="b" type="password" placeholder="Ulangi password baru" required/>
      <button className="btn">Ganti password</button></form></>;
}
export default function P(){return <Shell aktif="/profil">{me=><Isi me={me}/>}</Shell>}
