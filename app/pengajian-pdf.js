// PDF pengajian muda/i: per kegiatan, dan rekap sebulan untuk semua tingkat
import autoTable from 'jspdf-autotable';
import {pdfBaru} from './pdf';

export const TINGKAT={kelompok:'Kelompok',desa:'Desa',daerah:'Daerah'};
export const STATUS={H:'Hadir',I:'Izin',S:'Sakit',A:'Alpa'};
const tgl=t=>new Date(t+'T00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});
export const judulPengajian=(tingkat,kelompok)=>'Pengajian Muda/i '+TINGKAT[tingkat]+(tingkat==='kelompok'&&kelompok?' '+kelompok:'');
const gaya={theme:'grid',styles:{fontSize:8.5,cellPadding:1.3,lineColor:120,lineWidth:.15},headStyles:{fillColor:[29,107,79]}};
function kepala(doc,judul,sub){
  doc.setFont('helvetica','bold'); doc.setFontSize(13); doc.text(judul.toUpperCase(),14,15);
  doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.text(sub,14,21);
}
const urut=(a,b)=>a.kelompok.localeCompare(b.kelompok)||a.nama.localeCompare(b.nama);

// murid: [{id,nama,kelompok}], status: {student_id:'H'}
export async function unduhKegiatan(k,murid,status){
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  const judul=judulPengajian(k.tingkat,k.kelompok), isi=murid.filter(m=>status[m.id]).sort(urut);
  const n=x=>isi.filter(m=>status[m.id]===x).length;
  kepala(doc,judul,tgl(k.tanggal));
  autoTable(doc,{...gaya,startY:26,head:[['No','Nama','Kelompok','Kehadiran']],body:isi.map((m,i)=>[i+1,m.nama,m.kelompok,STATUS[status[m.id]]])});
  autoTable(doc,{...gaya,startY:doc.lastAutoTable.finalY+5,head:[['Hadir','Izin','Sakit','Alpa','Persentase hadir']],
    body:[[n('H'),n('I'),n('S'),n('A'),(isi.length?Math.round(n('H')/isi.length*100):0)+'%']]});
  doc.save(judul.replace('/','-')+' '+k.tanggal+'.pdf');
}

// bagian: [{judul,kegiatan:[{id,tanggal}],murid,hadir:{kegiatanId:{studentId:status}}}], satu halaman per bagian
export async function unduhBulanan(bulan,bagian){
  const doc=await pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});
  const nama=new Date(bulan+'-01T00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
  bagian.forEach((b,i)=>{
    if(i) doc.addPage();
    kepala(doc,b.judul,'Bulan '+nama);
    if(!b.kegiatan.length) return doc.text('Belum ada pengajian pada bulan ini.',14,32);
    const total={H:0,n:0};
    const isi=b.murid.filter(m=>b.kegiatan.some(k=>b.hadir[k.id]?.[m.id])).sort(urut).map((m,no)=>{
      const s=b.kegiatan.map(k=>b.hadir[k.id]?.[m.id]||'-'), n=s.filter(x=>x!=='-').length, h=s.filter(x=>x==='H').length;
      total.H+=h; total.n+=n;
      return [no+1,m.nama,m.kelompok,...s,h,Math.round(h/n*100)+'%'];
    });
    autoTable(doc,{...gaya,startY:26,styles:{...gaya.styles,fontSize:b.kegiatan.length>12?6:8.5,halign:'center'},
      columnStyles:{1:{halign:'left',cellWidth:55},2:{halign:'left',cellWidth:30}},
      head:[['No','Nama','Kelompok',...b.kegiatan.map(k=>k.tanggal.slice(8)),'Hadir','%']],body:isi,
      foot:[[{content:'Rata-rata kehadiran',colSpan:3+b.kegiatan.length},total.H,(total.n?Math.round(total.H/total.n*100):0)+'%']],
      showFoot:'lastPage',footStyles:{fillColor:235,textColor:0}});
    doc.setFontSize(8); doc.text('H = Hadir, I = Izin, S = Sakit, A = Alpa. Angka di judul kolom adalah tanggal.',14,Math.min(doc.lastAutoTable.finalY+5,205));
  });
  doc.save('Pengajian Muda-i '+nama+'.pdf');
}
