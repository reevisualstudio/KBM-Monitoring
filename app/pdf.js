// Pustaka PDF terpasang di aplikasi (lihat package.json), dimuat saat dibutuhkan
import autoTable from 'jspdf-autotable';
export async function pdfBaru(opsi){
  const {jsPDF}=await import('jspdf');
  return new jsPDF(opsi);
}
export async function unduhLaporan(el,judul,periode){
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  doc.setFontSize(16); doc.text(judul,14,16); doc.setFontSize(10); doc.text(periode,14,22);
  let y=30;
  const tabel=o=>{autoTable(doc,{startY:y,theme:'grid',styles:{fontSize:8},headStyles:{fillColor:[29,107,79]},...o});y=doc.lastAutoTable.finalY+5};
  for(const bagian of el.querySelectorAll('section.panel')){
    const h=bagian.querySelector('h2');
    if(h){if(y>260){doc.addPage();y=16} doc.setFontSize(12); doc.text(h.textContent,14,y+3); y+=7}
    tabel({html:bagian.querySelector('table')});
    const keg=[...bagian.querySelectorAll('.baris')].map(b=>[b.querySelector('b').textContent,b.querySelector('small').textContent]);
    if(keg.length) tabel({head:[['Kegiatan','Tanggal, guru, kehadiran']],body:keg});
  }
  doc.save(judul+' '+periode+'.pdf');
}
