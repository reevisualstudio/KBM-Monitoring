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
const HIJAU=[21,94,61], MUDA=[237,245,241];
function lembar(doc,u,butir,murid,nilai,target,sekelas){
  const garis={theme:'grid',margin:{left:10,right:10,top:12,bottom:14},
    styles:{font:'helvetica',fontSize:butir.length>14?6.5:8,cellPadding:1.5,lineColor:[150,165,158],lineWidth:.15,textColor:[20,30,25],halign:'center',valign:'middle'},
    headStyles:{fillColor:HIJAU,textColor:255,fontStyle:'bold'}};
  const tengah=(t,y,uk,warna)=>{doc.setFont('helvetica','bold'); doc.setFontSize(uk); doc.setTextColor(...warna); doc.text(t,148.5,y,{align:'center'})};
  doc.addImage(doc.logo,'PNG',10,6,23,23,'logo','FAST');
  tengah('PPG DAERAH BOGOR TIMUR',12,11,[20,30,25]);
  tengah('REKAPITULASI PENCAPAIAN TARGET KBM',19,15,HIJAU);
  tengah('DESA TAMAN BUAH  |  KELOMPOK '+String(u.kelompok).toUpperCase(),25,10,[20,30,25]);
  doc.setDrawColor(...HIJAU); doc.setLineWidth(.9); doc.line(10,31,287,31); doc.setLineWidth(.25); doc.line(10,32.4,287,32.4);
  doc.setTextColor(20,30,25);
  const label={fontStyle:'bold',cellWidth:24};
  autoTable(doc,{startY:35,theme:'plain',margin:{left:10,right:10},styles:{fontSize:9,cellPadding:.7,textColor:[20,30,25]},
    columnStyles:{0:label,1:{cellWidth:125},2:label},
    body:[['Paket',': '+u.paket,'Penguji',': '+u.penguji],['Kelas',': '+u.kelas,'Waktu',': '+tglUjian(u.waktu)],
      ['Peserta',': '+murid.length+' murid','Lokasi',': '+(u.lokasi||'-')+(u.durasi?' ('+u.durasi+' menit)':'')]]});
  const foot=sekelas&&murid.length?[[{content:'Rata - Rata Pencapaian',colSpan:3+butir.length},
    Math.round(murid.reduce((a,m)=>a+persenUjian(nilai[m.student_id],butir),0)/murid.length)+'%','','']]:undefined;
  const lebar=butir.length>14?[34,18]:[42,22];
  autoTable(doc,{...garis,startY:doc.lastAutoTable.finalY+3,
    columnStyles:{0:{cellWidth:8},1:{halign:'left',cellWidth:lebar[0],fontStyle:'bold'},2:{cellWidth:lebar[1]},[butir.length+3]:{cellWidth:19,fontStyle:'bold'},[butir.length+4]:{cellWidth:18},[butir.length+5]:{cellWidth:26}},
    head:judulKolom(butir),foot,showFoot:'lastPage',footStyles:{fillColor:MUDA,textColor:[20,30,25],fontStyle:'bold'},alternateRowStyles:{fillColor:[247,250,248]},
    body:murid.map((m,i)=>[i+1,m.nama,u.kelompok,...butir.map(b=>nilai[m.student_id]?.[b.id]??'-'),persenUjian(nilai[m.student_id],butir)+'%',m.klasifikasi||'-',m.keterangan||'-'])});
  let y=doc.lastAutoTable.finalY+4;
  if(y>192){doc.addPage(); y=18}
  doc.setFont('helvetica','italic'); doc.setFontSize(8);
  doc.text('Acuan nilai: 0 = tidak bisa, 1 = kurang, 2 = sedang, 3 = baik, 4 = sangat baik.',10,y);
  if(target){autoTable(doc,{...garis,startY:y+2,tableWidth:180,styles:{...garis.styles,halign:'left',fontSize:8,cellPadding:.9},
    head:[['Target materi makna']],body:target.split('\n').map(x=>[x])}); y=doc.lastAutoTable.finalY}
  y+=8; if(y>178){doc.addPage(); y=22}
  doc.setFont('helvetica','normal'); doc.setFontSize(9);
  [['PJP Kelompok','(.......................................)',60],['Penguji',u.penguji,237]].forEach(([j,n,x])=>{
    doc.text(j,x,y,{align:'center'}); doc.text(n,x,y+21,{align:'center'});
  });
}
async function rekapBaru(){
  const doc=await pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});
  doc.logo=new Image(); doc.logo.src='/ppg.png'; await doc.logo.decode();
  return doc;
}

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
