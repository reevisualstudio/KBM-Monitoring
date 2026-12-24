const P={
  home:'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  folder:'M3 6a2 2 0 012-2h4l2 3h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  siswa:'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  cek:'M12 22a10 10 0 100-20 10 10 0 000 20zM8 12l3 3 5-6',
  peta:'M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 11a2 2 0 100-4 2 2 0 000 4z',
  profil:'M12 22a10 10 0 100-20 10 10 0 000 20zM12 12a3 3 0 100-6 3 3 0 000 6zM6 19c1-3 4-4 6-4s5 1 6 4',
  keluar:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  guru:'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7M18 15c3 .5 4 2.5 4 6',
  buku:'M4 5a2 2 0 012-2h14v15H6a2 2 0 00-2 2zM4 20a2 2 0 002 2h14v-4',
  sampah:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  pindah:'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  edit:'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  masjid:'M2 21h20M6 21v-7h12v7M6 14c0-4 4-4 6-7 2 3 6 3 6 7M12 7V3M10 21v-3a2 2 0 014 0v3M3 21V9l1-2 1 2v12M19 21V9l1-2 1 2v12',
  tambah:'M5 4h14v16H5zM12 8v8M8 12h8',
  kalender:'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4',
  target:'M12 22a10 10 0 100-20 10 10 0 000 20zM12 17a5 5 0 100-10 5 5 0 000 10zM12 12h.01',
  cari:'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5'};
export default function Ikon({n,s=22}){return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]}/></svg>}
