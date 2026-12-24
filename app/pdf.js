// Pustaka PDF dimuat hanya saat dibutuhkan agar aplikasi tetap ringan
const janji={};
export const muat=src=>janji[src]??=new Promise((ok,gagal)=>{const s=document.createElement('script');s.src=src;s.onload=ok;
  s.onerror=()=>{delete janji[src];s.remove();gagal(new Error('Pembuat PDF gagal dimuat, cek internet'))};document.head.appendChild(s)});
export async function pdfBaru(opsi){
  await muat('https://cdn.jsdelivr.net/npm/jspdf@4.0.0/dist/jspdf.umd.min.js');
  return new window.jspdf.jsPDF(opsi);
}
export async function unduhLaporan(el,judul,periode){
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  await muat('https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js');
  doc.setFontSize(16); doc.text(judul,14,16); doc.setFontSize(10); doc.text(periode,14,22);
  let y=30;
  const tabel=o=>{doc.autoTable({startY:y,theme:'grid',styles:{fontSize:8},headStyles:{fillColor:[29,107,79]},...o});y=doc.lastAutoTable.finalY+5};
  for(const bagian of el.querySelectorAll('section.panel')){
    const h=bagian.querySelector('h2');
    if(h){if(y>260){doc.addPage();y=16} doc.setFontSize(12); doc.text(h.textContent,14,y+3); y+=7}
    tabel({html:bagian.querySelector('table')});
    const keg=[...bagian.querySelectorAll('.baris')].map(b=>[b.querySelector('b').textContent,b.querySelector('small').textContent]);
    if(keg.length) tabel({head:[['Kegiatan','Tanggal, guru, kehadiran']],body:keg});
  }
  doc.save(judul+' '+periode+'.pdf');
}
