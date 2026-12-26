export const JENIS=[['ngaji','Pengajian harian','#1d6b4f'],['kelompok','Muda/i kelompok','#2f80c0'],['desa','Muda/i desa','#d99a1e'],['daerah','Muda/i daerah','#a4508b']];
export const persen=v=>v?.[1]?Math.round(v[0]/v[1]*100):null;
export const namaBulan=b=>new Date(b+'-01T00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
export const total=(d,j)=>d.bulan.reduce((a,b)=>b[j]?[a[0]+b[j][0],a[1]+b[j][1]]:a,[0,0]);
export const tercapai=d=>d.materi.length?Math.round(d.materi.filter(m=>m.nilai>=70).length/d.materi.length*100):null;
// usia 12 tahun ke atas ikut pengajian muda/i; di bawah itu hanya absensi harian guru
export const jenisTampil=d=>d.umur>=12?JENIS:JENIS.filter(([k])=>k==='ngaji'||(d.umur==null&&total(d,k)[1]));
