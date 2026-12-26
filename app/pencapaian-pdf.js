// PDF pencapaian materi satu anak: tabel per materi dan grafik persentase
import autoTable from 'jspdf-autotable';
import {db} from './client';
import {pdfBaru} from './pdf';

const KKM=70;
const HIJAU=[29,107,79], JINGGA=[217,164,65], ABU=[232,236,234];
const tgl=t=>t?new Date(t).toLocaleDateString('id-ID'):'-';

export async function unduhPencapaian(s,kelas,dari,sampai){
  const c=db();
  const [m,p]=await Promise.all([
    c.from('materials').select('id,title,target_date,material_classes!inner(class_id)').eq('material_classes.class_id',kelas.class_id).order('target_date').order('title'),
    c.from('presensi').select('nilai,kegiatan!inner(tanggal,material_id)').eq('student_id',s.id)
      .gte('kegiatan.tanggal',dari||'1900-01-01').lte('kegiatan.tanggal',sampai||'2999-12-31')]);
  if(m.error||p.error) throw m.error||p.error;
  if(!m.data.length) throw new Error('Belum ada materi untuk kelas anak ini');
  const nilai={};
  for(const x of [...p.data].sort((a,b)=>a.kegiatan.tanggal.localeCompare(b.kegiatan.tanggal)))
    if(x.nilai!=null&&x.kegiatan.material_id) nilai[x.kegiatan.material_id]=x.nilai; // nilai terbaru dipakai
  const materi=m.data.map((x,i)=>({no:i+1,judul:x.title,target:x.target_date,n:nilai[x.id]??null}));
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  await gambarPencapaian(doc,{nama:s.full_name,kelompok:s.groups?.name,kelas:kelas.classes?.name,periode:tgl(dari)+' sampai '+tgl(sampai),materi});
  doc.save('Pencapaian materi '+s.full_name+'.pdf');
}

// menggambar lembar pencapaian pada halaman doc yang sedang aktif (dipakai juga oleh raport)
export async function gambarPencapaian(doc,{nama,kelompok,kelas,periode,materi,labelTanggal='Target'}){
  const tercapai=materi.filter(x=>x.n!=null&&x.n>=KKM).length;
  const persen=materi.length?Math.round(tercapai/materi.length*100):0;
  const rata=materi.length?Math.round(materi.reduce((a,x)=>a+(x.n||0),0)/materi.length):0;
  const logo=new Image(); logo.src='/ppg.png'; await logo.decode();
  doc.addImage(logo,'PNG',14,10,22,22);
  doc.setFont('helvetica','bold'); doc.setFontSize(15); doc.text('PENCAPAIAN MATERI',40,18);
  doc.setFontSize(10); doc.text('PPG Daerah Bogor Timur, Kelompok '+(kelompok||'-'),40,24);
  doc.setFont('helvetica','normal');
  doc.text('Nama : '+nama,14,40,{maxWidth:120}); doc.text('Kelas : '+(kelas||'-'),14,46);
  doc.text('Periode : '+periode,14,52);
  autoTable(doc,{startY:57,margin:{left:14,right:14},theme:'grid',styles:{fontSize:9},headStyles:{fillColor:HIJAU},
    columnStyles:{0:{cellWidth:10},2:{cellWidth:24},3:{cellWidth:16,halign:'center'},4:{cellWidth:24,halign:'center'},5:{cellWidth:28}},
    head:[['No','Materi',labelTanggal,'Nilai','Pencapaian','Keterangan']],
    body:materi.map(x=>[x.no,x.judul,tgl(x.target),x.n??'-',(x.n||0)+'%',x.n==null?'Belum dinilai':x.n>=KKM?'Tercapai':'Belum tercapai'])});

  let y=doc.lastAutoTable.finalY+10;
  const ruang=t=>{if(y+t>285){doc.addPage(); y=18}};
  const batang=(label,nilai,warna)=>{
    ruang(9);
    doc.setFontSize(8.5); doc.setFont('helvetica','normal');
    doc.text(doc.splitTextToSize(label,62)[0],14,y+4);
    doc.setFillColor(...ABU); doc.rect(80,y,100,5.5,'F');
    if(nilai){doc.setFillColor(...warna); doc.rect(80,y,nilai,5.5,'F')}
    doc.text(nilai+'%',183,y+4); y+=9;
  };
  ruang(40);
  doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.text('Grafik keseluruhan',14,y); y+=5;
  batang('Materi tercapai ('+tercapai+' dari '+materi.length+')',persen,HIJAU);
  batang('Rata-rata nilai semua materi',rata,HIJAU);
  y+=5; ruang(20);
  doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.text('Grafik per materi',14,y); y+=5;
  for(const x of materi) batang(x.no+'. '+x.judul,x.n||0,x.n>=KKM?HIJAU:JINGGA);
  ruang(8); doc.setFontSize(8); doc.text('Hijau: tercapai (nilai minimal '+KKM+'). Kuning: belum tercapai. Belum dinilai dihitung 0%.',14,y+3);
}
