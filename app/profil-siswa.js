'use client';
import {useEffect,useState} from 'react';
import QRCode from 'qrcode';
import {db} from './client';
import Modal from './modal';
import {tunggu} from './loading-layar';

export const KAT=['Usia Dini','PAUD','Caberawit','PraRemaja','Remaja','PraNikah 1','PraNikah 2','PraNikah 3','PraNikah 4','Usia Nikah'];
export const umur=t=>t?Math.floor((Date.now()-new Date(t))/31557600000)+' th':'-';
export const kelasAktif=s=>s.class_students?.find(c=>!c.end_date);

export function ProfilSiswa({siswa:s,atur,tutup,ubah}){
  const [qr,setQr]=useState(),[guru,setGuru]=useState();
  const kelas=kelasAktif(s);
  useEffect(()=>{(async()=>{
    const {data}=await db().from('student_qr_codes').select('token').eq('student_id',s.id).maybeSingle();
    setQr(data?await QRCode.toDataURL(data.token,{width:360,margin:1}):'');
    if(!kelas) return setGuru('-');
    const g=await db().rpc('guru_kelas',{c:kelas.class_id});
    setGuru(g.error?'Gagal memuat':g.data.map(x=>x.full_name).join(', ')||'Belum ada guru');
  })()},[s.id]);
  const isi=[['Nama orang tua',[s.father_name&&'Ayah: '+s.father_name,s.mother_name&&'Ibu: '+s.mother_name].filter(Boolean).join(', ')||'Belum diisi'],
    ['Nama kelas',kelas?.classes?.name||'Belum masuk kelas'],['Nama guru',guru||'Memuat…'],
    ['Kelompok',s.groups?.name],['Kategori',s.category||'-'],['Jenis kelamin',{L:'Laki-laki',P:'Perempuan'}[s.gender]||'-'],['Umur',umur(s.birth_date)]];
  return <Modal judul={s.full_name} tutup={tutup}>
    <div className="qr">{qr?<img src={qr} alt={'QR absen '+s.full_name} width="180" height="180"/>:<p>{qr===''?'QR belum tersedia':'Memuat QR…'}</p>}
      <small>ID siswa</small><b>{s.id.slice(0,8).toUpperCase()}</b>
      {qr&&<a href={qr} download={'QR '+s.full_name+'.png'}>Unduh QR</a>}</div>
    <dl>{isi.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {atur&&<button className="btn garis" onClick={ubah}>Ubah data siswa</button>}
  </Modal>;
}

// Tambah siswa baru, atau ubah data bila "siswa" diisi
export function FormSiswa({siswa,me,groups,tutup,selesai}){
  const [msg,setMsg]=useState('');
  const s=siswa||{};
  async function simpan(e){
    e.preventDefault();
    const d=Object.fromEntries(new FormData(e.target));
    for(const k in d) d[k]=d[k].trim()||null;
    await tunggu('Menyimpan siswa…',async()=>{
      const t=db().from('students');
      const {error}=await(siswa?t.update(d).eq('id',siswa.id):t.insert({...d,group_id:me.role==='admin'?d.group_id:me.group_id}));
      if(error) return setMsg(error.message);
      await selesai(); tutup();
    });
  }
  return <Modal judul={siswa?'Ubah data siswa':'Tambah siswa'} tutup={tutup}><form onSubmit={simpan}>
    <p className="msg" role="alert">{msg}</p>
    <input name="full_name" placeholder="Nama lengkap" defaultValue={s.full_name} required/>
    {!siswa&&me.role==='admin'&&<select name="group_id" required defaultValue=""><option value="" disabled>Pilih kelompok</option>
      {groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
    <select name="gender" defaultValue={s.gender||''}><option value="">Jenis kelamin</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select>
    <label>Tanggal lahir<input name="birth_date" type="date" defaultValue={s.birth_date||''}/></label>
    <select name="category" required defaultValue={s.category||''}><option value="" disabled>Pilih kategori</option>{KAT.map(k=><option key={k}>{k}</option>)}</select>
    <input name="father_name" placeholder="Nama ayah" defaultValue={s.father_name||''}/>
    <input name="mother_name" placeholder="Nama ibu" defaultValue={s.mother_name||''}/>
    <button className="btn">Simpan</button></form></Modal>;
}
