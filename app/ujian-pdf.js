// PDF laporan ujian, susunannya mengikuti lembar Excel Penguji
import autoTable from 'jspdf-autotable';
import {pdfBaru} from './pdf';
import {db} from './client';

export const persenUjian=(nilai,butir)=>butir.length?Math.round(butir.reduce((a,b)=>a+(nilai?.[b.id]??0),0)/(butir.length*4)*100):0;
export const tglUjian=t=>new Date(t).toLocaleString('id-ID',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});

// judul kolom bertingkat seperti lembar Excel; nama materi tersimpan sebagai "Kelompok materi: materi"
function judulKolom(butir){
  const pecah=butir.map(b=>{const i=b.nama.indexOf(': '); return i<0?[null,b.nama]:[b.nama.slice(0,i),b.nama.slice(i+2)]});
  const tingkat=pecah.some(x=>x[0])?3:2, tengah=[], bawah=[];
  for(let i=0;i<pecah.length;){
    const [g,n]=pecah[i];
    if(!g){tengah.push({content:n,rowSpan:tingkat-1}); i++; continue}
    let j=i; while(j<pecah.length&&pecah[j][0]===g) bawah.push(pecah[j++][1]);
    tengah.push({content:g,colSpan:j-i}); i=j;
  }
  const atas=c=>({content:c,rowSpan:tingkat});
  return [[atas('No'),atas('Nama Lengkap'),atas('Kelompok'),{content:'Target',colSpan:butir.length},atas('% Pencapaian Target'),atas('Klasifikasi kelas'),atas('Keterangan')],
    tengah,...(tingkat===3?[bawah]:[])];
}
function lembar(doc,u,butir,murid,nilai,target,sekelas){
  const garis={theme:'grid',margin:{left:8,right:8,top:12,bottom:12},
    styles:{font:'times',fontSize:butir.length>14?6.5:8,cellPadding:1.2,lineColor:0,lineWidth:.2,textColor:0,halign:'center',valign:'middle'},
    headStyles:{fillColor:255,textColor:0,fontStyle:'bold'}};
  doc.setFont('times','bold'); doc.setFontSize(13); doc.text('REKAPITULASI PENCAPAIAN TARGET KBM',148.5,14,{align:'center'});
  doc.setFontSize(10); doc.text(['DESA : TAMAN BUAH','PAKET : '+u.paket],8,23);
  doc.text(['Kelas : '+u.kelas,'Penguji : '+u.penguji],180,23);
  doc.setFont('times','normal'); doc.setFontSize(9);
  doc.text('Acuan nilai : tidak bisa 0, kurang 1, sedang 2, baik 3, sangat baik 4',8,34);
  doc.text('Waktu : '+tglUjian(u.waktu)+(u.lokasi?', '+u.lokasi:''),180,34);
  const foot=sekelas&&murid.length?[[{content:'Rata - Rata Pencapaian',colSpan:3+butir.length},
    Math.round(murid.reduce((a,m)=>a+persenUjian(nilai[m.student_id],butir),0)/murid.length)+'%','','']]:undefined;
  const lebar=butir.length>14?[34,18]:[42,22];
  autoTable(doc,{...garis,startY:37,
    columnStyles:{0:{cellWidth:7},1:{halign:'left',cellWidth:lebar[0]},2:{cellWidth:lebar[1]},[butir.length+3]:{cellWidth:19},[butir.length+4]:{cellWidth:18},[butir.length+5]:{cellWidth:26}},
    head:judulKolom(butir),foot,showFoot:'lastPage',footStyles:{fillColor:255,textColor:0,fontStyle:'bold'},
    body:murid.map((m,i)=>[i+1,m.nama,u.kelompok,...butir.map(b=>nilai[m.student_id]?.[b.id]??''),persenUjian(nilai[m.student_id],butir)+'%',m.klasifikasi||'',m.keterangan||''])});
  if(target) autoTable(doc,{...garis,startY:doc.lastAutoTable.finalY+6,tableWidth:180,styles:{...garis.styles,halign:'left',fontSize:8},
    head:[['Target materi makna']],body:target.split('\n').map(x=>[x])});
}
const rekapBaru=()=>pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});

// satu lembar berisi seluruh murid sekelas
export async function unduhUjian(u,butir,murid,nilai,target){
  const doc=await rekapBaru();
  lembar(doc,u,butir,murid,nilai,target,true);
  doc.save('Rekap ujian '+u.paket+' '+u.kelas+' '+u.kelompok+'.pdf');
}

// hasil satu anak pada satu semester, satu halaman per paket (dipakai di menu Raport)
export async function unduhHasilAnak(s,tahun,semester,dari,sampai){
  const c=db(), cek=r=>{if(r.error) throw r.error; return r.data};
  const [daftar,ikut]=await Promise.all([c.rpc('ujian_daftar').then(cek),
    c.from('ujian_peserta').select('ujian_id,klasifikasi,keterangan').eq('student_id',s.id).then(cek)]);
  const awal=new Date(dari+'T00:00'), akhir=new Date(sampai+'T23:59:59');
  const punya=daftar.filter(u=>ikut.some(x=>x.ujian_id===u.id)&&new Date(u.waktu)>=awal&&new Date(u.waktu)<=akhir);
  const n=punya.length?cek(await c.from('ujian_nilai').select('ujian_id,butir_id,nilai').eq('student_id',s.id).in('ujian_id',punya.map(u=>u.id))):[];
  const paket={}; // per paket dipakai ujian terbaru yang sudah ada nilainya
  for(const u of [...punya].sort((a,b)=>new Date(a.waktu)-new Date(b.waktu))) if(n.some(v=>v.ujian_id===u.id)) paket[u.paket_id]=u;
  const dipakai=Object.values(paket);
  if(!dipakai.length) throw new Error('Belum ada hasil ujian pada semester ini');
  const doc=await rekapBaru();
  for(let i=0;i<dipakai.length;i++){
    const u=dipakai[i], p=ikut.find(x=>x.ujian_id===u.id);
    const [butir,pk]=await Promise.all([c.from('ujian_butir').select('id,nama').eq('paket_id',u.paket_id).order('urutan').then(cek),
      c.from('ujian_paket').select('target').eq('id',u.paket_id).single().then(cek)]);
    const nilai={[s.id]:Object.fromEntries(n.filter(v=>v.ujian_id===u.id).map(v=>[v.butir_id,v.nilai]))};
    if(i) doc.addPage();
    lembar(doc,u,butir,[{student_id:s.id,nama:s.full_name,klasifikasi:p.klasifikasi,keterangan:p.keterangan}],nilai,pk.target,false);
  }
  doc.save('Hasil ujian '+s.full_name+' '+tahun.replace('/','-')+' semester '+semester+'.pdf');
}

export async function unduhDaftarPenguji(list){
  const doc=await pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});
  doc.setFontSize(13); doc.text('LEMBAR DAFTAR PENGUJI EVALUASI KBM',14,14);
  autoTable(doc,{startY:20,theme:'grid',styles:{fontSize:8},headStyles:{fillColor:[29,107,79]},
    head:[['No','Nama Kelas','Kelompok','Paket','Total Siswa','Yang Sudah','Nama Penguji','Lokasi','Waktu','Durasi']],
    body:list.map((u,i)=>[i+1,u.kelas,u.kelompok,u.paket,u.total,u.sudah,u.penguji,u.lokasi||'-',tglUjian(u.waktu),u.durasi?u.durasi+' mnt':'-'])});
  doc.save('Daftar penguji evaluasi KBM.pdf');
}
