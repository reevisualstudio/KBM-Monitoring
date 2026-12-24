'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import {tunggu} from '../loading-layar';
import {t} from '../bahasa';
function Isi({me}){
  const admin=me.role==='admin', T=s=>t(me.bahasa,s);
  const [list,setList]=useState(),[msg,setMsg]=useState('');
  const muat=()=>db().from('bantuan').select('id,kendala,kronologi,balasan,created_at,profiles(full_name,role,phone,groups(name))').order('created_at',{ascending:false}).limit(100)
    .then(r=>{if(r.error) setMsg(r.error.message); setList(r.data||[])});
  useEffect(()=>{muat()},[]);
  async function kirim(e,id){
    e.preventDefault(); const form=e.target,d=Object.fromEntries(new FormData(form));
    await tunggu('Mengirim…',async()=>{
      const q=db().from('bantuan');
      const {error}=await(id?q.update({balasan:d.balasan.trim()}).eq('id',id):q.insert({kendala:d.kendala.trim(),kronologi:d.kronologi.trim()}));
      if(!error) form.reset();
      setMsg(error?error.message:'Terkirim'); await muat();
    });
  }
  return <><h1>{T('Bantuan')}</h1><p className="msg" role="status">{msg}</p>
    {!admin&&<form className="panel" onSubmit={e=>kirim(e)}><h2>{T('Kirim kendala')}</h2>
      <input name="kendala" placeholder={T('Kendala')} required/>
      <textarea name="kronologi" rows="4" placeholder={T('Kronologi')} required/>
      <button className="btn">{T('Kirim')}</button></form>}
    <h2>{T(admin?'Pesan masuk':'Riwayat saya')}</h2>
    {list&&!list.length&&<p>{T('Belum ada pesan.')}</p>}
    {list?.map(b=><section className="panel" key={b.id}><h2>{b.kendala}</h2>
      <small>{new Date(b.created_at).toLocaleString('id-ID')}{admin&&' | '+[b.profiles?.full_name,b.profiles?.role,b.profiles?.groups?.name,b.profiles?.phone].filter(Boolean).join(' | ')}</small>
      <p style={{whiteSpace:'pre-wrap'}}>{b.kronologi}</p>
      {b.balasan?<p className="msg"><b>{T('Balasan Admin')}:</b> {b.balasan}</p>:!admin&&<small>{T('Menunggu balasan')}</small>}
      {admin&&<form onSubmit={e=>kirim(e,b.id)}><textarea name="balasan" rows="2" placeholder={T('Balas')} defaultValue={b.balasan||''} required/><button className="btn">{T('Kirim')}</button></form>}
    </section>)}</>;
}
export default function P(){return <Shell aktif="/bantuan">{me=><Isi me={me}/>}</Shell>}
