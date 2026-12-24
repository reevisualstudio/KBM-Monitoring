'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
function Isi({me}){
  const [list,setList]=useState([]),[msg,setMsg]=useState('');
  const muat=()=>db().from('groups').select('id,name').order('name').then(r=>setList(r.data||[]));
  useEffect(()=>{muat()},[]);
  const selesai=(error,ok)=>{setMsg(error?(error.code==='23503'?'Tidak bisa dihapus: kelompok masih punya data':error.message):ok);muat()};
  async function tambah(e){
    e.preventDefault(); const form=e.target,c=db();
    const {data:v}=await c.from('villages').select('id').limit(1).single();
    const {error}=await c.from('groups').insert({village_id:v?.id,name:new FormData(form).get('nama').trim()});
    if(!error) form.reset(); selesai(error,'Kelompok ditambahkan');
  }
  async function ubah(g){const name=prompt('Nama kelompok',g.name)?.trim(); if(name) selesai((await db().from('groups').update({name}).eq('id',g.id)).error,'Disimpan')}
  async function hapus(g){if(confirm('Hapus kelompok '+g.name+'?')) selesai((await db().from('groups').delete().eq('id',g.id)).error,'Dihapus')}
  if(me.role!=='admin') return <p>Khusus Admin Desa.</p>;
  return <><h1>Kelompok</h1><p className="msg">{msg}</p>
    <form className="panel" onSubmit={tambah}><input name="nama" placeholder="Nama kelompok baru" required/><button className="btn">Tambah</button></form>
    <section className="panel">{list.map(g=><div key={g.id}><p><b>{g.name}</b></p><div className="dua">
      <button className="btn" onClick={()=>ubah(g)}>Ubah nama</button><button className="btn merah" onClick={()=>hapus(g)}>Hapus</button></div></div>)}</section></>
}
export default function P(){return <Shell aktif="/kelompok">{me=><Isi me={me}/>}</Shell>}
