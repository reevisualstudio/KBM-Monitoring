// PDF raport per siswa (A4 berdiri), susunannya mengikuti lembar raport PPG Bogor Timur
import autoTable from 'jspdf-autotable';
import {db} from './client';
import {pdfBaru} from './pdf';

// nilai dari guru (0-100) diubah ke skala raport 0-4
export const SKALA=['BELUM HAFAL','KURANG','CUKUP','BAIK','SANGAT BAIK'];
export function rentang(tahun,semester){
  const y=Number(tahun.slice(0,4));
  return semester===1?[y+'-07-01',y+'-12-31']:[(y+1)+'-01-01',(y+1)+'-06-30'];
}

async function dataRaport(s,kelas,tahun,semester){
  const c=db(), [dari,sampai]=rentang(tahun,semester);
  const [m,p,n]=await Promise.all([
    c.from('materials').select('id,title,target_date,material_classes!inner(class_id)').eq('material_classes.class_id',kelas.class_id).order('target_date').order('title'),
    c.from('presensi').select('status,nilai,kegiatan!inner(tanggal,material_id)').eq('student_id',s.id).gte('kegiatan.tanggal',dari).lte('kegiatan.tanggal',sampai),
    c.from('raport_catatan').select('akhlak,catatan').eq('student_id',s.id).eq('tahun',tahun).eq('semester',semester).maybeSingle()]);
  const e=m.error||p.error||n.error; if(e) throw e;
  const nilai={};
  for(const x of [...p.data].sort((a,b)=>a.kegiatan.tanggal.localeCompare(b.kegiatan.tanggal)))
    if(x.nilai!=null&&x.kegiatan.material_id) nilai[x.kegiatan.material_id]=x.nilai; // nilai terbaru dipakai
  const materi=m.data
    .filter(x=>x.id in nilai||!x.target_date||(x.target_date>=dari&&x.target_date<=sampai))
    .map(x=>({judul:x.title,skala:x.id in nilai?Math.round(nilai[x.id]/25):null}));
  const dinilai=materi.filter(x=>x.skala!=null);
  return {materi,
    rata:dinilai.length?Math.round(dinilai.reduce((a,x)=>a+x.skala,0)/(dinilai.length*4)*100)+'%':'-',
    hadir:p.data.length?Math.round(p.data.filter(x=>x.status==='H').length/p.data.length*100)+'%':'-',
    akhlak:n.data?.akhlak||'-', catatan:n.data?.catatan||''};
}

export async function unduhRaport(s,kelas,{tahun,semester,pjp,wali}){
  const d=await dataRaport(s,kelas,tahun,semester);
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  const logo=new Image(); logo.src='/ppg.png'; await logo.decode();
  const tengah=(t,y,u)=>{doc.setFontSize(u);doc.text(t,105,y,{align:'center'})};
  const gaya={theme:'grid',styles:{font:'times',fontSize:10,textColor:0,lineColor:0,lineWidth:.2,cellPadding:1.4},
    headStyles:{fillColor:255,textColor:0,fontStyle:'bold',halign:'center'}};
  doc.addImage(logo,'PNG',94,8,22,22);
  doc.setFont('times','bold');
  tengah('PPG DAERAH BOGOR TIMUR',36,12);
  tengah('LAPORAN HASIL PENCAPAIAN MATERI GENERUS',42,13);
  tengah('KELOMPOK '+(s.groups?.name||'-').toUpperCase(),48,13);
  doc.setFont('times','normal'); doc.setFontSize(11);
  doc.text('NAMA',16,58); doc.text('KELAS',16,64); doc.text('SEMESTER',138,58); doc.text('TA',138,64);
  doc.text(': '+s.full_name.toUpperCase(),38,58,{maxWidth:96}); doc.text(': '+kelas.nama.toUpperCase(),38,64,{maxWidth:96});
  doc.text(': '+(semester===1?'1 (GANJIL)':'2 (GENAP)'),163,58); doc.text(': '+tahun,163,64);
  autoTable(doc,{...gaya,startY:70,margin:{left:16,right:16},
    columnStyles:{0:{cellWidth:12,halign:'center'},2:{cellWidth:20,halign:'center'},3:{cellWidth:40,halign:'center'}},
    head:[['NO','MATERI PELAJARAN','NILAI','KETERANGAN']],
    body:d.materi.length?d.materi.map((x,i)=>[i+1,x.judul,x.skala??'-',x.skala==null?'BELUM DINILAI':SKALA[x.skala]])
      :[['-','Belum ada materi untuk kelas ini','-','-']],
    foot:[[{content:'RATA - RATA',colSpan:2},d.rata,'']],showFoot:'lastPage',
    footStyles:{fillColor:255,textColor:0,fontStyle:'bold',halign:'center'}});
  let y=doc.lastAutoTable.finalY+7;
  if(y>170){doc.addPage(); y=18} // bagian bawah butuh sekitar 120 mm
  autoTable(doc,{...gaya,startY:y,margin:{left:16},tableWidth:70,styles:{...gaya.styles,halign:'center'},
    head:[['KEHADIRAN','AKHLAQ']],body:[[d.hadir,d.akhlak]]});
  autoTable(doc,{...gaya,startY:y,margin:{left:134},tableWidth:60,styles:{...gaya.styles,halign:'center'},
    head:[['SKALA','KETERANGAN']],body:[1,2,3,4].map(i=>[i,SKALA[i]])});
  y=doc.lastAutoTable.finalY+8;
  doc.setFont('times','bolditalic'); doc.text('CATATAN :',16,y);
  doc.setFont('times','normal'); doc.rect(16,y+2,178,34);
  doc.text(doc.splitTextToSize(d.catatan,168).slice(0,7),21,y+9);
  y+=44;
  doc.text('Cileungsi, '+new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}),194,y,{align:'right'});
  [['Orang Tua','.......................',36],['PJP Kelompok',pjp,105],['Wali Kelas',wali,170]].forEach(([judul,nama,x])=>{
    doc.text(judul,x,y+9,{align:'center'}); doc.text(nama||'.......................',x,y+36,{align:'center',maxWidth:58});
  });
  doc.save('Raport '+s.full_name+' '+tahun.replace('/','-')+' semester '+semester+'.pdf');
}
