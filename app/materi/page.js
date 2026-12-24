'use client';
import {tanya} from '../konfirmasi';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import Modal from '../modal';
import Ikon from '../ikon';
import {tunggu} from '../loading-layar';

// Materi wajib punya periode: pakai periode hari ini, buat tahun ajaran (Juli–Juni) bila belum ada
async function periode(group_id){
  const now=new Date(),hari=now.toLocaleDateString('en-CA');
  const ada=await db().from('academic_periods').select('id').eq('group_id',group_id).eq('is_locked',false)
    .lte('start_date',hari).gte('end_date',hari).limit(1);
  if(ada.error) throw ada.error;
  if(ada.data.length) return ada.data[0].id;
  const y=now.getMonth()>=6?now.getFullYear():now.getFullYear()-1;
  const baru=await db().from('academic_periods').insert({group_id,name:`Tahun Ajaran ${y}/${y+1}`,start_date:`${y}-07-01`,end_date:`${y+1}-06-30`}).select('id').single();
  if(baru.error) throw baru.error;
  return baru.data.id;
}
function Isi({me}){
  const [list,setList]=useState(),[kelas,setKelas]=useState([]),[form,setForm]=useState(),[msg,setMsg]=useState('');
  const admin=me.role==='admin';
  const [groups,setGroups]=useState([]),[gid,setGid]=useState(''),[cari,setCari]=useState(''),[detail,setDetail]=useState();
  async function muat(){
    const c=db();
    let qm=c.from('materials').select('id,title,description,target_date,group_id,groups(name),material_classes(id,class_id)').order('created_at',{ascending:false});
    let qk=c.from('classes').select('id,name,group_id').order('name');
    if(!admin){qm=qm.eq('group_id',me.group_id);qk=qk.eq('group_id',me.group_id)}
    const [m,k,g]=await Promise.all([qm,qk,c.from('groups').select('id,name').order('name')]);
    if(m.error||k.error||g.error) setMsg((m.error||k.error||g.error).message);
    setList(m.data||[]); setKelas(k.data||[]); setGroups(g.data||[]);
  }
  useEffect(()=>{if(me.role!=='guru') muat()},[]);
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;
  const tampil=(list||[]).filter(m=>(!gid||m.group_id===gid)&&m.title.toLowerCase().includes(cari.toLowerCase()));
  const namaKelas=m=>m.material_classes.map(x=>kelas.find(k=>k.id===x.class_id)?.name).filter(Boolean).join(', ')||'belum dipilih';
  const tanggal=t=>t?new Date(t).toLocaleDateString('id-ID'):'-';
  const buka=m=>{setMsg('');setForm(m)};
  async function simpan(e){
    e.preventDefault(); const f=new FormData(e.target),pilih=f.getAll('kelas');
    const isi={title:f.get('title').trim(),description:f.get('description').trim()||null,target_date:f.get('target_date')||null};
    const group_id=form.group_id||(admin?f.get('group'):me.group_id);
    await tunggu('Menyimpan materi…',async()=>{
      try{
        const c=db(); let id=form.id;
        if(id){const r=await c.from('materials').update(isi).eq('id',id);if(r.error) throw r.error}
        else{
          const r=await c.from('materials').insert({...isi,group_id,period_id:await periode(group_id)}).select('id').single();
          if(r.error) throw r.error; id=r.data.id;
          setForm({...form,id,group_id}); // bila langkah berikut gagal, simpan ulang tidak membuat materi ganda
        }
        const lama=(await c.from('material_classes').select('id,class_id').eq('material_id',id));
        if(lama.error) throw lama.error;
        const buang=lama.data.filter(x=>!pilih.includes(x.class_id)).map(x=>x.id);
        const baru=pilih.filter(k=>!lama.data.some(x=>x.class_id===k)).map(class_id=>({material_id:id,class_id}));
        if(buang.length){const r=await c.from('material_classes').delete().in('id',buang);if(r.error) throw r.error}
        if(baru.length){const r=await c.from('material_classes').insert(baru);if(r.error) throw r.error}
        setForm(); setMsg('Materi disimpan'); await muat();
      }catch(x){setMsg(x.message)}
    });
  }
  async function hapus(m){
    if(!await tanya('Hapus materi '+m.title+'?',{ya:'Ya, hapus',bahaya:true})) return;
    await tunggu('Menghapus materi…',async()=>{
      const {error}=await db().from('materials').delete().eq('id',m.id);
      setMsg(error?(error.code==='23503'?'Tidak bisa dihapus: materi sudah punya nilai':error.message):'Materi dihapus'); await muat();
    });
  }
  return <><div className="judul"><h1>Materi</h1><button className="plus" onClick={()=>buka({})} aria-label="Tambah materi" title="Tambah materi">+</button></div>
    <p className="msg" role="status">{!form&&msg}</p>
    <section className="panel saring">
      {admin&&<select aria-label="Kelompok" value={gid} onChange={e=>setGid(e.target.value)}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      <input placeholder="Cari judul materi…" aria-label="Cari judul materi" value={cari} onChange={e=>setCari(e.target.value)}/></section>
    <section className="panel">{!list&&<p>Memuat…</p>}{list&&!tampil.length&&<p>{list.length?'Tidak ada materi yang cocok.':'Belum ada materi. Tekan + untuk menambah.'}</p>}
      {tampil.length>0&&<h2>Daftar materi ({tampil.length})</h2>}
      <div className="daftar">{tampil.map(m=><div className="baris" key={m.id}><div className="info"><b>{m.title}</b>
        <small>{admin&&(m.groups?.name+' | ')}Kelas: {namaKelas(m)}{m.target_date&&' | Target: '+tanggal(m.target_date)}</small></div>
        <div className="aksi"><button className="btn garis" onClick={()=>{setMsg('');setDetail(m)}}>Detail</button>
          <button className="ikon-btn" onClick={()=>buka(m)} aria-label="Ubah materi" title="Ubah"><Ikon n="edit" s={18}/></button>
          <button className="ikon-btn bahaya" onClick={()=>hapus(m)} aria-label="Hapus materi" title="Hapus"><Ikon n="sampah" s={18}/></button></div></div>)}</div></section>
    {detail&&<Modal judul={detail.title} tutup={()=>setDetail()}>
      <dl>{[['Kelompok',detail.groups?.name],['Kelas',namaKelas(detail)],['Target selesai',tanggal(detail.target_date)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <h3>Isi materi</h3><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{detail.description||'Belum ada isi.'}</p></Modal>}
    {form&&<Modal judul={form.id?'Ubah materi':'Tambah materi'} tutup={()=>buka()}><form onSubmit={simpan}>
      <p className="msg" role="alert">{msg}</p>
      {admin&&!form.id&&!form.group_id&&<select name="group" required value={form.pilih||''} onChange={e=>setForm({...form,pilih:e.target.value})}><option value="" disabled>Pilih kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      <input name="title" placeholder="Judul materi" defaultValue={form.title} required/>
      <textarea name="description" rows="4" placeholder="Isi materi pembelajaran" defaultValue={form.description||''}/>
      <label>Target selesai<input name="target_date" type="date" defaultValue={form.target_date||''}/></label>
      <fieldset className="centang"><legend>Untuk kelas</legend>{!kelas.some(k=>k.group_id===(form.group_id||form.pilih||me.group_id))&&<small>{admin&&!form.id&&!form.pilih?'Pilih kelompok dulu.':'Belum ada kelas.'}</small>}
        {kelas.filter(k=>k.group_id===(form.group_id||form.pilih||me.group_id)).map(k=><label key={k.id}><input type="checkbox" name="kelas" value={k.id} defaultChecked={form.material_classes?.some(x=>x.class_id===k.id)}/>{k.name}</label>)}</fieldset>
      <button className="btn">Simpan</button></form></Modal>}
  </>
}
export default function P(){return <Shell aktif="/materi">{me=><Isi me={me}/>}</Shell>}
