-- Jalankan SEKALI di Supabase > SQL Editor
-- Server aplikasi (bukan pengunjung) membaca data untuk halaman orang tua
grant select on students, groups, classes, class_students, materials, material_classes, student_qr_codes, kegiatan, presensi to service_role;
