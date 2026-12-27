// Riwayat nilai satu anak, dikelompokkan per kelas yang pernah diikuti
import autoTable from 'jspdf-autotable';
import {db} from './client';
import {pdfBaru} from './pdf';

const HIJAU=[21,94,61], ABU=[232,236,234];
const tgl=t=>t?new Date(t).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'-';
const rata=l=>l.length?Math.round(l.reduce((a,x)=>a+x.nilai,0)/l.length):null;
const cek=r=>{if(r.error) throw r.error; return r.data};
async function semua(buat){
  let h=[];
  for(let i=0;;i+=1000){const d=cek(await buat().range(i,i+999)); h=h.concat(d); if(d.length<1000) return h}
}

export async function ambilRiwayat(s){
  const c=db();
  const [anggota,presensi,daftar,ikut]=await Promise.all([
    c.from('class_students').select('class_id,start_date,end_date,classes(name)').eq('student_id',s.id).order('start_date').then(cek),
    semua(()=>c.from('presensi').select('kegiatan_id,nilai,kegiatan!inner(tanggal,class_id,material_id,classes(name))').eq('student_id',s.id).not('nilai','is',null).order('kegiatan_id')),
    c.rpc('ujian_daftar').then(cek),
    c.from('ujian_peserta').select('ujian_id,klasifikasi').eq('student_id',s.id).then(cek)]);
  const kelas={};
  const ambil=nama=>kelas[nama]??={nama,mulai:null,selesai:null,aktif:false,harian:{},ujian:[],tanggal:[]};
  for(const a of anggota){
    const k=ambil(a.classes?.name||'-');
    if(!k.mulai||a.start_date<k.mulai) k.mulai=a.start_date;
    if(!a.end_date) k.aktif=true; else if(!k.selesai||a.end_date>k.selesai) k.selesai=a.end_date;
  }
  // nilai harian guru: nilai terbaru tiap materi di kelas itu
  const idMateri=[...new Set(presensi.map(x=>x.kegiatan.material_id).filter(Boolean))];
  const judul=idMateri.length?cek(await c.from('materials').select('id,title').in('id',idMateri)):[];
  for(const x of [...presensi].sort((a,b)=>a.kegiatan.tanggal.localeCompare(b.kegiatan.tanggal))){
    const g=x.kegiatan; if(!g.material_id) continue;
    const k=ambil(g.classes?.name||'-'); k.tanggal.push(g.tanggal);
    k.harian[g.material_id]={judul:judul.find(m=>m.id===g.material_id)?.title||'-',nilai:x.nilai,tanggal:g.tanggal};
  }
  // hasil ujian penguji, memakai nama kelas saat diuji
  const punya=daftar.filter(u=>ikut.some(x=>x.ujian_id===u.id));
  if(punya.length){
    const [n,butir]=await Promise.all([
      semua(()=>c.from('ujian_nilai').select('ujian_id,butir_id,nilai').eq('student_id',s.id).in('ujian_id',punya.map(u=>u.id)).order('ujian_id').order('butir_id')),
      c.from('ujian_butir').select('id,paket_id,urutan,nama').in('paket_id',[...new Set(punya.map(u=>u.paket_id))]).order('urutan').then(cek)]);
    for(const u of [...punya].sort((a,b)=>new Date(a.waktu)-new Date(b.waktu))){
      const isi=butir.filter(b=>b.paket_id===u.paket_id).map(b=>({judul:b.nama,v:n.find(x=>x.ujian_id===u.id&&x.butir_id===b.id)?.nilai}));
      if(!isi.some(x=>x.v!=null)) continue;
      const k=ambil(u.kelas); k.tanggal.push(u.waktu.slice(0,10));
      k.ujian.push({paket:u.paket,waktu:u.waktu,penguji:u.penguji,klasifikasi:ikut.find(x=>x.ujian_id===u.id).klasifikasi,
        materi:isi.map(x=>({judul:x.judul,nilai:(x.v??0)*25}))});
    }
  }
  return Object.values(kelas).map(k=>{
    const harian=Object.values(k.harian), semuaUjian=k.ujian.flatMap(u=>u.materi);
    return {...k,harian,mulai:k.mulai||[...k.tanggal].sort()[0]||null,rataHarian:rata(harian),rataUjian:rata(semuaUjian)};
  }).sort((a,b)=>String(a.mulai).localeCompare(String(b.mulai)));
}
export const periodeKelas=k=>tgl(k.mulai)+' - '+(k.aktif?'sekarang':tgl(k.selesai));

export async function unduhRiwayat(s,riwayat){
  const doc=await pdfBaru({unit:'mm',format:'a4'});
  const logo=new Image(); logo.src='/ppg.png'; await logo.decode();
  doc.addImage(logo,'PNG',14,8,24,24);
  const tulis=(t,x,y,uk,tebal,o)=>{doc.setFont('helvetica',tebal?'bold':'normal'); doc.setFontSize(uk); doc.text(t,x,y,o)};
  doc.setTextColor(...HIJAU); tulis('RIWAYAT NILAI PENCAPAIAN MATERI',42,18,15,true);
  doc.setTextColor(20,30,25); tulis('PPG Daerah Bogor Timur, Kelompok '+(s.kelompok||'-'),42,25,10,true);
  doc.setDrawColor(...HIJAU); doc.setLineWidth(.9); doc.line(14,35,196,35);
  const gaya={theme:'grid',margin:{left:14,right:14,bottom:16},styles:{fontSize:8.5,cellPadding:1.5,lineColor:[160,175,168],lineWidth:.15,textColor:[20,30,25]},headStyles:{fillColor:HIJAU,textColor:255}};
  const p=v=>v==null?'-':v+'%';
  tulis('Nama : '+s.nama,14,43,10,true);
  autoTable(doc,{...gaya,startY:47,head:[['Kelas','Periode','Rata-rata harian (guru)','Rata-rata ujian']],
    body:riwayat.map(k=>[k.nama+(k.aktif?' (sekarang)':''),periodeKelas(k),p(k.rataHarian),p(k.rataUjian)])});
  let y=doc.lastAutoTable.finalY+9;
  const ruang=t=>{if(y+t>282){doc.addPage(); y=18}};
  const judul=(t,uk=12)=>{ruang(22); doc.setTextColor(...HIJAU); tulis(t,14,y,uk,true); doc.setTextColor(20,30,25); y+=4};
  judul('Grafik perkembangan antar kelas');
  for(const k of riwayat) for(const [label,v,warna] of [['harian',k.rataHarian,HIJAU],['ujian',k.rataUjian,[47,128,192]]]){
    if(v==null) continue;
    ruang(7); tulis(k.nama+' ('+label+')',14,y+3.6,8.5);
    doc.setFillColor(...ABU); doc.rect(80,y,100,4.8,'F'); if(v){doc.setFillColor(...warna); doc.rect(80,y,v,4.8,'F')}
    tulis(v+'%',183,y+3.6,8.5); y+=7;
  }
  const tabel=(head,body)=>{autoTable(doc,{...gaya,startY:y,head,body,columnStyles:{0:{cellWidth:10,halign:'center'},2:{cellWidth:22,halign:'center'},3:{cellWidth:34}}}); y=doc.lastAutoTable.finalY+7};
  for(const k of riwayat){
    y+=6; ruang(40);
    doc.setFillColor(237,245,241); doc.rect(14,y-5,182,8,'F'); tulis('KELAS '+k.nama.toUpperCase()+'   |   '+periodeKelas(k),17,y+.4,10,true); y+=10;
    if(k.harian.length){
      judul('Penilaian harian guru',10);
      tabel([['No','Materi','Nilai','Tanggal nilai']],k.harian.map((m,i)=>[i+1,m.judul,m.nilai+'%',tgl(m.tanggal)]));
    }
    for(const u of k.ujian){
      judul('Ujian '+u.paket+', '+tgl(u.waktu)+' (penguji: '+u.penguji+')'+(u.klasifikasi?' | '+u.klasifikasi:''),10);
      tabel([['No','Materi','Nilai','Keterangan']],u.materi.map((m,i)=>[i+1,m.judul,m.nilai+'%',m.nilai>=70?'Tercapai':'Belum tercapai']));
    }
    if(!k.harian.length&&!k.ujian.length){tulis('Belum ada nilai di kelas ini.',14,y,9); y+=6}
  }
  const hal=doc.getNumberOfPages();
  for(let i=1;i<=hal;i++){doc.setPage(i); tulis('Halaman '+i+' dari '+hal,196,291,7,false,{align:'right'})}
  doc.save('Riwayat nilai '+s.nama+'.pdf');
}
