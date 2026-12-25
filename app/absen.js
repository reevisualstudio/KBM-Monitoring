// PDF absen bulanan: satu lembar A4 mendatar per kelas per bulan
import {db} from './client';
import autoTable from 'jspdf-autotable';
import {pdfBaru} from './pdf';
import {beritahu} from './konfirmasi';
const HARI=['MIN','SEN','SEL','RAB','KAM','JUM','SAB'];
const KODE=['H','A','I','S'], TEKS={H:'TRUE',A:'FALSE',I:'IZIN',S:'SAKIT'};
const WARNA=[[66,133,244],[234,67,53],[251,188,4],[150,150,150]];
const persen=(a,b)=>b?Math.round(a/b*100)+'%':'0%';
async function semua(buat){
  let hasil=[];
  for(let i=0;;i+=1000){
    const {data,error}=await buat().range(i,i+999);
    if(error) throw error;
    hasil=hasil.concat(data); if(data.length<1000) return hasil;
  }
}
// kehadiran pengajian muda/i per anak: {bulan:{student_id:{kelompok:[hadir,total],desa:..,daerah:..}}}
async function pengajianMudaI(me,dari,sampai){
  const hasil={}; if(me.role==='guru') return hasil;
  let data;
  try{data=await semua(()=>db().from('pengajian_hadir').select('pengajian_id,student_id,status,pengajian!inner(tingkat,tanggal)')
    .gte('pengajian.tanggal',dari).lte('pengajian.tanggal',sampai).order('pengajian_id').order('student_id'))}
  catch(e){if(['42P01','PGRST200','PGRST205'].includes(e.code)) return hasil; throw e} // 009 belum dijalankan
  for(const x of data){
    const n=((hasil[x.pengajian.tanggal.slice(0,7)]??={})[x.student_id]??={})[x.pengajian.tingkat]??=[0,0];
    if(x.status==='H') n[0]++; n[1]++;
  }
  return hasil;
}
export async function unduhAbsen(me,dari,sampai,kid){
  if(!dari||!sampai||dari>sampai) return beritahu('Isi tanggal dengan benar');
  const c=db();
  const keg=()=>{let q=c.from('kegiatan').select('id,tanggal,class_id,material_id,presensi(student_id,status,nilai,students(full_name))').lte('tanggal',sampai).order('tanggal').order('id');
    return me.role==='guru'?q.eq('guru_id',me.id):q};
  const [riwayat,kelas,materi,muda]=await Promise.all([semua(keg),
    semua(()=>c.from('classes').select('id,name,groups(name),class_students(student_id,end_date,students(full_name))').order('name').order('id')),
    semua(()=>c.from('materials').select('id,material_classes(class_id)').order('id')),
    pengajianMudaI(me,dari,sampai)]);
  const periode=riwayat.filter(k=>k.tanggal>=dari&&(!kid||[].concat(kid).includes(k.class_id)));
  if(!periode.length&&!Object.keys(muda).length) return beritahu('Belum ada kegiatan pada tanggal tersebut');
  const doc=await pdfBaru({unit:'mm',format:'a4',orientation:'landscape'});
  let halaman=0;
  for(const bulan of [...new Set([...periode.map(k=>k.tanggal.slice(0,7)),...Object.keys(muda)])].sort()) for(const kl of kelas){
    const kg=periode.filter(k=>k.class_id===kl.id&&k.tanggal.startsWith(bulan));
    const ikut=(!kid||[].concat(kid).includes(kl.id))&&kl.class_students.some(a=>!a.end_date&&muda[bulan]?.[a.student_id]);
    if(!kg.length&&!ikut) continue;
    if(halaman++) doc.addPage();
    const [y,m]=bulan.split('-').map(Number), tanggal=[];
    for(let d=1;d<=new Date(y,m,0).getDate();d++){
      const iso=bulan+'-'+String(d).padStart(2,'0'), h=new Date(y,m-1,d).getDay(), ada=kg.some(k=>k.tanggal===iso);
      if(iso<dari||iso>sampai||((h===0||h===6)&&!ada)) continue; // Sabtu/Minggu hanya bila ada kegiatan
      const senin=d-(h+6)%7;
      tanggal.push({d,iso,h,ada,minggu:senin<1?'':'MINGGU KE '+Math.ceil(senin/7)});
    }
    const murid={};
    for(const a of kl.class_students) if(!a.end_date) murid[a.student_id]=a.students?.full_name||'-';
    for(const k of kg) for(const p of k.presensi) murid[p.student_id]??=p.students?.full_name||'-';
    const materiKelas=materi.filter(x=>x.material_classes.some(z=>z.class_id===kl.id)).map(x=>x.id);
    const total=[0,0,0,0], perAnak=[]; let jumlahTarget=0;
    const isi=Object.entries(murid).sort((a,b)=>a[1].localeCompare(b[1])).map(([id,nama],i)=>{
      const hitung=[0,0,0,0];
      const sel=tanggal.map(t=>{
        const st=kg.filter(k=>k.tanggal===t.iso).flatMap(k=>k.presensi.filter(p=>p.student_id===id).map(p=>p.status));
        const s=['H','I','S','A'].find(x=>st.includes(x));
        if(s){hitung[KODE.indexOf(s)]++; total[KODE.indexOf(s)]++}
        return s?TEKS[s]:'';
      });
      // target: materi kelas yang nilai terakhirnya 75 atau 100
      const nilai={};
      for(const k of riwayat) if(k.class_id===kl.id&&k.material_id) for(const p of k.presensi) if(p.student_id===id&&p.nilai!=null) nilai[k.material_id]=p.nilai;
      const capai=materiKelas.filter(x=>nilai[x]>=70).length; jumlahTarget+=materiKelas.length?capai/materiKelas.length:0;
      const n=hitung.reduce((a,b)=>a+b,0);
      perAnak.push({id,nama,ngaji:[hitung[0],n]});
      return [i+1,nama,...sel,...hitung,...hitung.map(v=>persen(v,n)),persen(capai,materiKelas.length)];
    });
    const n=total.reduce((a,b)=>a+b,0), minggu=[];
    for(const t of tanggal){const x=minggu.at(-1); if(x&&x.content===t.minggu) x.colSpan++; else minggu.push({content:t.minggu,colSpan:1})}
    const judul='BULAN '+new Date(y,m-1,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'}).toUpperCase();
    const kolom={0:{cellWidth:7},1:{cellWidth:42,halign:'left',fontSize:7}};
    for(let i=0;i<9;i++) kolom[2+tanggal.length+i]={cellWidth:i<4?9.5:11};
    doc.setFontSize(11); doc.text('ABSEN KEHADIRAN '+kl.name+(kl.groups?.name?', '+kl.groups.name:''),8,10);
    autoTable(doc,{startY:13,margin:{left:8,right:8},theme:'grid',columnStyles:kolom,
      styles:{fontSize:tanggal.length>25?3.8:4.6,halign:'center',valign:'middle',cellPadding:.5,lineColor:0,lineWidth:.15,textColor:0,minCellHeight:5.5},
      headStyles:{fillColor:255,textColor:0,fontStyle:'bold',fontSize:5},footStyles:{fillColor:255,textColor:0,fontSize:5},
      showFoot:'lastPage',
      head:[[{content:'NO',rowSpan:4},{content:judul,colSpan:tanggal.length+10,styles:{fillColor:[255,168,102],fontSize:11}}],
        [{content:'NAMA',rowSpan:3},...minggu,{content:'TOTAL',colSpan:4,rowSpan:2},{content:'PERSENTASE',colSpan:5,rowSpan:2}],
        tanggal.map(t=>t.d),
        [...tanggal.map(t=>HARI[t.h]),'HADIR','ALFA','IZIN','SAKIT','HADIR','ALFA','IZIN','SAKIT','TARGET']],
      body:isi,
      foot:[[{content:'TOTAL',colSpan:2+tanggal.length},...total,...total.map(v=>persen(v,n)),persen(jumlahTarget,isi.length)]],
      didParseCell:h=>{
        const t=tanggal[h.column.index-2]; if(h.section!=='body'||!t) return;
        const v=h.cell.raw;
        if(!t.ada) h.cell.styles.fillColor=[255,255,0];
        else if(v) h.cell.styles.fillColor=v==='TRUE'?[183,225,205]:v==='FALSE'?[255,153,0]:[255,229,153];
      }});
    // grafik
    let g=doc.lastAutoTable.finalY+8; if(g>145){doc.addPage(); g=14}
    doc.setFontSize(10); doc.text(kl.name,48,g,{align:'center'}); doc.setDrawColor(200);
    for(let i=0;i<=5;i++){const t=g+46-i*7.6; doc.line(20,t,82,t); doc.setFontSize(7); doc.text(i*20+'%',18,t+1,{align:'right'})}
    ['HADIR','ALFA','IZIN','SAKIT'].forEach((label,i)=>{
      const p=n?total[i]/n:0, x=24+i*15;
      doc.setFillColor(...WARNA[i]); doc.rect(x,g+46-p*38,9,p*38,'F');
      doc.text(persen(total[i],n),x+4.5,g+44-p*38,{align:'center'}); doc.text(label,x+4.5,g+51,{align:'center'});
    });
    // rekap sebulan per anak: ngaji kelompok dan pengajian muda/i
    if(me.role!=='guru'){
      const sel=v=>v&&v[1]?v[0]+'/'+v[1]+' ('+persen(v[0],v[1])+')':'-';
      autoTable(doc,{startY:g-4,margin:{left:95,right:8},theme:'grid',
        styles:{fontSize:6.5,halign:'center',cellPadding:.8,lineColor:0,lineWidth:.15,textColor:0},
        headStyles:{fillColor:[255,168,102],textColor:0},columnStyles:{0:{halign:'left',cellWidth:55}},
        head:[[{content:'REKAP KEHADIRAN PER ANAK, '+judul+' (hadir/jumlah pengajian)',colSpan:5}],
          ['NAMA','NGAJI KELOMPOK','MUDA/I KELOMPOK','MUDA/I DESA','MUDA/I DAERAH']],
        body:perAnak.map(a=>[a.nama,sel(a.ngaji),...['kelompok','desa','daerah'].map(t=>sel(muda[bulan]?.[a.id]?.[t]))])});
    }
  }
  if(!halaman) return beritahu('Belum ada kegiatan yang bisa ditampilkan');
  doc.save('Absen '+dari+' sampai '+sampai+'.pdf');
}
