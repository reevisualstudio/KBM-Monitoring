'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import {KAT,umur,kelasAktif,hapusSiswa,ProfilSiswa,FormSiswa} from '../profil-siswa';
function Isi({me}){
  const atur=me.role!=='guru';
  const [list,setList]=useState(),[groups,setGroups]=useState([]),[msg,setMsg]=useState('');
  const [cari,setCari]=useState(()=>new URLSearchParams(location.search).get('q')||''),[kel,setKel]=useState(''),[kat,setKat]=useState('');
  const [buka,setBuka]=useState(),[form,setForm]=useState();
  const muat=async()=>{
    const {data,error}=await db().from('students')
      .select('id,full_name,gender,birth_date,category,father_name,mother_name,group_id,groups(name),class_students(class_id,end_date,classes(name))').order('full_name');
    if(error) setMsg(error.message); setList(data||[]);
  };
  useEffect(()=>{muat();db().from('groups').select('id,name').order('name').then(r=>setGroups(r.data||[]))},[]);
  const semua=list||[];
  const tampil=semua.filter(s=>s.full_name.toLowerCase().includes(cari.toLowerCase())&&(!kel||s.group_id===kel)&&(!kat||s.category===kat));
  return <><div className="judul"><h1>Siswa ({tampil.length})</h1>
      {atur&&<button className="plus" onClick={()=>setForm({})} aria-label="Tambah siswa" title="Tambah siswa">+</button>}</div>
    <p className="msg" role="alert">{msg}</p>
    <section className="panel saring">
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/>
      {me.role==='admin'&&<select aria-label="Kelompok" value={kel} onChange={e=>setKel(e.target.value)}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      <select aria-label="Kategori" value={kat} onChange={e=>setKat(e.target.value)}><option value="">Semua kategori</option>{KAT.map(k=><option key={k}>{k}</option>)}</select></section>
    {!list&&<p>Memuat…</p>}
    {list&&!tampil.length&&<p>{!atur&&!semua.length?'Belum ada murid di kelas Anda. Hubungi Kepala Sekolah.':'Tidak ada data.'}</p>}
    {tampil.length>0&&<section className="panel"><div className="tabel"><table>
      <thead><tr><th>Nama</th><th>Kelompok</th><th>JK</th><th>Usia</th><th>Kategori</th><th>Kelas</th><th>Aksi</th></tr></thead>
      <tbody>{tampil.map(s=><tr key={s.id}><td><b>{s.full_name}</b></td><td>{s.groups?.name}</td><td>{{L:'Laki-laki',P:'Perempuan'}[s.gender]||'-'}</td><td>{umur(s.birth_date)}</td><td>{s.category||'-'}</td><td>{kelasAktif(s)?.classes?.name||'-'}</td>
        <td><button className="btn garis" onClick={()=>setBuka(s.id)}>Profil</button></td></tr>)}</tbody></table></div></section>}
    {buka&&!form&&semua.find(s=>s.id===buka)&&<ProfilSiswa siswa={semua.find(s=>s.id===buka)} atur={atur} tutup={()=>setBuka()} ubah={()=>setForm({siswa:semua.find(s=>s.id===buka)})}
      hapus={async()=>{const p=await hapusSiswa(semua.find(s=>s.id===buka));if(p){setMsg(p);setBuka();await muat()}}}/>}
    {form&&<FormSiswa siswa={form.siswa} me={me} groups={groups} tutup={()=>setForm()} selesai={muat}/>}
  </>
}
export default function P(){return <Shell aktif="/siswa">{me=><Isi me={me}/>}</Shell>}
