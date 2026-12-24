'use client';
import {tanya} from '../konfirmasi';
import {tunggu} from '../loading-layar';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Ikon from '../ikon';
function Isi({me}){
  const [list,setList]=useState([]),[msg,setMsg]=useState('');
  const muat=()=>db().from('groups').select('id,name').order('name').then(r=>setList(r.data||[]));
  useEffect(()=>{muat()},[]);
  const selesai=(error,ok)=>{setMsg(error?(error.code==='23503'?'Tidak bisa dihapus: kelompok masih punya data':error.message):ok);return muat()};
  async function tambah(e){
    e.preventDefault(); const form=e.target,c=db(),name=new FormData(form).get('nama').trim();
    await tunggu('Menambahkan kelompok…',async()=>{
      const {data:v}=await c.from('villages').select('id').limit(1).single();
      const {error}=await c.from('groups').insert({village_id:v?.id,name});
      if(!error) form.reset(); await selesai(error,'Kelompok ditambahkan');
    });
  }
  async function ubah(g){const name=(await tanya('Nama kelompok',{isi:g.name,ya:'Simpan'})||'').trim(); if(name) await tunggu('Menyimpan…',async()=>selesai((await db().from('groups').update({name}).eq('id',g.id)).error,'Disimpan'))}
  async function hapus(g){if(await tanya('Hapus kelompok '+g.name+'?',{ya:'Ya, hapus',bahaya:true})) await tunggu('Menghapus…',async()=>selesai((await db().from('groups').delete().eq('id',g.id)).error,'Dihapus'))}
  if(me.role!=='admin') return <p>Khusus Admin Desa.</p>;
  return <><h1>Kelompok</h1><p className="msg">{msg}</p>
    <form className="panel sebaris" onSubmit={tambah}><input name="nama" placeholder="Nama kelompok baru" required/><button className="btn">Tambah</button></form>
    <section className="panel"><h2>Daftar kelompok ({list.length})</h2><div className="tabel"><table><thead><tr><th>Kelompok</th><th>Aksi</th></tr></thead><tbody>{list.map(g=><tr key={g.id}>
      <td><div className="aksi"><i className="avatar"><Ikon n="masjid"/></i><b>{g.name}</b></div></td><td><div className="aksi">
      <button className="btn garis" onClick={()=>ubah(g)}>Ubah nama</button><button className="btn garis bahaya" onClick={()=>hapus(g)}>Hapus</button></div></td></tr>)}</tbody></table></div></section></>
}
export default function P(){return <Shell aktif="/kelompok">{me=><Isi me={me}/>}</Shell>}
