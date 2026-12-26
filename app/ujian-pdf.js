// PDF laporan ujian, susunannya mengikuti lembar Excel Penguji
import autoTable from 'jspdf-autotable';
import {pdfBaru} from './pdf';

export const persenUjian=(nilai,butir)=>butir.length?Math.round(butir.reduce((a,b)=>a+(nilai?.[b.id]??0),0)/(butir.length*4)*100):0;
export const tglUjian=t=>new Date(t).toLocaleString('id-ID',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});

export async function unduhUjian(u,butir,murid,nilai,target){
  const doc=await pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});
  doc.setFontSize(13); doc.text('REKAPITULASI PENCAPAIAN TARGET KBM (UJIAN)',14,13);
  doc.setFontSize(9);
  doc.text(['Paket : '+u.paket+'     Kelas : '+u.kelas+'     Kelompok : '+u.kelompok,
    'Penguji : '+u.penguji+'     Lokasi : '+(u.lokasi||'-'),
    'Waktu : '+tglUjian(u.waktu)+'     Durasi : '+(u.durasi?u.durasi+' menit':'-'),
    'Acuan nilai : tidak bisa 0, kurang 1, sedang 2, baik 3, sangat baik 4'],14,19);
  const rata=murid.length?Math.round(murid.reduce((a,m)=>a+persenUjian(nilai[m.student_id],butir),0)/murid.length):0;
  autoTable(doc,{startY:37,theme:'grid',margin:{left:10,right:10},
    styles:{fontSize:butir.length>12?6:7.5,cellPadding:1,halign:'center',valign:'middle',lineColor:90,lineWidth:.15},
    headStyles:{fillColor:[29,107,79]},columnStyles:{0:{cellWidth:7},1:{halign:'left',cellWidth:36}},
    head:[['No','Nama',...butir.map(b=>b.nama),'%','Klasifikasi','Keterangan']],
    body:murid.map((m,i)=>[i+1,m.nama,...butir.map(b=>nilai[m.student_id]?.[b.id]??'-'),persenUjian(nilai[m.student_id],butir)+'%',m.klasifikasi||'',m.keterangan||'']),
    foot:[[{content:'Rata-rata pencapaian',colSpan:2+butir.length},rata+'%','','']],showFoot:'lastPage',footStyles:{fillColor:235,textColor:0}});
  if(target) autoTable(doc,{startY:doc.lastAutoTable.finalY+5,theme:'grid',margin:{left:10},tableWidth:170,styles:{fontSize:8},
    headStyles:{fillColor:[29,107,79]},head:[['Target materi makna']],body:target.split('\n').map(x=>[x])});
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
