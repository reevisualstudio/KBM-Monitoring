// PDF perkembangan anak untuk orang tua
import autoTable from 'jspdf-autotable';
import {pdfBaru} from '../pdf';
import {jenisTampil,persen,namaBulan,total,tercapai} from './data';

const HIJAU=[21,94,61], ABU=[232,236,234];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));

// satu PDF: halaman kehadiran, lalu halaman pencapaian materi
export async function unduhAnak(d){
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  const logo=new Image(); logo.src='/ppg.png'; await logo.decode();
  doc.addImage(logo,'PNG',14,8,24,24);
  const tulis=(t,x,y,uk,tebal,opsi)=>{doc.setFont('helvetica',tebal?'bold':'normal'); doc.setFontSize(uk); doc.text(t,x,y,opsi)};
  doc.setTextColor(...HIJAU); tulis('LAPORAN PERKEMBANGAN SISWA',42,17,15,true);
  doc.setTextColor(20,30,25); tulis('PPG Daerah Bogor Timur',42,23,10,true); tulis('TA '+d.tahun+', semester '+d.semester,42,28,9);
  doc.setDrawColor(...HIJAU); doc.setLineWidth(.9); doc.line(14,35,196,35);
  const gaya={theme:'grid',margin:{left:14,right:14},styles:{fontSize:9,cellPadding:1.6,lineColor:[160,175,168],lineWidth:.15,textColor:[20,30,25]},headStyles:{fillColor:HIJAU,textColor:255}};
  autoTable(doc,{...gaya,startY:39,columnStyles:{0:{fontStyle:'bold',cellWidth:35}},
    body:[['Nama',d.nama],['Kelompok',d.kelompok],['Kelas',d.kelas],['Umur',d.umur==null?'-':d.umur+' tahun']]});
  let y=doc.lastAutoTable.finalY+9;
  const jenis=jenisTampil(d);
  const ruang=t=>{if(y+t>283){doc.addPage(); y=18}};
  const judul=t=>{ruang(24); doc.setTextColor(...HIJAU); tulis(t,14,y,12,true); doc.setTextColor(20,30,25); y+=4};
  const batang=(label,p,warna)=>{
    ruang(7); tulis(doc.splitTextToSize(label,62)[0],14,y+3.6,8.5);
    doc.setFillColor(...ABU); doc.rect(80,y,100,4.8,'F');
    if(p){doc.setFillColor(...warna); doc.rect(80,y,p,4.8,'F')}
    tulis(p==null?'-':p+'%',183,y+3.6,8.5); y+=7;
  };
  {
    judul('Kehadiran per bulan');
    if(!d.bulan.length){tulis('Belum ada data kehadiran.',14,y+4,9); y+=10}
    else{
      const sel=v=>v?v[0]+'/'+v[1]+' ('+persen(v)+'%)':'-';
      autoTable(doc,{...gaya,startY:y,head:[['Bulan',...jenis.map(j=>j[1])]],
        body:d.bulan.map(b=>[namaBulan(b.bulan),...jenis.map(j=>sel(b[j[0]]))]),
        foot:[['Total',...jenis.map(j=>{const t=total(d,j[0]);return sel(t[1]?t:null)})]],footStyles:{fillColor:[237,245,241],textColor:[20,30,25]}});
      y=doc.lastAutoTable.finalY+8;
      judul('Grafik kehadiran');
      for(const b of d.bulan){
        ruang(8+jenis.filter(j=>b[j[0]]).length*7); tulis(namaBulan(b.bulan),14,y+4,9.5,true); y+=6;
        for(const [k,label,warna] of jenis) if(b[k]) batang(label,persen(b[k]),rgb(warna));
        y+=2;
      }
    }
  }
  doc.addPage(); y=18;
  doc.setTextColor(20,30,25); tulis(d.nama+' | '+d.kelas+' | Kelompok '+d.kelompok,14,y,10,true); y+=9;
  {
    judul('Pencapaian materi per bulan');
    if(!d.bulanan.length){tulis('Belum ada penilaian materi dari guru.',14,y+4,9); y+=10}
    for(const b of d.bulanan){
      ruang(14); tulis(namaBulan(b.bulan),14,y+4,9.5,true); y+=6;
      for(const m of b.materi) batang(m.judul,m.nilai,m.nilai>=70?HIJAU:[217,154,30]);
      y+=2;
    }
    y+=6; ruang(50);
    judul('Hasil evaluasi semester (ujian)');
    if(!d.materi.length) tulis('Belum ada hasil ujian pada semester ini.',14,y+4,9);
    else{
      autoTable(doc,{...gaya,startY:y,columnStyles:{0:{cellWidth:10,halign:'center'},2:{cellWidth:22,halign:'center'},3:{cellWidth:34}},
        head:[['No','Materi','Nilai','Keterangan']],body:d.materi.map((m,i)=>[i+1,m.judul,m.nilai==null?'-':m.nilai+'%',m.nilai==null?'Belum dinilai':m.nilai>=70?'Tercapai':'Belum tercapai'])});
      y=doc.lastAutoTable.finalY+8;
      judul('Grafik pencapaian');
      batang('Materi tercapai',tercapai(d),HIJAU);
      d.materi.forEach((m,i)=>batang((i+1)+'. '+m.judul,m.nilai??0,m.nilai>=70?HIJAU:[217,154,30]));
    }
  }
  const hal=doc.getNumberOfPages();
  for(let i=1;i<=hal;i++){doc.setPage(i); tulis('Halaman '+i+' dari '+hal,196,291,7,false,{align:'right'})}
  doc.save('Perkembangan '+d.nama+'.pdf');
}
