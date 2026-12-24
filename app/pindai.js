'use client';
import {useEffect,useRef,useState} from 'react';
const muatJsQR=()=>window.jsQR?Promise.resolve():new Promise((ok,gagal)=>{const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';s.onload=ok;s.onerror=()=>{s.remove();gagal(new Error('Pemindai gagal dimuat, cek internet'))};document.head.appendChild(s)});
export default function Pindai({onKode}){
  const video=useRef(),aksi=useRef(onKode),[msg,setMsg]=useState('');
  aksi.current=onKode;
  useEffect(()=>{let stop=false,aliran,waktu,terakhir;
    const kanvas=document.createElement('canvas');
    function baca(){
      const v=video.current; if(stop||!v) return;
      if(v.videoWidth){
        kanvas.width=v.videoWidth; kanvas.height=v.videoHeight;
        const x=kanvas.getContext('2d',{willReadFrequently:true}); x.drawImage(v,0,0);
        const h=window.jsQR(x.getImageData(0,0,kanvas.width,kanvas.height).data,kanvas.width,kanvas.height);
        if(h?.data&&h.data!==terakhir){terakhir=h.data; aksi.current(h.data)}
      }
      waktu=setTimeout(baca,250);
    }
    (async()=>{try{
      await muatJsQR();
      const a=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
      if(stop) return a.getTracks().forEach(t=>t.stop());
      aliran=a; video.current.srcObject=a; await video.current.play(); baca();
    }catch(e){setMsg(e.name==='NotAllowedError'?'Izin kamera ditolak. Aktifkan di pengaturan browser.':'Kamera tidak bisa dibuka: '+e.message)}})();
    return()=>{stop=true;clearTimeout(waktu);aliran?.getTracks().forEach(t=>t.stop())};
  },[]);
  return <><p className="msg" role="alert">{msg}</p><video ref={video} muted playsInline style={{width:'100%',borderRadius:12,marginBottom:10}}/></>;
}
