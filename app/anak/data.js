export const JENIS=[['ngaji','Kehadiran ngaji','#1d6b4f'],['kelompok','Pengajian kelompok','#2f80c0'],['desa','Pengajian desa','#d99a1e'],['daerah','Pengajian daerah','#a4508b']];
export const persen=v=>v?.[1]?Math.round(v[0]/v[1]*100):null;
export const namaBulan=b=>new Date(b+'-01T00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
export const total=(d,j)=>d.bulan.reduce((a,b)=>b[j]?[a[0]+b[j][0],a[1]+b[j][1]]:a,[0,0]);
export const tercapai=d=>d.materi.length?Math.round(d.materi.filter(m=>m.nilai>=70).length/d.materi.length*100):null;
