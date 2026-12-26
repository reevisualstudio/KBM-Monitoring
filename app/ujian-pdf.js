// PDF laporan ujian, susunannya mengikuti lembar Excel Penguji
import autoTable from 'jspdf-autotable';
import {pdfBaru} from './pdf';

export const persenUjian=(nilai,butir)=>butir.length?Math.round(butir.reduce((a,b)=>a+(nilai?.[b.id]??0),0)/(butir.length*4)*100):0;
export const tglUjian=t=>new Date(t).toLocaleString('id-ID',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});

const HIJAU=[29,107,79];
export async function unduhUjian(u,butir,murid,nilai,target){
  const doc=await pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});
  const logo=new Image(); logo.src='/ppg.png'; await logo.decode();
  const garis={theme:'grid',margin:{left:12,right:12,top:14,bottom:14},styles:{fontSize:8,cellPadding:1.6,lineColor:120,lineWidth:.15,textColor:20,valign:'middle'},
    headStyles:{fillColor:HIJAU,textColor:255,halign:'center',fontStyle:'bold'}};
  const tengah=(t,y,uk,tebal)=>{doc.setFont('helvetica',tebal?'bold':'normal'); doc.setFontSize(uk); doc.text(t,148.5,y,{align:'center'})};
  doc.addImage(logo,'PNG',12,8,20,20);
  tengah('PPG DAERAH BOGOR TIMUR',13,10,true);
  tengah('REKAPITULASI HASIL EVALUASI PEMBELAJARAN (UJIAN)',19,14,true);
  tengah('KELOMPOK '+String(u.kelompok).toUpperCase(),25,11,true);
  doc.setDrawColor(...HIJAU); doc.setLineWidth(.8); doc.line(12,31,285,31);
  const rata=murid.length?Math.round(murid.reduce((a,m)=>a+persenUjian(nilai[m.student_id],butir),0)/murid.length):0;
  const teks={fontStyle:'bold'};
  autoTable(doc,{startY:34,theme:'plain',margin:{left:12,right:12},styles:{fontSize:9,cellPadding:.7},
    columnStyles:{0:{...teks,cellWidth:28},1:{cellWidth:118},2:{...teks,cellWidth:28}},
    body:[['Paket materi',': '+u.paket,'Lokasi',': '+(u.lokasi||'-')],['Kelas',': '+u.kelas,'Waktu',': '+tglUjian(u.waktu)],
      ['Penguji',': '+u.penguji,'Durasi',': '+(u.durasi?u.durasi+' menit':'-')]]});
  // materi diberi nomor supaya kolom ringkas; keterangannya ada di tabel bawah
  autoTable(doc,{...garis,startY:doc.lastAutoTable.finalY+3,styles:{...garis.styles,halign:'center',fontSize:butir.length>14?7:8},
    columnStyles:{0:{cellWidth:9},1:{halign:'left',cellWidth:52},[butir.length+4]:{halign:'left',cellWidth:42}},
    head:[[{content:'No',rowSpan:2},{content:'Nama Murid',rowSpan:2},{content:'Nilai per materi',colSpan:butir.length},{content:'%',rowSpan:2},{content:'Klasifikasi',rowSpan:2},{content:'Keterangan',rowSpan:2}],
      butir.map((b,i)=>String(i+1))],
    body:murid.map((m,i)=>[i+1,m.nama,...butir.map(b=>nilai[m.student_id]?.[b.id]??'-'),persenUjian(nilai[m.student_id],butir)+'%',m.klasifikasi||'-',m.keterangan||'-']),
    foot:[[{content:'Rata-rata pencapaian kelas',colSpan:2+butir.length},rata+'%',{content:'',colSpan:2}]],showFoot:'lastPage',
    footStyles:{fillColor:[235,242,239],textColor:20,fontStyle:'bold',halign:'center'},alternateRowStyles:{fillColor:[248,250,249]}});
  // daftar materi dalam dua kolom
  const separuh=Math.ceil(butir.length/2);
  autoTable(doc,{...garis,startY:doc.lastAutoTable.finalY+5,styles:{...garis.styles,cellPadding:.8},columnStyles:{0:{cellWidth:10,halign:'center'},1:{cellWidth:126.5},2:{cellWidth:10,halign:'center'}},
    head:[['No','Materi yang diujikan','No','Materi yang diujikan']],
    body:Array.from({length:separuh},(_,i)=>[i+1,butir[i].nama,butir[i+separuh]?i+separuh+1:'',butir[i+separuh]?.nama||''])});
  let y=doc.lastAutoTable.finalY+4;
  doc.setFont('helvetica','italic'); doc.setFontSize(8);
  if(y>195){doc.addPage(); y=18}
  doc.text('Acuan nilai: 0 = tidak bisa, 1 = kurang, 2 = sedang, 3 = baik, 4 = sangat baik.',12,y);
  if(target){
    autoTable(doc,{...garis,startY:y+2,styles:{...garis.styles,cellPadding:.8},head:[['Target materi makna']],body:target.split('\n').map(x=>[x])}); y=doc.lastAutoTable.finalY;
  }
  y+=7; if(y>180){doc.addPage(); y=22}
  doc.setFont('helvetica','normal'); doc.setFontSize(9);
  [['PJP Kelompok','(.......................................)',60],['Penguji',u.penguji,237]].forEach(([j,n,x])=>{
    doc.text(j,x,y,{align:'center'}); doc.text(n,x,y+19,{align:'center'});
  });
  const hal=doc.getNumberOfPages();
  for(let i=1;i<=hal;i++){doc.setPage(i); doc.setFontSize(7); doc.text('Halaman '+i+' dari '+hal,285,204,{align:'right'})}
  doc.save('Ujian '+u.paket+' '+u.kelas+' '+u.kelompok+'.pdf');
}

export async function unduhDaftarPenguji(list){
  const doc=await pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});
  doc.setFontSize(13); doc.text('LEMBAR DAFTAR PENGUJI EVALUASI KBM',14,14);
  autoTable(doc,{startY:20,theme:'grid',styles:{fontSize:8},headStyles:{fillColor:[29,107,79]},
    head:[['No','Nama Kelas','Kelompok','Paket','Total Siswa','Yang Sudah','Nama Penguji','Lokasi','Waktu','Durasi']],
    body:list.map((u,i)=>[i+1,u.kelas,u.kelompok,u.paket,u.total,u.sudah,u.penguji,u.lokasi||'-',tglUjian(u.waktu),u.durasi?u.durasi+' mnt':'-'])});
  doc.save('Daftar penguji evaluasi KBM.pdf');
}
