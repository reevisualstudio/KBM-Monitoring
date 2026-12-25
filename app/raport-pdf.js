// PDF raport per siswa (A4 berdiri), susunannya mengikuti lembar raport PPG Bogor Timur
import autoTable from 'jspdf-autotable';
import {db} from './client';
import {pdfBaru} from './pdf';
import {gambarPencapaian} from './pencapaian-pdf';

// nilai dari guru (0-100) diubah ke skala raport 0-4
export const SKALA=['BELUM HAFAL','KURANG','CUKUP','BAIK','SANGAT BAIK'];
export function rentang(tahun,semester){
  const y=Number(tahun.slice(0,4));
  return semester===1?[y+'-07-01',y+'-12-31']:[(y+1)+'-01-01',(y+1)+'-06-30'];
}

export async function dataRaport(s,kelas,tahun,semester){
  const c=db(), [dari,sampai]=rentang(tahun,semester);
  const [m,p,n]=await Promise.all([
    c.from('materials').select('id,title,target_date,material_classes!inner(class_id)').eq('material_classes.class_id',kelas.class_id).order('target_date').order('title'),
    c.from('presensi').select('status,nilai,kegiatan!inner(tanggal,material_id)').eq('student_id',s.id).gte('kegiatan.tanggal',dari).lte('kegiatan.tanggal',sampai),
    c.from('raport_catatan').select('akhlak,catatan,catatan_materi').eq('student_id',s.id).eq('tahun',tahun).eq('semester',semester).maybeSingle()]);
  const e=m.error||p.error||n.error; if(e) throw e;
  const nilai={};
  for(const x of [...p.data].sort((a,b)=>a.kegiatan.tanggal.localeCompare(b.kegiatan.tanggal)))
    if(x.nilai!=null&&x.kegiatan.material_id) nilai[x.kegiatan.material_id]=x.nilai; // nilai terbaru dipakai
  const materi=m.data
    .filter(x=>x.id in nilai||!x.target_date||(x.target_date>=dari&&x.target_date<=sampai))
    .map(x=>({id:x.id,target:x.target_date,judul:x.title,ket:n.data?.catatan_materi?.[x.id]||'',skala:x.id in nilai?Math.round(nilai[x.id]/25):null}));
  const dinilai=materi.filter(x=>x.skala!=null);
  return {materi,
    rata:dinilai.length?Math.round(dinilai.reduce((a,x)=>a+x.skala,0)/(dinilai.length*4)*100)+'%':'-',
    hadir:p.data.length?Math.round(p.data.filter(x=>x.status==='H').length/p.data.length*100)+'%':'-',
    akhlak:n.data?.akhlak||'', catatan:n.data?.catatan||''};
}

// bingkai batik kawung, digambar sebagai vektor agar tetap tajam saat dicetak
function bingkaiBatik(doc){
  doc.setDrawColor(0); doc.setFillColor(0);
  doc.setLineWidth(.6); doc.rect(8,8,194,281);
  doc.setLineWidth(.25); doc.rect(15,15,180,267);
  doc.setLineWidth(.2);
  const kelopak=(x,y,ax,ay)=>{ // satu daun kawung mengarah diagonal
    const dx=ax*2.5, dy=ay*2.5, px=-ay*.95, py=ax*.95;
    doc.lines([[dx*.2+px,dy*.2+py,dx*.8+px,dy*.8+py,dx,dy],[-dx*.2-px,-dy*.2-py,-dx*.8-px,-dy*.8-py,-dx,-dy]],x+ax*.35,y+ay*.35,[1,1],'S',true);
  };
  const motif=(x,y)=>{for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]) kelopak(x,y,a,b); doc.circle(x,y,.3,'F')};
  const sisi=(panjang,n,titik)=>{const j=panjang/n; for(let i=0;i<n;i++){motif(...titik(i*j)); doc.circle(...titik((i+.5)*j),.4,'F')}};
  sisi(187,31,d=>[11.5+d,11.5]); sisi(274,45,d=>[198.5,11.5+d]);
  sisi(187,31,d=>[198.5-d,285.5]); sisi(274,45,d=>[11.5,285.5-d]);
}

async function gambarRaport(doc,s,kelas,d,{tahun,semester,pjp,wali}){
  const logo=new Image(); logo.src='/ppg.png'; await logo.decode();
  const tengah=(t,y,u)=>{doc.setFontSize(u);doc.text(t,105,y,{align:'center'})};
  const gaya={theme:'grid',styles:{font:'times',fontSize:9.5,textColor:0,lineColor:0,lineWidth:.2,cellPadding:1},
    headStyles:{fillColor:255,textColor:0,fontStyle:'bold',halign:'center'}};
  doc.addImage(logo,'PNG',95,20,20,20);
  doc.setFont('times','bold');
  tengah('PPG DAERAH BOGOR TIMUR',45,12);
  tengah('LAPORAN HASIL PENCAPAIAN MATERI GENERUS',50.5,13);
  tengah('KELOMPOK '+(s.groups?.name||'-').toUpperCase(),56,13);
  doc.setFont('times','normal'); doc.setFontSize(11);
  doc.text('NAMA',26,64); doc.text('KELAS',26,70); doc.text('SEMESTER',135,64); doc.text('TA',135,70);
  doc.text(': '+s.full_name.toUpperCase(),47,64,{maxWidth:84}); doc.text(': '+kelas.nama.toUpperCase(),47,70,{maxWidth:84});
  doc.text(': '+(semester===1?'1 (GANJIL)':'2 (GENAP)'),160,64); doc.text(': '+tahun,160,70);
  autoTable(doc,{...gaya,startY:74,margin:{left:24,right:24,top:45,bottom:30},
    columnStyles:{0:{cellWidth:11,halign:'center'},2:{cellWidth:18,halign:'center'},3:{cellWidth:52,halign:'center'}},
    head:[['NO','MATERI PELAJARAN','NILAI','KETERANGAN']],
    body:d.materi.length?d.materi.map((x,i)=>[i+1,x.judul,x.skala??'-',(x.skala==null?'BELUM DINILAI':SKALA[x.skala])+(x.ket?'\n'+x.ket:'')])
      :[['-','Belum ada materi untuk kelas ini','-','-']],
    foot:[[{content:'RATA - RATA',colSpan:2},d.rata,'']],showFoot:'lastPage',
    footStyles:{fillColor:255,textColor:0,fontStyle:'bold',halign:'center'}});
  let y=doc.lastAutoTable.finalY+5;
  if(y>170){doc.addPage(); y=45} // bagian bawah butuh sekitar 120 mm
  autoTable(doc,{...gaya,startY:y,margin:{left:24},tableWidth:66,styles:{...gaya.styles,halign:'center'},
    head:[['KEHADIRAN','AKHLAQ']],body:[[d.hadir,d.akhlak||'-']]});
  autoTable(doc,{...gaya,startY:y,margin:{left:126},tableWidth:60,styles:{...gaya.styles,halign:'center'},
    head:[['SKALA','KETERANGAN']],body:[1,2,3,4].map(i=>[i,SKALA[i]])});
  y=doc.lastAutoTable.finalY+6;
  doc.setFont('times','bolditalic'); doc.text('CATATAN :',24,y);
  doc.setFont('times','normal'); doc.rect(24,y+2,162,26);
  doc.text(doc.splitTextToSize(d.catatan,152).slice(0,5),29,y+8);
  y+=34;
  doc.text('Cileungsi, '+new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}),186,y,{align:'right'});
  [['Orang Tua','.......................',47],['PJP Kelompok',pjp,105],['Wali Kelas',wali,162]].forEach(([judul,nama,x])=>{
    doc.text(judul,x,y+7,{align:'center'}); doc.text(nama||'.......................',x,y+27,{align:'center',maxWidth:52});
  });
  for(let i=1;i<=doc.getNumberOfPages();i++){doc.setPage(i); bingkaiBatik(doc)}
}

export async function unduhRaport(s,kelas,{tahun,semester,pjp,wali,jenis='raport'}){ // jenis: raport, grafik, keduanya
  const d=await dataRaport(s,kelas,tahun,semester);
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  if(jenis!=='grafik') await gambarRaport(doc,s,kelas,d,{tahun,semester,pjp,wali});
  if(jenis!=='raport'){
    if(jenis==='keduanya') doc.addPage();
    const periode='TA '+tahun+', semester '+semester;
    await gambarPencapaian(doc,{nama:s.full_name,kelompok:s.groups?.name,kelas:kelas.nama,periode,
      materi:d.materi.map((x,i)=>({no:i+1,judul:x.judul,target:x.target,n:x.skala==null?null:x.skala*25}))});
  }
  const depan={raport:'Raport ',grafik:'Grafik pencapaian ',keduanya:'Raport dan grafik '}[jenis];
  doc.save(depan+s.full_name+' '+tahun.replace('/','-')+' semester '+semester+'.pdf');
}
