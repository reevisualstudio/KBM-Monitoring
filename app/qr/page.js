'use client';
import {useEffect,useState} from 'react';
import {db} from '../client';
import Shell from '../shell';
import {tunggu} from '../loading-layar';
import {pdfBaru} from '../pdf';
import {kartu} from '../kartu';

async function tokenQr(ids){
  const hasil={};
  for(let i=0;i<ids.length;i+=200){
    const {data,error}=await db().from('student_qr_codes').select('student_id,token').in('student_id',ids.slice(i,i+200));
    if(error) throw error;
    for(const q of data) hasil[q.student_id]=q.token;
  }
  return hasil;
}
function Isi({me}){
  const admin=me.role==='admin';
  const [list,setList]=useState(),[groups,setGroups]=useState([]),[gid,setGid]=useState(admin?'':me.group_id);
  const [cari,setCari]=useState(''),[msg,setMsg]=useState(''),[contoh,setContoh]=useState();
  useEffect(()=>{if(me.role==='guru') return; (async()=>{
    let semua=[];
    for(let i=0;;i+=1000){
      let q=db().from('students').select('id,full_name,group_id,groups(name)').order('full_name').order('id').range(i,i+999);
      if(!admin) q=q.eq('group_id',me.group_id);
      const {data,error}=await q; if(error){setMsg(error.message);break}
      semua=semua.concat(data); if(data.length<1000) break;
    }
    setList(semua);
    const g=await db().from('groups').select('id,name').order('name'); setGroups(g.data||[]);
  })()},[]);
  const tampil=(list||[]).filter(s=>(!gid||s.group_id===gid)&&s.full_name.toLowerCase().includes(cari.toLowerCase()));
  const pertama=tampil[0];
  useEffect(()=>{let batal=false; setContoh();
    if(pertama) tokenQr([pertama.id]).then(async t=>{if(t[pertama.id]){const g=await kartu(pertama,t[pertama.id]); if(!batal) setContoh(g)}}).catch(e=>setMsg(e.message));
    return()=>{batal=true}},[pertama?.id]);
  if(me.role==='guru') return <p>Khusus Admin dan Kepala Sekolah.</p>;

  const unduh=(murid,satu)=>tunggu('Membuat PDF, mohon tunggu…',async()=>{
    try{
      setMsg('');
      const t=await tokenQr(murid.map(s=>s.id)), ada=murid.filter(s=>t[s.id]);
      if(!ada.length) return setMsg('QR belum tersedia untuk murid ini');
      const doc=await pdfBaru({unit:'mm',format:satu?[54,85.6]:'a4'});
      for(let i=0;i<ada.length;i++){
        const g=await kartu(ada[i],t[ada[i].id]);
        if(satu){doc.addImage(g,'JPEG',0,0,54,85.6);continue}
        if(i&&i%9===0) doc.addPage(); // 9 kartu per lembar A4
        const x=20+(i%3)*58, y=16+Math.floor(i%9/3)*89.6;
        doc.addImage(g,'JPEG',x,y,54,85.6); doc.setDrawColor(170); doc.rect(x,y,54,85.6);
        await new Promise(r=>setTimeout(r));
      }
      doc.save((satu?'Kartu '+ada[0].full_name:'Kartu QR '+(groups.find(g=>g.id===gid)?.name||'semua kelompok'))+'.pdf');
      if(ada.length<murid.length) setMsg((murid.length-ada.length)+' murid belum punya QR dan tidak ikut diunduh');
    }catch(e){setMsg(e.message)}
  });
  return <><h1>QR Code</h1><p className="msg" role="status">{msg}</p>
    <section className="panel saring">
      {admin&&<select aria-label="Kelompok" value={gid} onChange={e=>setGid(e.target.value)}><option value="">Semua kelompok</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      <input placeholder="Cari nama…" aria-label="Cari nama" value={cari} onChange={e=>setCari(e.target.value)}/></section>
    {!list?<div className="tunggu"><span className="putar"/></div>:<div className="belah">
      <section className="panel"><div className="judul"><h2>Murid ({tampil.length})</h2>
        <button className="btn" disabled={!tampil.length} onClick={()=>unduh(tampil)}>Unduh semua (PDF)</button></div>
        <div className="tabel"><table><thead><tr><th>Nama</th><th>Kelompok</th><th>Kartu</th></tr></thead><tbody>{tampil.map(s=><tr key={s.id}>
          <td><b>{s.full_name}</b></td><td>{s.groups?.name}</td><td><button className="btn garis" onClick={()=>unduh([s],true)}>Unduh</button></td></tr>)}</tbody></table></div></section>
      <section className="panel" style={{textAlign:'center'}}><h2>Contoh kartu</h2>
        {contoh?<img src={contoh} alt="Contoh kartu lanyard" style={{width:'100%',maxWidth:260,border:'1px solid var(--garis)',borderRadius:12}}/>:<p>Belum ada contoh.</p>}</section>
    </div>}</>;
}
export default function P(){return <Shell aktif="/qr">{me=><Isi me={me}/>}</Shell>}
