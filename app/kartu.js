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
  // logo KBM kecil; bagian paling atas kosong untuk lubang lanyard
  const logo=new Image(); logo.src='/logo.png'; await logo.decode();
  x.fillStyle='#fff'; x.beginPath(); x.arc(W/2,92,52,0,Math.PI*2); x.fill();
  x.drawImage(logo,W/2-52,40,104,104);
  tulis(x,s.full_name,198,44,'#fff');
  const q=document.createElement('canvas');
  await QRCode.toCanvas(q,location.origin+'/anak/'+token,{width:420,margin:1,errorCorrectionLevel:'Q'});
  x.strokeStyle='#1d6b4f'; x.lineWidth=6; x.strokeRect(94,321,450,450);
  x.drawImage(q,109,336,420,420);
  tulis(x,s.groups?.name||'-',H-95,40,'#fff');
  return c.toDataURL('image/jpeg',0.95);
}
