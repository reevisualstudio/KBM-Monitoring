import QRCode from 'qrcode';
// Kartu lanyard ukuran KTP berdiri: 54 x 85,6 mm pada 300 dpi
const W=638,H=1011,HURUF="'Plus Jakarta Sans',sans-serif";
function tulis(x,teks,y,ukuran,warna){ // nama panjang dibagi 2 baris dan dikecilkan
  x.fillStyle=warna; x.textAlign='center'; x.textBaseline='middle';
  const kata=teks.toUpperCase().split(' '); let baris=[kata.join(' ')];
  x.font=`700 ${ukuran}px ${HURUF}`;
  if(x.measureText(baris[0]).width>560&&kata.length>1){const t=Math.ceil(kata.length/2);baris=[kata.slice(0,t).join(' '),kata.slice(t).join(' ')]}
  while(ukuran>20&&Math.max(...baris.map(b=>x.measureText(b).width))>560) x.font=`700 ${--ukuran}px ${HURUF}`;
  baris.forEach((b,i)=>x.fillText(b,W/2,y+(i-(baris.length-1)/2)*ukuran*1.2));
}
export async function kartu(s,token){
  await document.fonts.load(`700 40px ${HURUF}`);
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  const x=c.getContext('2d');
  x.fillStyle='#fff'; x.fillRect(0,0,W,H);
  x.fillStyle='#1d6b4f'; x.fillRect(0,0,W,270); x.fillRect(0,H-190,W,190);
  x.fillStyle='#d9a441'; x.fillRect(0,270,W,10); x.fillRect(0,H-200,W,10);
  // ikon masjid; bagian atas dibiarkan kosong untuk lubang lanyard
  x.save(); x.translate(W/2-42,48); x.scale(3.5,3.5); x.strokeStyle='#fff'; x.lineWidth=1.5; x.lineJoin='round';
  x.stroke(new Path2D('M2 21h20M6 21v-7h12v7M6 14c0-4 4-4 6-7 2 3 6 3 6 7M12 7V3M10 21v-3a2 2 0 014 0v3M3 21V9l1-2 1 2v12M19 21V9l1-2 1 2v12')); x.restore();
  tulis(x,s.full_name,198,44,'#fff');
  const q=document.createElement('canvas');
  await QRCode.toCanvas(q,token,{width:420,margin:1,errorCorrectionLevel:'Q'});
  x.strokeStyle='#1d6b4f'; x.lineWidth=6; x.strokeRect(94,321,450,450);
  x.drawImage(q,109,336,420,420);
  tulis(x,s.groups?.name||'-',H-95,40,'#fff');
  return c.toDataURL('image/jpeg',0.95);
}
