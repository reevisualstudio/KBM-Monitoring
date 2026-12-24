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
  async function muat(){
    const c=db();
    const [m,k]=await Promise.all([
      c.from('materials').select('id,title,description,target_date,material_classes(id,class_id)').eq('group_id',me.group_id).order('created_at',{ascending:false}),
      c.from('classes').select('id,name').eq('group_id',me.group_id).order('name')]);
    if(m.error||k.error) setMsg((m.error||k.error).message);
    setList(m.data||[]); setKelas(k.data||[]);
  }
  useEffect(()=>{if(me.role==='kepsek') muat()},[]);
  if(me.role!=='kepsek') return <p>Khusus Kepala Sekolah.</p>;
  const buka=m=>{setMsg('');setForm(m)};
  async function simpan(e){
    e.preventDefault(); const f=new FormData(e.target),pilih=f.getAll('kelas');
    const isi={title:f.get('title').trim(),description:f.get('description').trim()||null,target_date:f.get('target_date')||null};
    await tunggu('Menyimpan materi…',async()=>{
      try{
        const c=db(); let id=form.id;
        if(id){const r=await c.from('materials').update(isi).eq('id',id);if(r.error) throw r.error}
        else{
          const r=await c.from('materials').insert({...isi,group_id:me.group_id,period_id:await periode(me.group_id)}).select('id').single();
          if(r.error) throw r.error; id=r.data.id;
          setForm({...form,id}); // bila langkah berikut gagal, simpan ulang tidak membuat materi ganda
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
    <section className="panel">{!list&&<p>Memuat…</p>}{list&&!list.length&&<p>Belum ada materi. Tekan + untuk menambah.</p>}
      <div className="daftar">{list?.map(m=><div className="baris" key={m.id}><div className="info"><b>{m.title}</b>
        {m.description&&<small>{m.description}</small>}
        <small>Kelas: {m.material_classes.map(x=>kelas.find(k=>k.id===x.class_id)?.name).join(', ')||'belum dipilih'}{m.target_date&&' | Target: '+new Date(m.target_date).toLocaleDateString('id-ID')}</small></div>
        <div className="aksi"><button className="ikon-btn" onClick={()=>buka(m)} aria-label="Ubah materi" title="Ubah"><Ikon n="edit" s={18}/></button>
          <button className="ikon-btn bahaya" onClick={()=>hapus(m)} aria-label="Hapus materi" title="Hapus"><Ikon n="sampah" s={18}/></button></div></div>)}</div></section>
    {form&&<Modal judul={form.id?'Ubah materi':'Tambah materi'} tutup={()=>buka()}><form onSubmit={simpan}>
      <p className="msg" role="alert">{msg}</p>
      <input name="title" placeholder="Judul materi" defaultValue={form.title} required/>
      <textarea name="description" rows="4" placeholder="Isi materi pembelajaran" defaultValue={form.description||''}/>
      <label>Target selesai<input name="target_date" type="date" defaultValue={form.target_date||''}/></label>
      <fieldset className="centang"><legend>Untuk kelas</legend>{!kelas.length&&<small>Belum ada kelas.</small>}
        {kelas.map(k=><label key={k.id}><input type="checkbox" name="kelas" value={k.id} defaultChecked={form.material_classes?.some(x=>x.class_id===k.id)}/>{k.name}</label>)}</fieldset>
      <button className="btn">Simpan</button></form></Modal>}
  </>
}
export default function P(){return <Shell aktif="/materi">{me=><Isi me={me}/>}</Shell>}
